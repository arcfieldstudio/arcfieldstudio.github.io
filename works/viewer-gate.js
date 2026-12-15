export function whenVisible(stage) {
  const loader = stage.querySelector('.viewer-loader') || document.querySelector('.webgl-loader');
  if (loader) loader.style.display = 'none';
  return new Promise(resolve => {
    const ceu = stage.id === 'webgl-stage';
    let button, observer;
    function start(event) {
      observer?.disconnect();
      button?.remove();
      window.removeEventListener('ceu:inspect', inspect);
      if (loader) loader.style.removeProperty('display');
      resolve(event?.detail);
    }
    function inspect(event) {
      if (event.detail.type === 'toggle' && event.detail.active) start(event);
    }
    if (ceu) window.addEventListener('ceu:inspect', inspect);
    if (!matchMedia('(max-width: 760px), (pointer: coarse), (prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) start();
      });
      observer.observe(stage);
    } else if (!ceu) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'af-start3d';
      button.innerHTML = '<span>3D-Modell laden</span>';
      button.onclick = start;
      stage.append(button);
    }
  });
}
