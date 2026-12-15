/** Internal request/result contract shared by the bundled worker and its UI callers. */
import type {RunConfig, simulate} from '../reference/physics.js';
import type {EquilibriumConfig, solveEquilibrium} from '../reference/equilibrium-model.js';
import type {GeometryConfig, GeometryMode, geometry} from '../reference/geometries.js';
import type {TransportConfig, TransportMode, transport} from '../reference/transport.js';
import type {DoublewellConfig, simulateDoublewell} from '../reference/doublewell-dynamics.js';
import type {CoupledTargetConfig, simulateCoupledTarget} from '../beam/coupled-target.js';
import type {FusionBeamConfig} from '../beam/fusion-reactor.js';
import type {FuelConfig, simulateFuelCentrifuge} from '../centrifuge/fuel-centrifuge.js';
import type {FuelTransportResult} from '../centrifuge/fuel-transport.js';
import type {FuelOperation, FuelResume} from '../centrifuge/fuel-operation.js';
import type {computeFuelOperatingMap} from '../centrifuge/fuel-experiments.js';
import type {FuelSpatialExperimentConfig, simulateFuelSpatialExperiment} from '../centrifuge/fuel-spatial-experiment.js';

export type FuelWorkerResult = ReturnType<typeof simulateFuelCentrifuge> & {transport?: FuelTransportResult};
export type SimulationRequest =
 | {id:number; kind:'orbit'; config:RunConfig}
 | {id:number; kind:'centrifuge'; config:EquilibriumConfig}
 | {id:number; kind:'geometry'; model:GeometryMode; config:GeometryConfig}
 | {id:number; kind:'transport'; model:TransportMode; config:TransportConfig}
 | {id:number; kind:'doublewell-dynamics'; config:DoublewellConfig; backend?:'typescript-reference'|'rust-resident'}
 | {id:number; kind:'coupled-target'; schemaVersion:1; beam:FusionBeamConfig; config:CoupledTargetConfig}
 | {id:number; kind:'fuel-centrifuge'; schemaVersion:1; config:FuelConfig; includeTransport?:boolean; operation?:FuelOperation; resume?:FuelResume}
 | {id:number; kind:'fuel-operating-map'; schemaVersion:1; config:FuelConfig; options?:Parameters<typeof computeFuelOperatingMap>[1]}
 | {id:number; kind:'fuel-spatial-experiment'; schemaVersion:1; config:FuelSpatialExperimentConfig};
export type SimulationResultByKind = {
 orbit:ReturnType<typeof simulate>;
 centrifuge:ReturnType<typeof solveEquilibrium>;
 geometry:ReturnType<typeof geometry>;
 transport:ReturnType<typeof transport>;
 'doublewell-dynamics':ReturnType<typeof simulateDoublewell>;
 'coupled-target':ReturnType<typeof simulateCoupledTarget>;
 'fuel-centrifuge':FuelWorkerResult;
 'fuel-operating-map':ReturnType<typeof computeFuelOperatingMap>;
 'fuel-spatial-experiment':ReturnType<typeof simulateFuelSpatialExperiment>;
};
export type SimulationResult<R extends SimulationRequest> = SimulationResultByKind[R['kind']];
