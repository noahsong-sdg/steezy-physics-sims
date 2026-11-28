"""Small-strain, isotropic Q4 axisymmetric thermal elasticity in SI units."""
import math
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu


def elasticity(material):
    e, nu, alpha = (material[k] for k in ('youngPa','poisson','expansionPerK'))
    if not all(math.isfinite(x) for x in (e,nu,alpha)) or e <= 0 or not -1 < nu < .5 or alpha < 0:
        raise ValueError('Elastic properties require positive E, -1 < nu < 0.5 and nonnegative expansion.')
    lam, mu = e*nu/((1+nu)*(1-2*nu)), e/(2*(1+nu))
    tensor = np.zeros((4,4)); tensor[:3,:3]=lam
    for i in range(3): tensor[i,i]+=2*mu
    tensor[3,3]=mu
    return tensor, alpha


class ThermalStress:
    def __init__(self, radial_edges, depth_edges, film_cells, materials, support):
        r,z=np.asarray(radial_edges),np.asarray(depth_edges)
        if (len(r)<3 or len(z)<2 or r[0]!=0 or not np.all(np.isfinite(r)) or not np.all(np.isfinite(z))
                or not np.all(np.diff(r)>0) or not np.all(np.diff(z)>0)):
            raise ValueError('Supply increasing finite axisymmetric mesh edges.')
        if not 0 < film_cells < len(z)-1 or support not in ('back-roller','back-clamped'):
            raise ValueError('Supply both material layers and an explicit backing support.')
        self.r,self.z,self.points,self.elements=r,z,[],[]
        count=2*len(r)*len(z)
        rows,cols,values=[],[],[]
        def node(a,b): return a*len(z)+b
        for a in range(len(r)-1):
            for b in range(len(z)-1):
                nodes=np.array([node(a,b),node(a+1,b),node(a+1,b+1),node(a,b+1)])
                dofs=np.array([[2*n,2*n+1] for n in nodes]).ravel()
                coordinates=np.array([[r[a],z[b]],[r[a+1],z[b]],[r[a+1],z[b+1]],[r[a],z[b+1]]])
                tensor,alpha=elasticity(materials['film' if b<film_cells else 'backing'])
                quadrature=[]; stiffness=np.zeros((8,8))
                for xi in (-1/math.sqrt(3),1/math.sqrt(3)):
                    for eta in (-1/math.sqrt(3),1/math.sqrt(3)):
                        shape=np.array([(1-xi)*(1-eta),(1+xi)*(1-eta),(1+xi)*(1+eta),(1-xi)*(1+eta)])/4
                        natural=np.array([[-(1-eta),(1-eta),(1+eta),-(1+eta)],[-(1-xi),-(1+xi),(1+xi),(1-xi)]])/4
                        jacobian=natural@coordinates
                        derivative=np.linalg.solve(jacobian,natural)
                        radius=shape@coordinates[:,0]
                        strain=np.zeros((4,8))
                        strain[0,::2]=derivative[0]; strain[1,1::2]=derivative[1]
                        strain[2,::2]=shape/radius
                        strain[3,::2]=derivative[1]; strain[3,1::2]=derivative[0]
                        weight=2*math.pi*radius*np.linalg.det(jacobian)
                        if weight<=0: raise ValueError('Element orientation must be positive.')
                        stiffness+=weight*strain.T@tensor@strain
                        quadrature.append((strain,weight))
                for i in range(8):
                    for j in range(8):
                        rows.append(dofs[i]);cols.append(dofs[j]);values.append(stiffness[i,j])
                self.elements.append((a,b,dofs,tensor,alpha,quadrature))
        matrix=coo_matrix((values,(rows,cols)),shape=(count,count)).tocsc()
        fixed={2*node(0,b) for b in range(len(z))}
        fixed.update(2*node(a,len(z)-1)+1 for a in range(len(r)))
        if support=='back-clamped': fixed.update(2*node(a,len(z)-1) for a in range(len(r)))
        self.free=np.array(sorted(set(range(count))-fixed))
        self.matrix,self.count,self.support=matrix,count,support
        self.factor=splu(matrix[self.free,:][:,self.free])

    def solve(self, temperature, reference_k):
        temperature=np.asarray(temperature)
        if (temperature.shape!=(len(self.r)-1,len(self.z)-1) or not np.all(np.isfinite(temperature))
                or np.any(temperature<=0) or not math.isfinite(reference_k) or reference_k<=0):
            raise ValueError('Supply one positive temperature per thermal cell.')
        rhs=np.zeros(self.count)
        for a,b,dofs,tensor,alpha,quadrature in self.elements:
            eigenstrain=alpha*(temperature[a,b]-reference_k)*np.array([1,1,1,0])
            for strain,weight in quadrature: rhs[dofs]+=weight*strain.T@tensor@eigenstrain
        displacement=np.zeros(self.count)
        displacement[self.free]=self.factor.solve(rhs[self.free])
        von_mises=[]; components=[]
        for a,b,dofs,tensor,alpha,quadrature in self.elements:
            eigenstrain=alpha*(temperature[a,b]-reference_k)*np.array([1,1,1,0])
            stresses=[tensor@(strain@displacement[dofs]-eigenstrain) for strain,_ in quadrature]
            equivalent=[math.sqrt(((s[0]-s[1])**2+(s[1]-s[2])**2+(s[2]-s[0])**2)/2+3*s[3]**2) for s in stresses]
            von_mises.append(max(equivalent));components.append(np.mean(stresses,axis=0).tolist())
        residual=self.matrix@displacement-rhs
        scale=max(1,float(np.linalg.norm(rhs[self.free])))
        relative=float(np.linalg.norm(residual[self.free])/scale)
        if not np.all(np.isfinite(displacement)) or relative>1e-7:
            raise ValueError('Elastic equilibrium did not converge.')
        return dict(qualified=False,model='axisymmetric-Q4-linear-elastic-scenario',support=self.support,
                    displacementM=displacement.reshape(len(self.r),len(self.z),2).tolist(),
                    cellVonMisesPa=np.array(von_mises).reshape(temperature.shape).tolist(),
                    cellStressRRZZHoopRZPa=components,maximumVonMisesPa=max(von_mises),
                    relativeFreeForceResidual=relative,
                    scope='Cell-constant temperatures; perfect mechanical bonding; prescribed support. No plasticity, creep, fracture, fatigue or irradiation degradation.')
