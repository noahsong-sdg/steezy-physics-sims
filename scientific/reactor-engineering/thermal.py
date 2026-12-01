"""Conservative axisymmetric finite volumes coupled to an upwind coolant channel.

Depth power is supplied by a completed app run. Coupling to composition is one-way.
The prescribed wall/channel area mapping is a scenario, not a reconstructed CAD channel.
"""
import math
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from coolant import tube_flow
from rust_thermal import NativeThermal


def grids(run, c):
    target = run['config']
    nr, nf, nb = c['radialCells'], target['depthCells'], target['backingCells']
    if not isinstance(nr, int) or not 2 <= nr <= 256:
        raise ValueError('Use 2–256 radial cells.')
    if not math.isfinite(c['targetRadiusM']) or c['targetRadiusM'] <= 0:
        raise ValueError('Supply a positive target radius.')
    r = np.linspace(0, c['targetRadiusM'], nr+1)
    z = np.r_[np.linspace(0, target['filmThicknessM'], nf+1),
              target['filmThicknessM']+target['backingThicknessM']*(np.arange(1, nb+1)/nb)**2]
    if not np.all(np.diff(z) > 0):
        raise ValueError('Target depths must increase.')
    k = np.r_[np.full(nf, target['filmConductivityWMK']), np.full(nb, target['backingConductivityWMK'])]
    cv = np.r_[np.full(nf, target['filmHeatCapacityJm3K']), np.full(nb, target['backingHeatCapacityJm3K'])]
    rings = math.pi*np.diff(r**2)
    beam = c['beamProfile']
    if beam['kind'] == 'top-hat':
        radius = beam['radiusM']
        if not math.isfinite(radius) or radius <= 0:
            raise ValueError('Supply a positive beam radius.')
        weights = np.diff(np.minimum(r, radius)**2)/radius**2
    elif beam['kind'] == 'gaussian':
        sigma = beam['sigmaM']
        if not math.isfinite(sigma) or sigma <= 0:
            raise ValueError('Supply a positive beam sigma.')
        weights = -np.diff(np.exp(-r**2/(2*sigma**2)))
    else:
        raise ValueError('Select a top-hat or gaussian radial beam profile.')
    if not np.all(np.isfinite(k)) or np.any(k <= 0) or not np.all(cv > 0):
        raise ValueError('Supply positive thermal properties.')
    return r, z, rings, k, cv, weights


