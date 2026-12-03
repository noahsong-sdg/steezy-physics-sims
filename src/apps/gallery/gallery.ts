import '../../ui/shell/tokens.css';
import '../../ui/shell/shell.css';
import './gallery.css';
import { mountAtomShell } from '../../ui/shell/shell.js';
import { shuffle } from './shuffle.js';

const host = document.querySelector<HTMLElement>('#atom-shell');
if (host) mountAtomShell(host, { active: 'gallery' });

const grid = document.querySelector<HTMLElement>('.gallery-grid');
if (grid) {
  grid.append(...shuffle([...grid.children]));
  grid.classList.add('is-dealt');
}
