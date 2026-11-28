"""One native call per Newton iteration. Keep the sparse solve in SciPy."""
import ctypes
import hashlib
from pathlib import Path
import sys
import numpy as np

ROOT=Path(__file__).resolve().parents[1]/'rust-engineering'
SOURCE_FILES=['src/lib.rs','src/thermal.rs','Cargo.toml','rust-toolchain.toml']


def check_sources(compiled, root=ROOT):
    expected=b''.join((root/p).read_bytes() for p in SOURCE_FILES)
    if compiled!=expected:
        raise RuntimeError('The Rust library is stale. Rebuild scientific/rust-engineering with cargo build --release.')
    return hashlib.sha256(compiled).hexdigest()


def load_library(backend):
    suffix='dylib' if sys.platform=='darwin' else 'so'
    path=ROOT/'target/release'/('libmass_engineering.'+suffix)
    if not path.is_file():
        raise RuntimeError('Build the Rust library: cargo +1.100.1 build --release --manifest-path scientific/rust-engineering/Cargo.toml')
    library=ctypes.CDLL(str(path))
    library.mass_kernel_sources_len.restype=ctypes.c_size_t
    library.mass_kernel_sources_data.restype=ctypes.c_void_p
    compiled=ctypes.string_at(library.mass_kernel_sources_data(),library.mass_kernel_sources_len())
    provenance=dict(backend=backend,sourcesSHA256=check_sources(compiled),binarySHA256=hashlib.sha256(path.read_bytes()).hexdigest())
    return library,provenance


class NativeAssembly:
    def __init__(self, mesh, materials, film_cells):
        self.library,self.provenance=load_library('rust-Q4-J2-v1')
        pointer=ctypes.POINTER(ctypes.c_double)
        self.call=self.library.mass_assemble
        self.call.argtypes=[pointer,ctypes.c_size_t,pointer,ctypes.c_size_t,ctypes.c_size_t,ctypes.c_size_t,ctypes.c_size_t]
        self.call.restype=ctypes.c_int
        self.dofs=np.array([e[2] for e in mesh.elements]);self.cells=np.array([(e[0],e[1]) for e in mesh.elements])
        pair=[materials[key] for key in ['film','backing']]
        tables=[np.asarray(m['yieldTableKPa'],dtype=float) for m in pair]
        if any(t.ndim!=2 or t.shape[1]!=2 for t in tables):raise ValueError('Supply temperature/yield pairs.')
        self.lengths=[len(t) for t in tables]
        self.prefix=np.r_[[m[k] for m in pair for k in ['youngPa','poisson','expansionPerK','hardeningPa']],tables[0].ravel(),tables[1].ravel()]
        self.input=np.empty(len(self.prefix)+len(mesh.elements)*163,dtype=np.float64)
        self.input[:len(self.prefix)]=self.prefix
        self.data=self.input[len(self.prefix):].reshape(-1,163)
        self.data.fill(0)
        self.data[:,0]=[int(e[1]>=film_cells) for e in mesh.elements]
        self.data[:,31:159]=np.array([[q[0] for q in e[5]] for e in mesh.elements]).reshape(-1,128)
        self.data[:,159:163]=np.array([[q[1] for q in e[5]] for e in mesh.elements])
        self.output=np.empty(len(mesh.elements)*94,dtype=np.float64)
        self.rows=np.repeat(self.dofs,8,axis=1).ravel()
        self.cols=np.tile(self.dofs,(1,8)).ravel()

    def assemble(self, old_stress, old_plastic, delta_displacement, temperature, delta_temperature):
        data=self.data;a,b=self.cells.T
        data[:,1]=temperature[a,b];data[:,2]=delta_temperature[a,b]
        data[:,3:11]=delta_displacement[self.dofs]
        data[:,11:27]=old_stress.reshape(-1,16);data[:,27:31]=old_plastic
        source,output=self.input,self.output
        ptr=ctypes.POINTER(ctypes.c_double)
        code=self.call(source.ctypes.data_as(ptr),source.size,output.ctypes.data_as(ptr),output.size,len(data),*self.lengths)
        if code:raise ValueError('Rust assembly rejected a material, state, temperature, or geometry input.')
        n=len(data)
        return dict(matrix=output[:64*n],force=output[64*n:72*n].reshape(n,8),stress=output[72*n:88*n].reshape(n,4,4).copy(),
                    plastic=output[88*n:92*n].reshape(n,4).copy(),dissipation=float(output[92*n:].reshape(n,2)[:,0].sum()),
                    stored=float(output[92*n:].reshape(n,2)[:,1].sum()))
