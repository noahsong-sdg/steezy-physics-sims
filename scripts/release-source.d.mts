import type {ProducingCodeIdentity} from '../src/platform/provenance/producing-code.js';
export interface ReleaseSource {sourceRevision:string;clean:boolean;producingCode:ProducingCodeIdentity}
export function releaseSource(root?:string):ReleaseSource;
export function assertReleaseSource(recorded:ReleaseSource,revision:string,root?:string):void;
