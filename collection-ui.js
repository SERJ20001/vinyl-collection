(() => {
  const actionLabels = { auction: 'На аукцион', exchange: 'Обменять', listen: 'Слушать в' };

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function makeButton(className, label) {
    const button = makeElement('button', className, label);
    button.type = 'button';
    return button;
  }

  function makeImage(filename) {
    const image = document.createElement('img');
    image.src = 'assets/' + filename;
    image.alt = '';
    image.draggable = false;
    return image;
  }

  function coverLabel(album, className) {
    const label = new Image();
    label.className = className;
    label.src = album.art;
    label.alt = '';
    label.draggable = false;
    return label;
  }

  function makeActions(container, run, actions) {
    for (const action of actions) {
      const button = makeButton('vc-action vc-action-' + action, actionLabels[action]);
      if (action === 'listen') {
        button.append(makeImage('music-service.png'));
        button.setAttribute('aria-label', 'Слушать в Яндекс Музыке');
        button.title = 'Открыть Яндекс Музыку';
      }
      button.addEventListener('click', () => run(action));
      container.append(button);
    }
  }

  window.createVinylCollection = (element, dialog, callbacks) => {
    const hero = makeElement('div', 'collection-hero');
    const title = makeElement('h1', 'vc-title');
    const titleIcons = makeElement('span', 'vc-title-icons', '🎵🎧🎹');
    titleIcons.setAttribute('aria-hidden', 'true');
    title.append(makeElement('span', 'vc-title-text', 'Моя коллекция винила'), ' ', titleIcons);
    const scroller = makeElement('div', 'vc-scroll');
    const content = makeElement('div', 'vc-content');
    const rows = makeElement('div', 'vc-list');
    const actionBar = makeElement('div', 'vc-actions');
    const mini = makeButton('vc-listeners-mini');
    const add = makeButton('vc-add', 'Пополнить коллекцию');
    const shade = makeButton('vc-shade');
    const sheet = makeElement('div', 'vc-sheet');
    const listenerTitle = makeElement('h2', 'vc-sheet-title', '120+ человек сейчас ищут такую пластинку и слушают треки');
    const listenerText = makeElement('p', 'vc-sheet-description', 'Можно предложить им слушать вместе или продать / обменять ваш винил');
    const sheetActions = makeElement('div', 'vc-sheet-actions');
    const sheetPair = makeElement('div', 'vc-sheet-pair');
    const sheetMusic = makeElement('div', 'vc-sheet-music');
    let selected = -1;
    let sheetStart = null;
    let listenersDismissed = false;

    element.classList.add('vc-home');
    mini.setAttribute('aria-label', 'Посмотреть, кто ищет эту пластинку');
    mini.setAttribute('aria-haspopup', 'dialog');
    for (const part of ['faces', 'note-large', 'note-small']) {
      const small = makeImage('listeners-mini.png');
      small.className = 'vc-mini-' + part;
      mini.append(small);
      const large = makeImage('listeners.png');
      large.className = 'vc-sheet-art vc-sheet-' + part;
      sheet.append(large);
    }
    actionBar.setAttribute('role', 'group');
    actionBar.setAttribute('aria-label', 'Действия с пластинкой');
    actionBar.id = 'vc-row-actions';
    actionBar.hidden = true;
    const albums = window.vinylAlbums;
    const rowButtons = albums.map((album, index) => {
      const button = makeButton('vc-row');
      button.style.setProperty('--ink', album.ink);
      const disc = makeElement('span', 'vc-row-disc');
      disc.append(makeImage('record.png'));
      if (album.art) disc.append(coverLabel(album, 'vc-disc-label'));
      button.setAttribute('aria-expanded', 'false');
      const trackNames = album.concept ? '' : album.tracks.join(', ');
      button.setAttribute('aria-label', [album.title, album.artist, trackNames, 'Действия с пластинкой ' + (index + 1) + ' из ' + albums.length].filter(Boolean).join('. '));
      button.setAttribute('aria-controls', actionBar.id);
      button.append(
        makeElement('span', 'vc-row-title', album.title),
        makeElement('span', 'vc-row-artist', album.artist)
      );
      if (trackNames) button.append(makeElement('span', 'vc-tracks', 'Треки: ' + trackNames));
      button.append(disc);
      button.addEventListener('click', () => selectRow(index));
      rows.append(button);
      return button;
    });

    function closeActions() {
      if (selected >= 0) {
        rowButtons[selected].setAttribute('aria-expanded', 'false');
        callbacks.selectionChanged?.(null);
      }
      selected = -1;
      actionBar.hidden = true;
      mini.hidden = listenersDismissed;
      element.classList.remove('vc-actions-open');
    }

    function selectRow(index) {
      const closing = selected === index;
      closeActions();
      if (closing) return;
      selected = index;
      actionBar.style.setProperty('--ink', albums[index].ink);
      rowButtons[index].setAttribute('aria-expanded', 'true');
      const button = rowButtons[index];
      actionBar.style.top = button.offsetTop + button.offsetHeight - 5 + 'px';
      const concept = Boolean(albums[index].concept);
      actionBar.toggleAttribute('data-concept', concept);
      actionBar.querySelector('.vc-action-listen').hidden = concept;
      actionBar.hidden = false;
      mini.hidden = true;
      element.classList.add('vc-actions-open');
      callbacks.selectionChanged?.(index);
      const scale = scroller.getBoundingClientRect().height / scroller.clientHeight;
      const overflow = actionBar.getBoundingClientRect().bottom + 8 * scale - add.getBoundingClientRect().top;
      if (overflow > 0) scroller.scrollTop += Math.ceil(overflow / scale);
    }

    function closeListeners() {
      if (!dialog.open) return;
      dialog.close();
      element.inert = false;
      listenersDismissed = true;
      mini.hidden = true;
      rowButtons[0].focus({ preventScroll: true });
    }

    function runAction(action) {
      const index = Math.max(0, selected);
      closeListeners();
      closeActions();
      callbacks[action]?.(index);
    }

    makeActions(actionBar, runAction, ['auction', 'exchange', 'listen']);
    makeActions(sheetPair, runAction, ['auction', 'exchange']);
    makeActions(sheetMusic, runAction, ['listen']);
    listenerTitle.id = 'vc-listener-title';
    dialog.classList.add('vc-dialog');
    dialog.setAttribute('aria-labelledby', listenerTitle.id);
    dialog.setAttribute('aria-modal', 'true');
    shade.setAttribute('aria-label', 'Закрыть');
    shade.addEventListener('click', closeListeners);
    sheetActions.append(sheetPair, sheetMusic);
    const turntable = makeElement('span', 'vc-sheet-turntable');
    const vinyl = makeElement('span', 'vc-sheet-vinyl');
    vinyl.append(makeImage('record.png'));
    if (albums[0]?.art) {
      const discLabel = makeElement('span', 'vc-listener-disc-label');
      discLabel.append(coverLabel(albums[0], 'vc-disc-label'));
      vinyl.append(discLabel);
    }
    if (albums[0]) sheet.style.setProperty('--ink', albums[0].ink);
    turntable.append(vinyl);
    sheet.append(turntable, listenerTitle, listenerText, sheetActions);
    dialog.replaceChildren(shade, sheet);
    mini.addEventListener('click', () => {
      closeActions();
      element.inert = true;
      dialog.show();
      sheetPair.querySelector('button').focus({ preventScroll: true });
    });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeListeners();
      } else if (event.key === 'Tab') {
        const first = shade;
        const last = sheetMusic.querySelector('button');
        if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    });
    sheet.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && !event.target.closest('button')) sheetStart = [event.clientX, event.clientY];
    });
    sheet.addEventListener('pointerup', event => {
      if (sheetStart && event.clientY - sheetStart[1] > 55 && Math.abs(event.clientX - sheetStart[0]) < 60) closeListeners();
      sheetStart = null;
    });
    sheet.addEventListener('pointercancel', () => { sheetStart = null; });
    element.addEventListener('keydown', event => {
      if (event.key === 'Escape' && selected >= 0) {
        rowButtons[selected].focus({ preventScroll: true });
        closeActions();
      }
    });
    element.addEventListener('click', event => {
      if (selected >= 0 && !event.target.closest('.vc-row, .vc-actions')) closeActions();
    });
    scroller.addEventListener('scroll', () => {
      if (selected < 0) return;
      const bounds = actionBar.getBoundingClientRect();
      if (bounds.bottom > add.getBoundingClientRect().top || bounds.top < scroller.getBoundingClientRect().top) closeActions();
    }, { passive: true });
    add.addEventListener('click', () => callbacks.add?.());
    content.append(hero, title, rows, mini, actionBar);
    scroller.append(content);
    element.replaceChildren(scroller, add);
    return { reset() { closeListeners(); closeActions(); scroller.scrollTop = 0; } };
  };
})();
