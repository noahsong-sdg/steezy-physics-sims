"""Native thermal assembly and reusable time-step buffers. SciPy solves the matrix."""
import ctypes
import math
import numpy as np
from scipy.sparse import coo_matrix
from rust_assembly import load_library


class NativeThermal:
    def __init__(self,r,z,k,cv,c,target,flow,initial):
        self.library,self.provenance=load_library('rust-thermal-FV-v1')
        self.nr,self.nz,self.nc=len(r)-1,len(z)-1,c['coolantCells']
        nr,nz,nc=self.nr,self.nz,self.nc;self.n=nr*nz+nc
        self.matrix_input=np.r_[[nr,nz,nc,target['depthCells'],target['contactResistanceM2KPerW'],0,0,0],r,z,k,cv]
        coolant=c['coolant']
        self.mass_heat=coolant['massFlowKgS']*coolant['heatCapacityJKgK']
        self.matrix_input[7]=coolant['densityKgM3']*math.pi*coolant['diameterM']**2/4*coolant['lengthM']/nc*coolant['heatCapacityJKgK']
        pointer=ctypes.POINTER(ctypes.c_double)
        for name in ['mass_thermal_matrix','mass_thermal_vector']:
            call=getattr(self.library,name)
            call.argtypes=[pointer,ctypes.c_size_t,pointer,ctypes.c_size_t];call.restype=ctypes.c_int
        self.conductance,self.advection=self.matrix(flow)
        self.vector_input=np.zeros(9+3*self.n+nr+nz)
        self.vector_input[:9]=[0,nr,nz,nc,1,coolant['inletK'],coolant['maximumK'],0,0]
        self.vector_input[9:9+self.n]=self.capacity
        self.vector_input[9+2*self.n:9+3*self.n]=initial
        self.rhs=np.empty(self.n);self.audit_output=np.empty(5)
        self.rhs_call=self.bind(self.library.mass_thermal_vector,self.vector_input,self.rhs)
        self.audit_call=self.bind(self.library.mass_thermal_vector,self.vector_input,self.audit_output)

    @staticmethod
    def bind(function,source,output):
        pointer=ctypes.POINTER(ctypes.c_double)
        source_ptr=source.ctypes.data_as(pointer);output_ptr=output.ctypes.data_as(pointer)
        def call():
            code=function(source_ptr,source.size,output_ptr,output.size)
            if code:raise ValueError('Rust thermal kernel rejected geometry, properties, or state.')
        return call

    def matrix(self,flow):
        nr,nz,nc,n=self.nr,self.nz,self.nc,self.n
        nnz=n+2*(nr*(nz-1)+(nr-1)*nz+nr*nc)+nc-1
        output=np.empty(n+3*nnz)
        self.matrix_input[5:7]=[flow['hWM2K'],0 if flow['reynolds']==0 else self.mass_heat]
        self.bind(self.library.mass_thermal_matrix,self.matrix_input,output)()
        self.capacity=output[:n].copy()
        rows=output[n:n+nnz].astype(np.int32);cols=output[n+nnz:n+2*nnz].astype(np.int32)
        matrix=coo_matrix((output[n+2*nnz:],(rows,cols)),shape=(n,n)).tocsc()
        return matrix,self.matrix_input[6]

    def right_hand_side(self,theta,dt,weights,power):
        x=self.vector_input;x[0]=0;x[4]=dt
        x[9+self.n:9+2*self.n]=theta
        x[9+3*self.n:9+3*self.n+self.nr]=weights;x[-self.nz:]=power
        self.rhs_call()
        return self.rhs

    def audit(self,theta,advection,pump_power):
        x=self.vector_input;x[0]=1;x[7:9]=[advection,pump_power]
        x[9+self.n:9+2*self.n]=theta
        self.audit_call()
        return self.audit_output
