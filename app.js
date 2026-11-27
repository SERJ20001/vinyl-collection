(() => {
  const shell = document.querySelector('.phone-shell');
  const phone = shell.querySelector('.phone');
  const home = phone.querySelector('#collection');
  const auction = phone.querySelector('#auction');
  const listeners = phone.querySelector('#listeners');
  const exchange = phone.querySelector('#exchange');
  const offerText = exchange.querySelector('textarea');
  const notice = phone.querySelector('.notice');
  const loadStatus = phone.querySelector('.load-status');
  let activeAudio = null;
  let noticeTimer;
  let returnFocus;
  let auctionAlbum = null;

  function resize() {
    const viewport = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const landscapePhone = matchMedia('(pointer: coarse) and (orientation: landscape) and (max-height: 500px)').matches;
    const mobile = viewport <= 500 || landscapePhone;
    const contentWidth = landscapePhone ? Math.max(375, viewport) : 375;
    const scale = mobile ? viewport / contentWidth : Math.min(1, (height - 24) / 640);
    const logicalHeight = mobile ? height / scale : Math.min(812, (height - 24) / scale);
    phone.toggleAttribute('data-mobile', mobile);
    phone.toggleAttribute('data-landscape', landscapePhone);
    shell.style.setProperty('--phone-width', contentWidth + 'px');
    shell.style.setProperty('--phone-scale', scale);
    shell.style.setProperty('--phone-height', logicalHeight + 'px');
    shell.style.setProperty('--shell-width', contentWidth * scale + 'px');
    shell.style.setProperty('--shell-height', logicalHeight * scale + 'px');
  }

  function notify(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.classList.add('visible');
    noticeTimer = setTimeout(() => notice.classList.remove('visible'), 2300);
  }

  function stopAudio() {
    activeAudio = null;
    window.vinylPlayer.stop();
    crate.setPlaying(null);
    lots.setPlaying(null);
  }

  async function toggleAudio(source, index) {
    const same = activeAudio?.source === source && activeAudio?.index === index;
    stopAudio();
    if (same) return;
    const request = { source, index };
    activeAudio = request;
    (source === 'collection' ? crate : lots).setPlaying(index);
    const started = await window.vinylPlayer.play(index);
    if (!started && activeAudio === request) {
      stopAudio();
      notify('Не удалось включить звук');
    }
  }

  function openAuction(index = null) {
    if (!auction.hidden) return;
    auctionAlbum = index;
    returnFocus = home.contains(document.activeElement) ? document.activeElement : null;
    location.hash = 'auction';
  }

  function showRoute() {
    stopAudio();
    const isAuction = location.hash === '#auction';
    if (isAuction) collection.reset();
    home.hidden = isAuction;
    auction.hidden = !isAuction;
    if (isAuction) {
      lots.reset();
      if (auctionAlbum !== null) lots.focusAlbum(auctionAlbum);
      auctionAlbum = null;
      auction.querySelector('.auction-back').focus({ preventScroll: true });
    } else if (returnFocus) {
      (returnFocus.offsetParent ? returnFocus : home.querySelector('.vc-add')).focus({ preventScroll: true });
      returnFocus = null;
    }
  }

  async function offerExchange(index) {
    const album = window.vinylAlbums[index];
    const text = 'Предлагаю обменять пластинку «' + album.title + '»' + (album.concept ? '.' : ' — ' + album.artist + '.');
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Обмен пластинками', text });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    offerText.value = text;
    exchange.showModal();
  }

  exchange.querySelector('.copy-offer').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(offerText.value);
      exchange.close();
      notify('Предложение скопировано');
    } catch {
      offerText.focus();
      offerText.select();
    }
  });

  const collection = window.createVinylCollection(home, listeners, {
    auction: openAuction,
    add: openAuction,
    exchange: offerExchange,
    listen(index) {
      const album = window.vinylAlbums[index];
      if (album.concept) return;
      stopAudio();
      const url = new URL('https://music.yandex.ru/search');
      url.searchParams.set('text', album.artist === album.title ? album.title : album.artist + ' ' + album.title);
      window.open(url.href, '_blank', 'noopener,noreferrer');
    },
    selectionChanged: (index) => crate.setMenuOpen(index !== null),
  });
  const crate = window.createVinylHero(home.querySelector('.collection-hero'), {
    toggleAudio: (index) => toggleAudio('collection', index),
    stopAudio,
  });
  const lots = window.createVinylAuction(auction, {
    toggleAudio: (index) => toggleAudio('auction', index),
    back() {
      if (returnFocus) history.back();
      else location.hash = '';
    },
  });

  function prepareImage(image) {
    if (image.complete && !image.naturalWidth) {
      const src = image.getAttribute('src');
      image.removeAttribute('src');
      image.src = src;
    }
    return image.decode();
  }

  async function prepare() {
    loadStatus.hidden = true;
    const images = Array.from(phone.querySelectorAll('img[src]'));
    let deadline;
    try {
      const resources = Promise.all([
        ...images.map(prepareImage),
        document.fonts.load('400 15px "Avito Sans Text"'),
        document.fonts.load('700 24px "Avito Sans Text"'),
        document.fonts.load('500 15px Inter'),
      ]);
      await Promise.race([resources, new Promise((_, reject) => {
        deadline = setTimeout(() => reject(new Error('Время загрузки истекло')), 12000);
      })]);
      await document.fonts.ready;
      home.inert = false;
      phone.classList.add('ready');
      showRoute();
    } catch {
      loadStatus.hidden = false;
    } finally {
      clearTimeout(deadline);
    }
  }

  loadStatus.querySelector('button').addEventListener('click', prepare);
  window.addEventListener('resize', resize);
  window.addEventListener('hashchange', showRoute);
  window.addEventListener('pagehide', stopAudio);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
  resize();
  prepare();
})();
