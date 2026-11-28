"""Incremental axisymmetric J2 equilibrium on the existing Q4 mesh.

No creep, fracture, fatigue, irradiation or temperature-dependent elasticity.
An iteration failure leaves the last accepted state unchanged.
"""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from stress import ThermalStress
from plasticity import update
from rust_assembly import NativeAssembly


class PlasticStructure:
    def __init__(self,r,z,film_cells,materials,support,reference_k,radial_support_pa_per_m=None,axial_support_pa_per_m=None,support_edge_width_m=None,backend='rust'):
        spring=support in ('back-radial-spring','back-spring')
        full=support=='back-spring'
        if full and (axial_support_pa_per_m is None or not np.isfinite(axial_support_pa_per_m) or axial_support_pa_per_m<=0):
            raise ValueError('Supply positive axial support stiffness in Pa/m.')
        if not full and axial_support_pa_per_m is not None:
            raise ValueError('Axial stiffness requires the full spring support model.')
        if spring and (radial_support_pa_per_m is None or not np.isfinite(radial_support_pa_per_m) or radial_support_pa_per_m<0):
            raise ValueError('Supply nonnegative radial support stiffness in Pa/m.')
        if not spring and radial_support_pa_per_m is not None:
            raise ValueError('Radial stiffness requires the spring support model.')
        if support_edge_width_m is not None and (not spring or not np.isfinite(support_edge_width_m) or not 0<support_edge_width_m<=r[-1]):
            raise ValueError('A spring edge width must lie within the support radius.')
        self.mesh=ThermalStress(r,z,film_cells,materials,'back-roller' if spring else support)
        if full:
            self.mesh.free=np.array([i for i in range(self.mesh.count) if i not in {2*b for b in range(len(z))}])
        rr=[];cc=[];values=[]
        if spring:
            # Integrate traction = -k*u_r over the back annulus. Two-point
            # quadrature integrates the untapered cubic exactly. The optional
            # cubic edge taper uses four points on each transition interval.
            for a,(low,high) in enumerate(zip(r[:-1],r[1:])):
                dofs=np.array([2*(a*len(z)+len(z)-1),2*((a+1)*len(z)+len(z)-1)])
                local=np.zeros((2,2))
                transition=r[-1]-(support_edge_width_m or 0)
                cuts=sorted({low,high,*([transition] if low<transition<high else [])})
                points,weights=np.polynomial.legendre.leggauss(4 if support_edge_width_m else 2)
                for left,right in zip(cuts[:-1],cuts[1:]):
                    for xi,weight in zip(points,weights):
                        radius=(left+right)/2+xi*(right-left)/2
                        shape=np.array([high-radius,radius-low])/(high-low)
                        x=max(0,(radius-transition)/support_edge_width_m) if support_edge_width_m else 0
                        taper=(1-x)**2*(1+2*x)
                        local+=taper*np.outer(shape,shape)*2*np.pi*radius*(right-left)/2*weight
                for offset,stiffness in [(0,radial_support_pa_per_m)]+([(1,axial_support_pa_per_m)] if full else []):
                    indices=dofs+offset
                    rr.extend(np.repeat(indices,2));cc.extend(np.tile(indices,2));values.extend((stiffness*local).ravel())
        self.support=coo_matrix((values,(rr,cc)),shape=(self.mesh.count,self.mesh.count)).tocsc()
        self.materials=materials;self.film_cells=film_cells
        self.displacement=np.zeros(self.mesh.count)
        self.temperature=np.full((len(r)-1,len(z)-1),reference_k,dtype=float)
        self.stress=np.zeros((len(self.mesh.elements),4,4))
        self.plastic=np.zeros((len(self.mesh.elements),4))
        if backend not in ('rust','python-reference'):raise ValueError('Select rust or python-reference assembly.')
        self.native=NativeAssembly(self.mesh,materials,film_cells) if backend=='rust' else None

    def solve(self,temperature,max_iterations=30,force_tolerance=1e-8):
        if not np.isfinite(force_tolerance) or not 0<force_tolerance<=1e-8:
            raise ValueError('Force tolerance must be positive and at most 1e-8.')
        temperature=np.asarray(temperature,dtype=float)
        if temperature.shape!=self.temperature.shape or not np.all(np.isfinite(temperature)) or np.any(temperature<=0):
            raise ValueError('Supply one positive temperature per thermal cell.')
        displacement=self.displacement.copy();free=self.mesh.free;scale=None
        for iteration in range(max_iterations):
            force=self.support@displacement;rr=[];cc=[];values=[]
            stress=np.zeros_like(self.stress);plastic=np.zeros_like(self.plastic)
            dissipation=stored=0.
            if self.native is not None:
                batch=self.native.assemble(self.stress,self.plastic,displacement-self.displacement,temperature,temperature-self.temperature)
                np.add.at(force,self.native.dofs.ravel(),batch['force'].ravel())
                rr,cc,values=self.native.rows,self.native.cols,batch['matrix']
                stress,plastic=batch['stress'],batch['plastic']
                dissipation,stored=batch['dissipation'],batch['stored']
            else:
                for e,(a,b,dofs,_,_,quadrature) in enumerate(self.mesh.elements):
                    material=self.materials['film' if b<self.film_cells else 'backing']
                    matrix=np.zeros((8,8));internal=np.zeros(8)
                    for g,(strain,weight) in enumerate(quadrature):
                        result=update(material,self.stress[e,g],self.plastic[e,g],
                            strain@(displacement[dofs]-self.displacement[dofs]),
                            temperature[a,b]-self.temperature[a,b],temperature[a,b])
                        stress[e,g]=result['stressPa'];plastic[e,g]=result['equivalentPlasticStrain']
                        matrix+=weight*strain.T@result['tangentPa']@strain
                        internal+=weight*strain.T@result['stressPa']
                        dissipation+=weight*result['plasticDissipationJPerM3']
                        stored+=weight*result['hardeningEnergyIncrementJPerM3']
                    force[dofs]+=internal
                    rr.extend(np.repeat(dofs,8));cc.extend(np.tile(dofs,8));values.extend(matrix.ravel())
            norm=float(np.linalg.norm(force[free]))
            if scale is None:scale=max(1.,norm)
            if norm<=force_tolerance*scale:break
            matrix=coo_matrix((values,(rr,cc)),shape=(self.mesh.count,self.mesh.count)).tocsc()+self.support
            correction=spsolve(matrix[free,:][:,free],-force[free])
            if not np.all(np.isfinite(correction)):raise ValueError('Nonfinite plastic equilibrium correction.')
            displacement[free]+=correction
        else:raise ValueError('Plastic equilibrium did not converge; state was not advanced.')
        self.displacement=displacement;self.temperature=temperature.copy();self.stress=stress;self.plastic=plastic
        equivalent=np.sqrt(((stress[:,:,0]-stress[:,:,1])**2+(stress[:,:,1]-stress[:,:,2])**2+
                            (stress[:,:,2]-stress[:,:,0])**2)/2+3*stress[:,:,3]**2)
        return dict(qualified=False,assemblyBackend=self.native.provenance if self.native else dict(backend='python-reference'),iterations=iteration+1,relativeFreeForceResidual=norm/scale,
            maximumVonMisesPa=float(equivalent.max()),maximumEquivalentPlasticStrain=float(plastic.max()),
            plasticDissipationIncrementJ=float(dissipation),hardeningStoredIncrementJ=float(stored),
            cellVonMisesPa=equivalent.max(axis=1).reshape(temperature.shape).tolist(),
            scope='Small-strain J2 isotropic hardening, perfect bond, prescribed support; no fracture or lifetime qualification.')
