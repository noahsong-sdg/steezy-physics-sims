import '../../ui/shell/tokens.css';
import '../../ui/shell/shell.css';
import './smes.css';
import {mountAtomShell, DEFAULT_SCOPES} from '../../ui/shell/shell.js';

mountAtomShell(document.getElementById('atom-shell')!, {active: 'smes', scope: DEFAULT_SCOPES.smes});
