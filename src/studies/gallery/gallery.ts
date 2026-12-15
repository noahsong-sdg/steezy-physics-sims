import '../../platform/shell/tokens.css';
import '../../platform/shell/shell.css';
import './gallery.css';
import { mountAtomShell } from '../../platform/shell/shell.js';

const host = document.querySelector<HTMLElement>('#atom-shell');
if (host) mountAtomShell(host, { active: 'gallery' });
