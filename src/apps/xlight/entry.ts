import '../../ui/shell/tokens.css';
import '../../ui/shell/shell.css';
import './xlight.css';
import { mountAtomShell } from '../../ui/shell/shell.js';
import { mountXLightApp } from './xlight-app.js';

const shellHost = document.getElementById('atom-shell');
if (shellHost) {
  mountAtomShell(shellHost, { active: 'xlight' });
}

const appHost = document.getElementById('xlight-view');
if (appHost) {
  mountXLightApp(appHost);
}

const sectionLinks = [...document.querySelectorAll<HTMLAnchorElement>('.xl-subnav a[href^="#"]')];
const syncHash = () => {
  const activeHash = location.hash || '#explorer';
  for (const link of sectionLinks) {
    if (link.getAttribute('href') === activeHash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
};
window.addEventListener('hashchange', syncHash);
syncHash();
