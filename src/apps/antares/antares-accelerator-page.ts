import {mountBeamStudy} from './beam-study.js';
import {mountMachineNavigation} from '../../ui/navigation/machine-navigation.js';
import {mountAntaresWorkspace} from './antares-workspace.js';
import {mountAcceleratorLesson} from './antares-accelerator-ui.js';
mountMachineNavigation(document.getElementById('machine-navigation')!,'antares');
mountAcceleratorLesson();mountAntaresWorkspace('accelerator');

mountBeamStudy();
