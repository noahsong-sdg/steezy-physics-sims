import './ui/tokens.css';
import './ui/shell.css';
import './smes.css';
import {mountAtomShell, DEFAULT_SCOPES} from './ui/shell.js';

mountAtomShell(document.getElementById('atom-shell')!, {active: 'smes', scope: DEFAULT_SCOPES.smes});
