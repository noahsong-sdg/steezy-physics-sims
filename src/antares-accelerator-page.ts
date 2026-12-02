import {mountMachineNavigation} from './machine-navigation.js';
import {mountAntaresWorkspace} from './antares-workspace.js';
import {mountAcceleratorLesson} from './antares-accelerator-ui.js';
import {mountBeamStudy} from './beam-study.js';
mountMachineNavigation(document.getElementById('machine-navigation')!,'antares');
mountAcceleratorLesson();mountAntaresWorkspace('accelerator');
document.getElementById('accelerator-schematic')!.remove();
document.querySelector('#accelerator-foundations > h2')!.remove();
mountBeamStudy();
