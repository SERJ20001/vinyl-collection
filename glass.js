(() => {
  const surfaces = [
    '.vc-row', '.vc-action', '.vc-add', '.exchange-actions button',
    '.album[data-depth="0"] .sleeve', '.album[data-depth="0"] .play-icon',
    '.auction-lot', '.auction-back', '.auction-random', '.auction-play',
  ].join(', ');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const passiveCapture = { capture: true, passive: true };
  let surface = null;
  let press = null;
  let frame = 0;
  let point;
  let light = null;

  function setSurface(next) {
    if (surface === next) return;
    if (surface) {
      surface.removeAttribute('data-glass-active');
      surface.removeAttribute('data-glass-pressed');
    }
    surface = next;
    light = null;
    surface?.setAttribute('data-glass-active', '');
  }

  function draw(time) {
    frame = 0;
    if (!surface || reduceMotion.matches) return;
    const bounds = surface.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const targetX = Math.max(0, Math.min(1, (point.clientX - bounds.left) / bounds.width));
    const targetY = Math.max(0, Math.min(1, (point.clientY - bounds.top) / bounds.height));
    if (!light) light = { x: targetX, y: targetY, time };
    const blend = 1 - Math.exp(-Math.min(time - light.time, 32) / 42);
    const x = light.x + (targetX - light.x) * blend;
    const y = light.y + (targetY - light.y) * blend;
    light = { x, y, time };
    const style = surface.style;
    style.setProperty('--glass-x', (x * 100).toFixed(1) + '%');
    style.setProperty('--glass-y', (y * 100).toFixed(1) + '%');
    style.setProperty('--glass-rx', ((.5 - y) * 4.6).toFixed(2) + 'deg');
    style.setProperty('--glass-ry', ((x - .5) * 4.6).toFixed(2) + 'deg');
    style.setProperty('--glass-shadow-x', ((.5 - x) * 8).toFixed(1) + 'px');
    style.setProperty('--glass-shadow-y', ((.5 - y) * 5).toFixed(1) + 'px');
    if (Math.max(Math.abs(targetX - x), Math.abs(targetY - y)) > .002) frame = requestAnimationFrame(draw);
  }

  function track(event) {
    setSurface(event.target.closest?.(surfaces) ?? null);
    if (!surface || reduceMotion.matches) return;
    point = event;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function reset() {
    setSurface(null);
    press = null;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  window.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    track(event);
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, element: surface, dragging: false };
    surface?.setAttribute('data-glass-pressed', '');
  }, passiveCapture);

  window.addEventListener('pointermove', event => {
    if (!event.isPrimary) return;
    if (press?.id === event.pointerId) {
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) press.dragging = true;
      if (press.dragging || event.target.closest?.(surfaces) !== press.element) {
        setSurface(null);
        return;
      }
    } else if (event.pointerType === 'touch' || event.buttons) return;
    track(event);
  }, passiveCapture);

  window.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId) return;
    const keepHover = !press.dragging && event.pointerType === 'mouse';
    press = null;
    surface?.removeAttribute('data-glass-pressed');
    if (keepHover) track(event);
    else setSurface(null);
  }, passiveCapture);

  window.addEventListener('pointerout', event => {
    if (event.isPrimary && surface && !surface.contains(event.relatedTarget)) setSurface(null);
  }, passiveCapture);
  window.addEventListener('pointercancel', event => { if (event.isPrimary) reset(); }, passiveCapture);
  window.addEventListener('scroll', reset, passiveCapture);
  window.addEventListener('close', reset, true);
  window.addEventListener('blur', reset);
  window.addEventListener('hashchange', reset);
  reduceMotion.addEventListener('change', reset);
})();
