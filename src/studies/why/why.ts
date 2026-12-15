import '../../platform/shell/tokens.css';
import '../../platform/shell/shell.css';
import './why.css';
import { mountAtomShell } from '../../platform/shell/shell.js';

const host = document.querySelector<HTMLElement>('#atom-shell');
if (host) mountAtomShell(host, { active: 'why' });
