import {whenVisible} from '../viewer-gate.js';
const detail = await whenVisible(document.getElementById('webgl-stage'));
await import('./ceu-3d.js');
if (detail && document.querySelector('[data-inspect-open][aria-pressed="true"]')) {
  window.dispatchEvent(new CustomEvent('ceu:inspect', {detail}));
}
