const hubJumps = [...document.querySelectorAll('.hub-jumps a')];

function markSection() {
  const jump = hubJumps.find((link) => link.hash === location.hash);
  for (const link of hubJumps) {
    if (link === jump) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', markSection);
markSection();

const hubPreview = document.querySelector('.hub-preview');
if (hubPreview) {
  const image = hubPreview.querySelector('img');
  const caption = hubPreview.querySelector('strong');
  let activeImage = image.getAttribute('src');

  for (const row of document.querySelectorAll('.hub-row[data-preview]')) {
    const updatePreview = () => {
      const src = row.dataset.preview;
      if (hubPreview.getClientRects().length === 0 || src === activeImage) return;
      activeImage = src;
      const title = row.querySelector('.hub-row-name').textContent;
      const next = new Image();
      next.src = src;
      next.decode().then(() => {
        if (activeImage !== src) return;
        image.src = src;
        caption.textContent = title;
      }).catch(() => {
        if (activeImage === src) activeImage = image.getAttribute('src');
      });
    };

    row.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') updatePreview();
    });
    row.addEventListener('focus', updatePreview);
  }
}

