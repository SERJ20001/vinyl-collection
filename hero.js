window.createVinylHero = function (crate, { toggleAudio, stopAudio }) {
  const albums = window.vinylAlbums;

  const stage = document.createElement('div');
  stage.className = 'stage';
  const stack = document.createElement('div');
  stack.className = 'stack';
  const announcement = document.createElement('span');
  announcement.className = 'visually-hidden';
  announcement.setAttribute('role', 'status');
  stage.append(stack);
  crate.append(stage, announcement);
  const template = document.querySelector('#album');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let current = 0;
  let playing = false;
  let revealed = false;
  let gesture = null;
  let flight = null;
  let queued = null;

  const wrap = (index) => (index + albums.length) % albums.length;

  const entries = albums.map((album, index) => {
    const card = template.content.firstElementChild.cloneNode(true);
    card.dataset.depth = index;
    const button = card.querySelector('.sleeve');
    const playButton = card.querySelector('.play-icon');
    const cover = card.querySelector('.cover');
    const art = album.art?.trim();
    if (art) cover.src = art;
    else cover.parentElement.dataset.number = String(index + 1).padStart(2, '0');
    card.querySelector('.artist').textContent = album.artist;
    card.querySelector('.title').textContent = album.title;
    card.style.setProperty('--ink', album.ink);
    stack.append(card);

    return { card, button, playButton };
  });

  function updatePlayback() {
    const { card, button, playButton } = entries[current];
    const album = albums[current];
    const name = album.title + ', ' + album.artist;
    card.classList.toggle('is-playing', playing);
    playButton.setAttribute('aria-pressed', String(playing));
    playButton.setAttribute('aria-label', (playing ? 'Приостановить ' : 'Слушать ') + name);
    card.classList.toggle('is-revealed', revealed);
    button.setAttribute('aria-expanded', String(revealed));
    button.setAttribute('aria-label', (revealed ? 'Убрать пластинку ' : 'Выдвинуть пластинку ') + name);
    crate.classList.toggle('has-record-out', revealed && !flight);
  }

  function updateStack() {
    entries.forEach(({ card, button, playButton }, index) => {
      const front = index === current;
      card.dataset.depth = wrap(index - current);
      card.inert = !front;
      button.tabIndex = front ? 0 : -1;
      playButton.tabIndex = front ? 0 : -1;
    });
    announcement.textContent = albums[current].title + ', ' + (current + 1) + ' из ' + albums.length;
    updatePlayback();
  }

  function clearPointerPose() {
    const { card } = entries[current];
    card.classList.remove('is-dragging');
    card.style.removeProperty('--drag');
  }

  function choose(index, direction) {
    if (flight) {
      queued = index === flight.index ? null : { index, direction };
      return;
    }
    if (index === current) return;
    flight = { index, direction };
    gesture = null;
    revealed = false;
    playing = false;
    stopAudio();
    updatePlayback();
    const { card, button, playButton } = entries[current];
    const focusedControl = document.activeElement;
    const keepFocus = focusedControl === button || focusedControl === playButton;
    clearPointerPose();
    card.style.setProperty('--throw-x', direction > 0 ? '-105%' : '105%');
    card.style.setProperty('--throw-angle', direction > 0 ? '-16deg' : '16deg');
    card.classList.add('is-leaving');

    function finish() {
      card.classList.remove('is-leaving');
      current = index;
      flight = null;
      updateStack();
      if (keepFocus && (document.activeElement === focusedControl || document.activeElement === document.body)) {
        const nextControl = focusedControl === button ? entries[current].button : entries[current].playButton;
        nextControl.focus({ preventScroll: true });
      }
      if (queued) {
        const next = queued;
        queued = null;
        requestAnimationFrame(() => {
          if (!flight && current === index) choose(next.index, next.direction);
        });
      }
    }

    if (reducedMotion.matches) finish();
    else flight.timer = window.setTimeout(finish, 270);
  }

  function step(direction) {
    choose(wrap((queued?.index ?? flight?.index ?? current) + direction), direction);
  }

  for (const [index, { card, button, playButton }] of entries.entries()) {
    let suppressClick = false;
    playButton.addEventListener('click', () => {
      if (index === current && !flight) toggleAudio(index);
    });
    button.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || flight) return;
      suppressClick = false;
      gesture = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        time: event.timeStamp, lastX: event.clientX, velocity: 0, axis: null,
      };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener('pointermove', (event) => {
      if (index !== current || flight || gesture?.id !== event.pointerId) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (!gesture.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
        gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        suppressClick = true;
        if (gesture.axis === 'x') card.classList.add('is-dragging');
      }
      if (gesture.axis !== 'x') return;
      gesture.velocity = (event.clientX - gesture.lastX) / Math.max(1, event.timeStamp - gesture.time);
      gesture.lastX = event.clientX;
      gesture.time = event.timeStamp;
      const displayScale = stack.getBoundingClientRect().width / stack.offsetWidth;
      card.style.setProperty('--drag', (dx * .55 / displayScale).toFixed(2) + 'px');
    });
    button.addEventListener('pointerup', (event) => {
      if (!gesture || gesture.id !== event.pointerId) return;
      const { x, axis, velocity, time } = gesture;
      gesture = null;
      if (axis !== 'x') return;
      const dx = event.clientX - x;
      const flick = event.timeStamp - time < 90 && Math.abs(velocity) > .45 && Math.sign(dx) === Math.sign(velocity);
      if (Math.abs(dx) > stack.getBoundingClientRect().width * .16 || (Math.abs(dx) > 18 && flick)) {
        step(dx < 0 ? 1 : -1);
      } else {
        clearPointerPose();
      }
    });
    button.addEventListener('lostpointercapture', (event) => {
      if (gesture?.id !== event.pointerId) return;
      gesture = null;
      suppressClick = true;
      clearPointerPose();
    });
    button.addEventListener('click', (event) => {
      if (index === current && !flight && (!suppressClick || event.detail === 0)) {
        revealed = !revealed;
        updatePlayback();
      }
      suppressClick = false;
    });
  }

  crate.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });

  function setPlaying(index) {
    if (index !== null && (current !== index || flight)) {
      if (flight) clearTimeout(flight.timer);
      flight = null;
      queued = null;
      playing = false;
      revealed = false;
      gesture = null;
      entries[current].card.classList.remove('is-leaving');
      updatePlayback();
      clearPointerPose();
      current = index;
      updateStack();
    }
    playing = index !== null;
    updatePlayback();
  }

  updateStack();
  return { setPlaying, setMenuOpen(open) { crate.classList.toggle('menu-open', open); } };
};