def solve(run, c, backend='rust', additional_power=None, retain_fields=True):
    if backend not in ('rust','python-reference'):
        raise ValueError('Select rust or python-reference thermal operations.')
    r, z, rings, k, cv, weights = grids(run, c)
    nr, nz, nc = len(r)-1, len(z)-1, c['coolantCells']
    if not isinstance(nc, int) or not 1 <= nc <= 128:
        raise ValueError('Use 1–128 coolant cells.')
    history, source = run['history'], run['source']
    times = np.array([row['timeS'] for row in history])
    if len(times) < 2 or times[0] != 0 or not np.all(np.isfinite(times)) or not np.all(np.diff(times) > 0):
        raise ValueError('Supply a completed run with increasing times from zero.')
    powers = np.array([row['cellDepositedPowerW'] for row in history])
    if powers.shape != (len(times), nz) or not np.all(np.isfinite(powers)) or np.any(powers < 0):
        raise ValueError('Export a current run with nonnegative depth-resolved power.')
    extra = None if additional_power is None else np.asarray(additional_power, dtype=float)
    if extra is not None and (extra.shape != (len(times), nr, nz) or not np.all(np.isfinite(extra)) or np.any(extra < 0)):
        raise ValueError('Additional power must give finite nonnegative W for every time, radial cell, and depth cell.')
    if any(abs(sum(row['cellDepositedPowerW'])-row['assemblyHeatW']) > 1e-8*max(1,row['assemblyHeatW']) for row in history):
        raise ValueError('Depth power does not match its assembly integral.')
    if not math.isfinite(c['maxStepS']) or c['maxStepS'] <= 0:
        raise ValueError('Supply a positive time step.')
    contact=run['config']['contactResistanceM2KPerW']
    if not math.isfinite(contact) or contact<0:
        raise ValueError('Supply a nonnegative finite contact resistance.')
    coolant = c['coolant']
    inlet = coolant['inletK']
    ns = nr*nz
    capacity = np.r_[(rings[:,None]*np.diff(z)[None,:]*cv).ravel(),
                    np.full(nc, coolant['densityKgM3']*math.pi*coolant['diameterM']**2/4*coolant['lengthM']/nc*coolant['heatCapacityJKgK'])]
    if not np.all(np.isfinite(capacity)) or not np.all(capacity > 0):
        raise ValueError('All solid and coolant cells need positive heat capacity.')
    theta = np.r_[np.full(ns, run['config']['initialK']-inlet), np.zeros(nc)]
    initial = theta.copy()
    power_j = outlet_j = pump_j = 0.0
    rows = []
    trip = c.get('lossOfCoolingS')
    if trip is not None and (not math.isfinite(trip) or trip < 0):
        raise ValueError('Loss-of-cooling time must be nonnegative.')
    if not math.isfinite(coolant['massFlowKgS']) or coolant['massFlowKgS'] <= 0:
        raise ValueError('The operating case needs positive mass flow.')

    def matrix(flow):
        rr, cc, data = [], [], []
        def add(i,j,v):
            rr.append(i); cc.append(j); data.append(v)
        def link(i,j,g):
            for a,b,v in [(i,i,g),(j,j,g),(i,j,-g),(j,i,-g)]: add(a,b,v)
        dz, rc = np.diff(z), (r[1:]+r[:-1])/2
        for a in range(nr):
            for b in range(nz-1):
                resistance = dz[b]/(2*k[b])+dz[b+1]/(2*k[b+1])
                if b == run['config']['depthCells']-1: resistance += run['config']['contactResistanceM2KPerW']
                link(a*nz+b,a*nz+b+1,rings[a]/resistance)
            for j in range(nc):
                h=flow['hWM2K']
                g=0 if h==0 else rings[a]/nc/(dz[-1]/(2*k[-1])+1/h)
                link(a*nz+nz-1,ns+j,g)
        for a in range(nr-1):
            for b in range(nz):
                link(a*nz+b,(a+1)*nz+b,2*math.pi*r[a+1]*dz[b]*k[b]/(rc[a+1]-rc[a]))
        advection = 0 if flow['reynolds']==0 else coolant['massFlowKgS']*coolant['heatCapacityJKgK']
        for j in range(nc):
            add(ns+j,ns+j,advection)
            if j: add(ns+j,ns+j-1,-advection)
        return coo_matrix((data,(rr,cc)),shape=(ns+nc,ns+nc)).tocsc(), advection

    operating=tube_flow(coolant,coolant['massFlowKgS'])
    stopped=tube_flow(coolant,0)
    current_mode=None
    native=None
    stored_j=0.
    if backend=='rust':
        current_mode=trip==0
        native=NativeThermal(r,z,k,cv,c,run['config'],stopped if current_mode else operating,initial)
        capacity=native.capacity
        conductance,advection=native.conductance,native.advection
        native.conductance=None
    factor=None
    previous_dt=None
    temperature_limit_exceeded=False
    def sample(time):
        solid=(theta[:ns]+inlet).reshape(nr,nz)
        stored=stored_j if native else float(capacity@(theta-initial))
        return dict(timeS=float(time),**(dict(temperatureK=solid.tolist()) if retain_fields else {}),coolantK=(theta[ns:]+inlet).tolist(),
                    maximumK=float(solid.max()),storedChangeJ=float(stored),
                    depositedJ=power_j,outletHeatJ=outlet_j,pumpElectricJ=pump_j,
                    energyResidualJ=float(power_j-outlet_j-stored))
    rows.append(sample(0))
    for i in range(len(times)-1):
        time, end = times[i:i+2]
        while time < end:
            mode = trip is not None and time >= trip
            dt = min(c['maxStepS'], end-time)
            if trip is not None and time < trip < time+dt: dt=trip-time
            if dt <= 0 or time+dt == time: raise ValueError('Time step is below floating-point resolution.')
            if current_mode != mode:
                flow=stopped if mode else operating
                conductance,advection=native.matrix(flow) if native else matrix(flow)
                current_mode=mode
                previous_dt=None
            if previous_dt != dt:
                factor=splu(diags(capacity/dt)+conductance)
                previous_dt=dt
            flow=stopped if mode else operating
            if native:
                rhs=native.right_hand_side(theta,dt,weights,powers[i])
                if extra is not None: rhs[:ns] += extra[i].ravel()
            else:
                forcing=np.r_[(weights[:,None]*powers[i]).ravel(), np.zeros(nc)]
                if extra is not None: forcing[:ns] += extra[i].ravel()
                rhs=capacity/dt*theta+forcing
            theta=factor.solve(rhs)
            if native is None and (not np.all(np.isfinite(theta)) or np.any(theta+inlet <= 0)):
                raise ValueError('The thermal solution is nonfinite or nonphysical.')
            if native:
                deposited,outlet,pump,stored_j,exceeded=native.audit(theta,advection,flow['pumpPowerW'])
                power_j+=float(deposited) + (0.0 if extra is None else dt*float(extra[i].sum()));outlet_j+=float(outlet);pump_j+=float(pump)
                temperature_limit_exceeded |= bool(exceeded)
            else:
                power_j += dt*float(forcing.sum())
                outlet_j += dt*advection*theta[-1]
                pump_j += dt*flow['pumpPowerW']
                temperature_limit_exceeded |= bool(np.any(theta[ns:]+inlet >= coolant['maximumK']))
            time=end if dt==end-time else time+dt
        rows.append(sample(end))
    return dict(schemaVersion=1,model='axisymmetric-target-channel-scenario',qualified=False,
                numericalBackend=native.provenance if native else dict(backend='python-reference'),
                radialEdgesM=r.tolist(),depthEdgesM=z.tolist(),history=rows,flow=operating,
                interceptedFraction=float(weights.sum()),outsideTargetFraction=float(1-weights.sum()),
                singlePhaseLimitExceeded=temperature_limit_exceeded,
                scope=('One-way depth source' if extra is None else 'One-way primary depth source plus explicit radial/depth additional power')+'; constant properties; prescribed wall/channel area mapping; insulated front/side. No boiling, phase change or damage feedback.')
