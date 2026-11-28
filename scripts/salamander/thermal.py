"""One-dimensional combined-heating verification using the app's thermal coefficients."""
import csv
import json
import os
from pathlib import Path
import subprocess
import numpy as np
from beam_target import CONDA, STACK
from film_study import OUTPUT, SOURCE


def rebin(edges, power, new_edges):
    return np.array([sum(p*max(0,min(b,d)-max(a,c))/(b-a)
                         for a,b,p in zip(edges[:-1],edges[1:],power))
                     for c,d in zip(new_edges[:-1],new_edges[1:])])


def heat(s, data, n, envelope=0):
    c = s['target']
    film = np.linspace(0,c['filmThicknessM'],n+1)
    back = film[-1]+c['backingThicknessM']*np.linspace(0,1,n+1)**2
    edges = np.r_[film,back[1:]]
    nuclear_edges = np.r_[np.linspace(0,film[-1],9),np.linspace(film[-1],back[-1],9)[1:]]
    power = rebin(nuclear_edges,data['neutronW'],edges)
    power += rebin(nuclear_edges,data['otherW'],edges)
    # Do not use unresolved non-neutron film means as a qualified field.
    power[:n] = rebin(nuclear_edges,data['neutronW'],edges)[:n]
    source_edges = [s['bins'][0]['z0M']]+[b['z1M'] for b in s['bins']]
    power[:n] += rebin(source_edges,[b['chargedHeatW'] for b in s['bins']],film)
    if envelope:
        # Five-SE perturbation of resolved terms plus all residual energy at the front.
        power += envelope*rebin(nuclear_edges,5*np.array(data['neutronSEW']),edges)
        back_error = rebin(nuclear_edges,5*np.array(data['otherSEW']),edges)
        power[n:] += envelope*back_error[n:]
    return edges,power,envelope*data['residualFilmUpperW'] if envelope>0 else 0


def exact_steady(edges, power, interfaceW, frontW, s):
    n = len(power)//2
    c,area = s['target'],s['beam']['beamAreaM2']
    conductivity = np.r_[np.full(n,c['filmConductivityWMK']),np.full(n,c['backingConductivityWMK'])]
    flux = frontW/area
    drops = []
    for i,(width,p,k) in enumerate(zip(np.diff(edges),power/area,conductivity)):
        if i==n:
            flux += interfaceW/area
        drops.append((flux+p/2)*width/k)
        flux += p
    back = flux/c['backHeatTransferWM2K']
    return np.r_[back+np.cumsum(drops[::-1])[::-1],back]


def uncertainty_bound(s,data):
    c,a=s['target'],s['beam']['beamAreaM2']
    resistance=(1/c['backHeatTransferWM2K']+c['filmThicknessM']/c['filmConductivityWMK']+
                c['backingThicknessM']/c['backingConductivityWMK'])/a
    power=data['residualFilmUpperW']+5*sum(data['neutronSEW'])+5*sum(data['otherSEW'][8:])
    # Positivity bounds the transient response by the worst steady front-source response.
    return power*resistance


def timeline(steps):
    # Cubic grading resolves the thin film at switch-on and switch-off.
    u = np.linspace(0,1,steps+1)**3
    return np.r_[10*u,10+5*u[1:]]


