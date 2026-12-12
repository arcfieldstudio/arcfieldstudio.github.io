import { exchangeFile } from './file-handoff.js';

const url = new URL(location.href);
const id = url.searchParams.get('file');
if (id && /^[a-f0-9-]{36}$/i.test(id)) {
  window.addEventListener('load', async () => {
    let file;
    try {
      file = await exchangeFile('take', id);
    } catch {
      // The tool displays the same recovery message for expired or unavailable files.
    } finally {
      const current = new URL(location.href);
      current.searchParams.delete('file');
      history.replaceState(history.state, '', current);
      document.dispatchEvent(new CustomEvent('arcfield:file', { detail: file }));
    }
  }, { once: true });
}
