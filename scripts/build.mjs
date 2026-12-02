import {renderSite} from './render-site.mjs';
import {build} from 'vite';
await renderSite();
await build();