def write_case(directory,s,data,n,steps=None,envelope=0):
    c=s['target']
    if (c['contactResistanceM2KPerW'] != 0 or c['initialK'] != c['coolantK'] or
            s['beam']['exposureS'] != 10 or c['cooldownS'] != 5 or c['pulseDuty'] != 1):
        raise ValueError('Thermal verification requires perfect contact, an initial coolant temperature, and a 10 s on / 5 s off pulse.')
    directory.mkdir(exist_ok=False)
    edges,power,frontW = heat(s,data,n,envelope)
    interfaceW = s['result']['transmittedBeamPowerW']
    exact = exact_steady(edges,power,interfaceW,frontW,s)
    area,c = s['beam']['beamAreaM2'],s['target']
    nodes = [f'{i+1} {x:.17g} 0 0' for i,x in enumerate(edges)]
    elements = [f'1 15 2 11 11 1',f'2 15 2 12 12 {len(edges)}']
    elements += [f'{i+3} 1 2 {1 if i<n else 2} {1 if i<n else 2} {i+1} {i+2}' for i in range(2*n)]
    (directory/'target.msh').write_text('$MeshFormat\n2.2 0 8\n$EndMeshFormat\n$PhysicalNames\n4\n0 11 "front"\n0 12 "back"\n1 1 "film"\n1 2 "backing"\n$EndPhysicalNames\n$Nodes\n'+str(len(nodes))+'\n'+'\n'.join(nodes)+'\n$EndNodes\n$Elements\n'+str(len(elements))+'\n'+'\n'.join(elements)+'\n$EndElements\n')
    q = power/(area*np.diff(edges))
    # Mesh faces coincide with each source discontinuity; LEFT selects its interval value.
    xy = ' '.join(f'{x:.17g} {v:.17g}' for x,v in zip(edges,np.r_[q,q[-1]]))
    transient = '' if steps is None else '[storage]\n type = HeatConductionTimeDerivative\n variable = rise\n[]'
    times = [] if steps is None else timeline(steps).tolist()
    sequence = ' '.join(f'{t:.17g}' for t in times)
    executioner = 'type = Steady' if steps is None else f'''type = Transient
 scheme = bdf2
 end_time = 15
 [TimeStepper]
  type = TimeSequenceStepper
  time_sequence = '{sequence}'
 []'''
    text = f'''# SI units: m, s, K, W. rise = T - coolant temperature.
# All thermal coefficients are the app scenario inputs, not measured alloy properties.
[Mesh]
 construct_side_list_from_node_list = true
 [file]
  type = FileMeshGenerator
  file = target.msh
 []
[]
[Variables]
 [rise]
  initial_condition = 0
 []
[]
[Functions]
 [source]
  type = PiecewiseConstant
  axis = x
  direction = LEFT
  xy_data = '{xy}'
 []
 [pulse]
  type = ParsedFunction
  expression = 'if(t<=10,1,0)'
 []
 [volume]
  type = CompositeFunction
  functions = 'source pulse'
 []
 [interface]
  type = ParsedFunction
  expression = '{interfaceW/area}*if(t<=10,1,0)'
 []
 [front]
  type = ParsedFunction
  expression = '{frontW/area}*if(t<=10,1,0)'
 []
[]
[Kernels]
 [conduction]
  type = HeatConduction
  variable = rise
 []
 [source]
  type = BodyForce
  variable = rise
  function = volume
 []
 {transient}
[]
[DiracKernels]
 [transmitted_beam]
  type = FunctionDiracSource
  variable = rise
  point = '{c['filmThicknessM']} 0 0'
  function = interface
 []
 [residual_envelope]
  type = FunctionDiracSource
  variable = rise
  point = '0 0 0'
  function = front
 []
[]
[BCs]
 [coolant]
  type = ConvectiveHeatFluxBC
  variable = rise
  boundary = back
  T_infinity = 0
  heat_transfer_coefficient = {c['backHeatTransferWM2K']}
 []
[]
[Materials]
 [film]
  type = GenericConstantMaterial
  block = 1
  prop_names = 'thermal_conductivity density specific_heat'
  prop_values = '{c['filmConductivityWMK']} 1 {c['filmHeatCapacityJm3K']}'
 []
 [backing]
  type = GenericConstantMaterial
  block = 2
  prop_names = 'thermal_conductivity density specific_heat'
  prop_values = '{c['backingConductivityWMK']} 1 {c['backingHeatCapacityJm3K']}'
 []
[]
[Postprocessors]
 [maximum_rise]
  type = NodalExtremeValue
  variable = rise
 []
 [back_rise]
  type = PointValue
  variable = rise
  point = '{edges[-1]} 0 0'
 []
 [film_integral]
  type = ElementIntegralVariablePostprocessor
  variable = rise
  block = 1
 []
 [back_integral]
  type = ElementIntegralVariablePostprocessor
  variable = rise
  block = 2
 []
[]
[Executioner]
 {executioner}
 solve_type = LINEAR
 nl_abs_tol = 1e-6
 nl_rel_tol = 1e-10
 petsc_options_iname = '-pc_type -ksp_type'
 petsc_options_value = 'lu preonly'
[]
[Outputs]
 console = false
 csv = true
[]
'''
    (directory/'thermal.i').write_text(text)
    record = dict(edgesM=edges.tolist(),cellPowerW=power.tolist(),interfaceW=interfaceW,frontW=frontW,
                  exactSteadyRiseK=exact.tolist(),thermal=s['target'],areaM2=area,timePointsS=times)
    (directory/'case.json').write_text(json.dumps(record,indent=2)+'\n')
    return record


def run_case(directory):
    command = [CONDA,'run','-n','moose','--no-capture-output',str(STACK/'salamander-opt'),'-i','thermal.i']
    with (directory/'run.log').open('w') as f:
        p = subprocess.run(command,cwd=directory,stdout=f,stderr=subprocess.STDOUT,
                           env=dict(os.environ,OMP_NUM_THREADS='1'))
    if p.returncode:
        raise RuntimeError((directory/'run.log').read_text())
    with (directory/'thermal_out.csv').open() as f:
        return [{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]


if __name__ == '__main__':
    import sys
    s = json.loads(SOURCE.read_text())
    summary = json.loads((OUTPUT/'summary.json').read_text())
    backing = sys.argv[1]
    p = OUTPUT/f'thermal-{backing}-smoke'
    write_case(p,s,summary[backing],8)
    print(run_case(p)[-1])
