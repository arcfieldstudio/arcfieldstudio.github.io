export async function exchangeFile(mode, id, file) {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open('arcfield-file-handoff', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('files', 'readwrite');
      const store = transaction.objectStore('files');
      let result;
      if (mode === 'put') {
        const now = Date.now();
        const request = store.openCursor();
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) return;
          if (now - cursor.value.createdAt > 600_000) cursor.delete();
          cursor.continue();
        };
        store.put({ file, createdAt: now }, id);
      } else {
        const request = store.get(id);
        request.onsuccess = () => {
          const entry = request.result;
          if (entry && Date.now() - entry.createdAt < 600_000) result = entry.file;
          store.delete(id);
        };
      }
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

const drop = document.querySelector('[data-af-drop]');
if (drop) {
  const input = document.querySelector('#af-file');
  const state = document.querySelector('#af-file-status');
  const english = document.documentElement.lang === 'en';
  const accepted = /\.(stl|obj|3mf|dxf|svg|geojson|json|png|jpe?g|webp|bmp|gif)$/i;
  async function forward(file) {
    if (!file || drop.disabled) return;
    if (!accepted.test(file.name)) {
      state.textContent = english ? 'Choose a CAD file, a 3D model, GeoJSON or an image.' : 'Wähle eine CAD-Datei, ein 3D-Modell, GeoJSON oder ein Bild.';
      return;
    }
    drop.disabled = true;
    state.textContent = english ? 'Opening in Normwerk …' : 'Wird in Normwerk geöffnet …';
    try {
      const id = crypto.randomUUID();
      await exchangeFile('put', id, file);
      location.assign('/tools/?file=' + encodeURIComponent(id));
    } catch {
      state.textContent = english ? 'The file could not be handed over. Open it directly in Tools.' : 'Die Datei konnte nicht übergeben werden. Öffne sie direkt unter Tools.';
      drop.disabled = false;
      input.value = '';
    }
  }
  drop.addEventListener('click', () => input.click());
  input.addEventListener('change', () => void forward(input.files[0]));
  drop.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('is-dragging'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-dragging'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('is-dragging');
    void forward(event.dataTransfer.files[0]);
  });
}
