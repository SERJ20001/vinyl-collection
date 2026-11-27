(() => {
  const positions = [
    [36, 0], [153, 308], [-116, 225], [-353, -3], [380, -87],
    [-192, -334], [112, -355], [-205, 753], [108, 810], [388, 421],
  ];
  const secondsToClose = [72, 164, 213, 325, 470, 634, 794, 872, 1123, 1290];
  const money = new Intl.NumberFormat('ru-RU');

  function displayPrice(value) {
    return typeof value === 'number' ? money.format(value) + ' ₽' : String(value);
  }

  function displayTime(seconds) {
    if (!seconds) return 'Завершён';
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return 'Ещё: ' + String(minutes).padStart(2, '0') + ':' + String(remainder).padStart(2, '0');
  }

  window.createVinylAuction = function (element, { toggleAudio, back }) {
    element.innerHTML = `
      <div class="auction-frame">
        <header class="auction-header">
          <button class="auction-back" type="button" aria-label="Вернуться в коллекцию">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7"/></svg>
          </button>
          <h1>Аукцион</h1>
        </header>
        <div class="auction-field" role="region" tabindex="0" aria-label="Пластинки на аукционе. Перемещайтесь свайпами или стрелками клавиатуры">
          <div class="auction-plane"></div>
        </div>
        <div class="auction-peek" aria-hidden="true"></div>
        <button class="auction-random auction-pill" type="button">Выбрать случайную</button>
        <span class="auction-status" role="status"></span>
      </div>`;

    const field = element.querySelector('.auction-field');
    const plane = field.querySelector('.auction-plane');
    const status = element.querySelector('.auction-status');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const albums = window.vinylAlbums;
    const cards = albums.map((album, index) => {
      const card = document.createElement('article');
      card.className = 'auction-lot';
      card.dataset.slot = index;
      const extra = index - positions.length;
      const [x, y] = positions[index] || [320 * (extra % 3 - 1), 1150 + 300 * Math.floor(extra / 3)];
      card.style.setProperty('--vinyl-color', album.ink);
      card.setAttribute('aria-label', album.artist + ' — ' + album.title);
      card.innerHTML = `
        <span class="auction-price"></span>
        <span class="auction-disc" aria-hidden="true"></span>
        <img class="auction-art" alt="" draggable="false">
        <span class="auction-sleeve-glass" aria-hidden="true"></span>
        <img class="auction-avatar" alt="Последний участник, сделавший ставку" draggable="false">
        <span class="auction-timer auction-pill" role="timer"></span>
        <button class="auction-play" type="button" aria-pressed="false">
          <img src="assets/play.svg" alt="" draggable="false">
          <span aria-hidden="true"></span>
        </button>`;
      card.querySelector('.auction-price').textContent = displayPrice(album.price);
      const cover = card.querySelector('.auction-art');
      if (album.art) {
        cover.src = album.art;
      } else {
        const sleeve = document.createElement('span');
        sleeve.className = 'auction-art auction-placeholder';
        const artist = document.createElement('span');
        artist.textContent = album.artist;
        const title = document.createElement('strong');
        title.textContent = album.title;
        sleeve.append(artist, title);
        cover.replaceWith(sleeve);
      }
      card.querySelector('.auction-avatar').src = index % 2 ? 'assets/avatar-second.png' : 'assets/avatar-first.png';
      const timer = card.querySelector('.auction-timer');
      const play = card.querySelector('.auction-play');
      play.addEventListener('click', () => toggleAudio(index));
      plane.append(card);
      return { card, play, timer, album, x, y, closesAt: secondsToClose[index] ?? 1440 + extra * 160 };
    });

    let originX = 0;
    let originY = 0;
    let previousWidth = 0;
    let previousHeight = 0;
    let selected = -1;
    let drag = null;
    let dragged = false;
    let startedAt = 0;
    let timerId;
    const scrollMode = () => reducedMotion.matches ? 'instant' : 'smooth';

    function setPlaying(indexOrNull) {
      cards.forEach(({ play, album, card }, index) => {
        const playing = index === indexOrNull;
        play.setAttribute('aria-pressed', String(playing));
        play.setAttribute('aria-label', (playing ? 'Приостановить ' : 'Послушать ') + album.artist + ' — ' + album.title);
        card.classList.toggle('is-playing', playing);
      });
    }

    function updateTimers() {
      clearTimeout(timerId);
      if (element.hidden || document.hidden) return;
      if (!startedAt) startedAt = Date.now();
      const elapsed = Date.now() - startedAt;
      const seconds = Math.floor(elapsed / 1000);
      cards.forEach(({ timer, closesAt }) => {
        timer.textContent = displayTime(Math.max(0, closesAt - seconds));
      });
      if (cards.some(({ closesAt }) => closesAt > seconds)) timerId = setTimeout(updateTimers, 1000 - elapsed % 1000);
    }

    function layout(startAtHome) {
      const width = field.clientWidth;
      const height = field.clientHeight;
      if (!width || !height) return;
      if (!startAtHome && width === previousWidth && height === previousHeight) return;

      const homeX = (375 - width) / 2;
      const cameraX = startAtHome || !previousWidth ? homeX : field.scrollLeft - originX + (previousWidth - width) / 2;
      const cameraY = startAtHome || !previousHeight ? 0 : field.scrollTop - originY + (previousHeight - height) / 2;
      const centeredX = cards.map(({ x }) => x + 150 - width / 2);
      const centeredY = cards.map(({ y }) => y + 160 - height / 2);
      originX = -Math.min(homeX, ...centeredX);
      originY = -Math.min(0, ...centeredY);
      plane.style.width = Math.ceil(width + originX + Math.max(homeX, ...centeredX)) + 'px';
      plane.style.height = Math.ceil(height + originY + Math.max(0, ...centeredY)) + 'px';
      cards.forEach(({ card, x, y }) => {
        card.style.left = x + originX + 'px';
        card.style.top = y + originY + 'px';
      });
      previousWidth = width;
      previousHeight = height;
      field.scrollTo({ left: originX + cameraX, top: originY + cameraY, behavior: 'instant' });
    }

    function reset() {
      selected = -1;
      drag = null;
      dragged = false;
      field.classList.remove('is-dragging');
      layout(true);
      status.textContent = '';
      setPlaying(null);
      updateTimers();
    }

    field.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged = false;
      const box = field.getBoundingClientRect();
      field.scrollTo({ left: field.scrollLeft, top: field.scrollTop, behavior: 'instant' });
      drag = {
        id: event.pointerId, x: event.clientX, y: event.clientY,
        lastX: event.clientX, lastY: event.clientY, lastAt: event.timeStamp,
        left: field.scrollLeft, top: field.scrollTop, scale: field.clientWidth / box.width,
        velocityX: 0, velocityY: 0,
      };
    });

    field.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!dragged && Math.hypot(dx, dy) < 5) return;
      if (!dragged) {
        dragged = true;
        field.classList.add('is-dragging');
        field.setPointerCapture(event.pointerId);
      }
      const dt = Math.max(1, event.timeStamp - drag.lastAt);
      drag.velocityX = (event.clientX - drag.lastX) * drag.scale / dt;
      drag.velocityY = (event.clientY - drag.lastY) * drag.scale / dt;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      drag.lastAt = event.timeStamp;
      field.scrollTo({ left: drag.left - dx * drag.scale, top: drag.top - dy * drag.scale, behavior: 'instant' });
    });

    function finishDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      if (dragged && event.type === 'pointerup' && !reducedMotion.matches && event.timeStamp - drag.lastAt < 70) {
        const coast = velocity => Math.max(-180, Math.min(180, -85 * velocity));
        field.scrollBy({ left: coast(drag.velocityX), top: coast(drag.velocityY), behavior: 'smooth' });
      }
      drag = null;
      field.classList.remove('is-dragging');
    }

    field.addEventListener('pointerup', finishDrag);
    field.addEventListener('pointercancel', finishDrag);
    field.addEventListener('lostpointercapture', event => {
      if (event.target === field) finishDrag(event);
    });
    field.addEventListener('click', event => {
      if (dragged && event.detail !== 0) {
        event.preventDefault();
        event.stopPropagation();
        dragged = false;
      }
    }, true);

    field.addEventListener('keydown', event => {
      const deltas = { ArrowLeft: [-110, 0], ArrowRight: [110, 0], ArrowUp: [0, -110], ArrowDown: [0, 110] };
      if (!Object.hasOwn(deltas, event.key)) return;
      event.preventDefault();
      const [left, top] = deltas[event.key];
      field.scrollBy({ left, top, behavior: scrollMode() });
    });

    function focusAlbum(index) {
      if (!cards[index]) return;
      selected = index;
      const { album, x, y } = cards[index];
      field.scrollTo({
        left: originX + x + 150 - field.clientWidth / 2,
        top: originY + y + 160 - field.clientHeight / 2,
        behavior: scrollMode(),
      });
      status.textContent = album.artist + ' — ' + album.title + ', ' + displayPrice(album.price) + '.';
    }

    element.querySelector('.auction-back').addEventListener('click', back);
    element.querySelector('.auction-random').addEventListener('click', () => {
      const candidates = cards.map((_, index) => index).filter(index => cards.length === 1 || index !== selected);
      focusAlbum(candidates[Math.floor(Math.random() * candidates.length)]);
    });

    new ResizeObserver(() => layout(false)).observe(field);
    new MutationObserver(updateTimers).observe(element, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('visibilitychange', updateTimers);
    reset();
    return { reset, setPlaying, focusAlbum };
  };
})();
