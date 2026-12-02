import '../../ui/shell/tokens.css';
import '../../ui/shell/shell.css';
import './gallery.css';
import { DEFAULT_SCOPES, mountAtomShell } from '../../ui/shell/shell.js';

const host = document.querySelector<HTMLElement>('#atom-shell');
if (host) mountAtomShell(host, { active: 'gallery', scope: DEFAULT_SCOPES.gallery });
