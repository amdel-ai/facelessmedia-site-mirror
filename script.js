/* Shared lead submission: wait for the real server acknowledgement. */
async function fmSubmitLead(form) {
  var data = new FormData(form);
  var bytes = 0;
  for (var value of data.values()) if (value instanceof File) bytes += value.size;
  // Reserve room for multipart overhead and text fields within the function limit.
  if (bytes > 4000000) throw new Error('Photos are too large in total. Please remove or resize some photos (4 MB total).');
  var response;
  try {
    response = await fetch(form.action, {
      method: 'POST', body: data, headers: { Accept: 'application/json' }
    });
  } catch (_) {
    throw new Error('Could not send your request. Please check your connection and try again.');
  }
  var result;
  try { result = await response.json(); } catch (_) {}
  if (!response.ok || !result || result.ok !== true) {
    throw new Error(result && result.message || 'We could not confirm receipt. Please try again later.');
  }
}
function fmLeadError(form, message) {
  var note = form.querySelector('.lead-error');
  if (!note) {
    note = document.createElement('p');
    note.className = 'form__note span-2 lead-error';
    note.setAttribute('role', 'alert');
    note.style.color = '#a80000';
    form.insertBefore(note, form.querySelector('[type=submit]'));
  }
  note.textContent = message || '';
}

// Faceless Media, small interactions: mobile menu, format tabs, scroll reveals.
(function () {
  // Mobile menu
  var header = document.querySelector('.site-header');
  var menuBtn = document.querySelector('.menu-btn');
  if (menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = header.classList.toggle('is-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    header.querySelectorAll('.nav a').forEach(function (a) {
      a.addEventListener('click', function () {
        header.classList.remove('is-open');
        menuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Nav highlight follows the section in view
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a'));
  var sections = navLinks.map(function (a) {
    var id = a.getAttribute('href').slice(1);
    return id === 'top' ? document.body : document.getElementById(id);
  });
  function setActive() {
    var y = window.scrollY + window.innerHeight * 0.35;
    var idx = 0;
    sections.forEach(function (s, i) {
      if (s && s !== document.body && s.offsetTop <= y) idx = i;
    });
    navLinks.forEach(function (a, i) { a.classList.toggle('is-active', i === idx); });
  }
  window.addEventListener('scroll', setActive, { passive: true });
  setActive();

  // Format tabs
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      panel.hidden = !on;
      panel.classList.toggle('is-active', on);
    });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (next) { e.preventDefault(); selectTab(next); next.focus(); }
    });
  });

  // Reveal on scroll + stat cover wipe
  var targets = document.querySelectorAll('.reveal, .stats');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.18 });
    targets.forEach(function (t) { io.observe(t); });
  } else {
    targets.forEach(function (t) { t.classList.add('is-in'); });
  }

  // Footer year
  var yr = document.querySelector('[data-year]');
  if (yr) yr.textContent = new Date().getFullYear();
})();

/* Sample ad clips: hold still for reduced motion */
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('.phone__video, .mini video').forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); });
}

/* Sample ad clips: one card on the page plays with sound at a time */
(function () {
  var personas = document.querySelector('.personas');
  var buttons = document.querySelectorAll('.phone__sound');
  if (!buttons.length) return;
  function muteAll() {
    buttons.forEach(function (b) {
      var v = b.parentNode.querySelector('video');
      if (v) v.muted = true;
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', 'Play this ad with sound');
    });
    if (personas) personas.classList.remove('is-listening');
  }
  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var v = btn.parentNode.querySelector('video');
      if (!v) return;
      var on = btn.getAttribute('aria-pressed') === 'true';
      muteAll();
      if (on) return;
      v.currentTime = 0;
      v.muted = false;
      v.play();
      btn.setAttribute('aria-pressed', 'true');
      btn.setAttribute('aria-label', 'Mute this ad');
      if (personas && personas.contains(btn)) personas.classList.add('is-listening');
    });
  });
  // The quote bubble covers the captions: show it for the first 3 s of each loop
  // (muted autoplay), then fade it out; keep it hidden while the sound is on.
  document.querySelectorAll(".phone").forEach(function (card) {
    var v = card.querySelector("video");
    if (!v || !card.querySelector(".phone__hook")) return;
    function sync() { card.classList.toggle("is-watching", !v.muted || v.currentTime > 3); }
    v.addEventListener("timeupdate", sync);
    v.addEventListener("volumechange", sync);
  });
  // Switching format tabs hides the playing card, so silence it too
  document.querySelectorAll('[role="tab"]').forEach(function (t) {
    t.addEventListener('click', muteAll);
  });
})();


/* Claim pop-up: opens from every [data-claim] button; resizes up to 8 photos in the browser */
(function () {
  var dlg = document.getElementById('claim');
  if (!dlg || typeof dlg.showModal !== 'function') return; // old browsers: buttons fall back to #claim
  var form = dlg.querySelector('form');
  var picker = document.getElementById('claim-photos');
  var drop = dlg.querySelector('.photos__drop');
  var list = dlg.querySelector('.photos__list');
  var count = dlg.querySelector('.photos__count');
  var msg = dlg.querySelector('.photos__msg');
  var slots = form.querySelectorAll('input[name^="photo_"]');
  var MAX = 8, EDGE = 2048, items = [], opener = null;

  function open(e) { if (e) e.preventDefault(); opener = document.activeElement; dlg.showModal(); var f = form.querySelector('input:not([type=hidden]):not([tabindex])'); if (f) f.focus(); }
  function close() { dlg.close(); }
  document.addEventListener('click', function (e) { var t = e.target.closest('[data-claim]'); if (t) open(e); });
  dlg.querySelector('.claim__close').addEventListener('click', close);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
  dlg.addEventListener('close', function () { if (opener && opener.focus) opener.focus(); });
  if (location.hash === '#claim') open();
  window.addEventListener('pageshow', function () { var b = form.querySelector('[type=submit]'); b.disabled = false; b.firstChild.textContent = 'Book my 15-min call '; });

  function shrink(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, EDGE / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) {
          if (!b) return resolve(file);
          var name = (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg';
          resolve(new File([b], name, { type: 'image/jpeg' }));
        }, 'image/jpeg', 0.9);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file.size < 2.5e6 ? file : null); };
      img.src = url;
    });
  }
  function sync() {
    slots.forEach(function (slot, i) {
      var dt = new DataTransfer(), it = items[i];
      if (it && it.ready) dt.items.add(it.ready);
      slot.files = dt.files;
    });
    count.textContent = items.length + ' of ' + MAX;
    drop.classList.toggle('is-full', items.length >= MAX);
    picker.disabled = items.length >= MAX;
  }
  function render() {
    list.innerHTML = '';
    items.forEach(function (it, i) {
      var li = document.createElement('li'); if (!it.ready) li.className = 'is-busy';
      var img = document.createElement('img'); img.src = it.thumb; img.alt = 'Photo ' + (i + 1);
      var b = document.createElement('button'); b.type = 'button'; b.textContent = '\u00d7'; b.setAttribute('aria-label', 'Remove photo ' + (i + 1));
      b.addEventListener('click', function () { URL.revokeObjectURL(it.thumb); items.splice(items.indexOf(it), 1); msg.textContent = ''; render(); sync(); });
      li.appendChild(img); li.appendChild(b); list.appendChild(li);
    });
  }
  function add(files) {
    var imgs = Array.prototype.filter.call(files, function (f) { return /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name); });
    var room = MAX - items.length;
    msg.textContent = imgs.length > room ? 'Up to 8 photos. We added the first ' + Math.max(room, 0) + '.' : '';
    imgs.slice(0, Math.max(room, 0)).forEach(function (f) {
      var it = { thumb: URL.createObjectURL(f), ready: null };
      it.job = shrink(f).then(function (out) {
        if (!out) { items.splice(items.indexOf(it), 1); msg.textContent = 'One photo could not be read. Please send it as JPG or PNG.'; }
        else it.ready = out;
        render(); sync();
      });
      items.push(it);
    });
    render(); sync();
  }
  picker.addEventListener('change', function () { add(picker.files); picker.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('is-over'); }); });
  drop.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer) add(e.dataTransfer.files); });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = form.querySelector('[type=submit]');
    if (btn.disabled) return;
    btn.disabled = true; btn.firstChild.textContent = 'Sending... ';
    fmLeadError(form, '');
    try {
      await Promise.all(items.map(function (it) { return it.job; }));
      sync();
      await fmSubmitLead(form);
      window.location.assign('/thanks');
    } catch (err) {
      fmLeadError(form, err.message);
      btn.disabled = false;
      btn.firstChild.textContent = 'Book my 15-min call ';
    }
  });
})();

/* Sample ads runner: scrolls on its own, and visitors can grab it and drag it
   back or forward (mouse or finger). Pauses on mouse hover and while an ad plays with sound. */
(function () {
  var root = document.querySelector('.personas');
  var track = root && root.querySelector('.personas__track');
  if (!track || !window.requestAnimationFrame) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DURATION = 55000; // ms for one full set, same pace as the old CSS animation
  var x = 0, loop = 1, speed = 0, last = 0, hover = false, onScreen = true;
  var drag = null, suppressClick = false;
  root.classList.add('is-draggable');

  function measure() {
    var gap = parseFloat(getComputedStyle(track).columnGap) || 18;
    loop = track.scrollWidth / 2 + gap / 2;
    speed = loop / DURATION;
  }
  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);

  function frame(t) {
    var dt = last ? Math.min(t - last, 100) : 0;
    last = t;
    if (!reduce && !hover && !drag && onScreen && !root.classList.contains('is-listening')) x += speed * dt;
    x = ((x % loop) + loop) % loop;
    track.style.transform = 'translate3d(' + (-x) + 'px,0,0)';
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; }).observe(root);
  }

  root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
  root.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hover = false; });

  track.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = { id: e.pointerId, startX: e.clientX, startOffset: x, moved: false };
  });
  track.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      root.classList.add('is-dragging');
      try { track.setPointerCapture(e.pointerId); } catch (err) {}
    }
    if (drag.moved) x = drag.startOffset - dx;
  });
  function end(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    if (drag.moved) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 300); }
    drag = null;
    root.classList.remove('is-dragging');
  }
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);
  track.addEventListener('lostpointercapture', end);
  // A drag that ends over a speaker button must not also toggle the sound
  root.addEventListener('click', function (e) {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; }
  }, true);
  track.addEventListener('dragstart', function (e) { e.preventDefault(); });
})();


/* Offer pop-up: shows once, after 20 seconds on the page or when the visitor scrolls halfway down.
   Closing it hides it for 3 days; sending the form, or opening the call form, hides it for good. */
(function () {
  var dlg = document.getElementById('offer');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  var KEY = 'fm-offer', WAIT = 20000, DAYS = 3;
  var form = dlg.querySelector('form');
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  var seen = get();
  if (seen === 'done' || (seen && Date.now() - Number(seen) < DAYS * 864e5)) return;

  var timer, shown = false;
  function show() {
    if (shown) return;
    var claim = document.getElementById('claim');
    if (claim && claim.open) return; // busy with the call form: try again later
    shown = true; clearTimeout(timer); window.removeEventListener('scroll', onScroll);
    dlg.showModal();
  }
  function onScroll() {
    var h = document.documentElement.scrollHeight - innerHeight;
    if (h > 0 && scrollY / h >= 0.5) show();
  }
  timer = setTimeout(function retry() { show(); if (!shown) timer = setTimeout(retry, 5000); }, WAIT);
  window.addEventListener('scroll', onScroll, { passive: true });

  // Someone who opens the call form is already in: never show the pop-up to them
  document.addEventListener('click', function (e) { if (e.target.closest('[data-claim]')) { set('done'); shown = true; clearTimeout(timer); window.removeEventListener('scroll', onScroll); } });

  function close() { dlg.close(); }
  dlg.querySelector('.claim__close').addEventListener('click', close);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
  dlg.addEventListener('close', function () { if (get() !== 'done') set(String(Date.now())); });
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var b = form.querySelector('[type=submit]');
    if (b.disabled) return;
    b.disabled = true; b.firstChild.textContent = 'Sending... ';
    fmLeadError(form, '');
    try {
      await fmSubmitLead(form);
      set('done');
      window.location.assign('/thanks');
    } catch (err) {
      fmLeadError(form, err.message);
      b.disabled = false;
      b.firstChild.textContent = 'Claim my offer ';
    }
  });
  window.addEventListener('pageshow', function () { var b = form.querySelector('[type=submit]'); b.disabled = false; b.firstChild.textContent = 'Claim my offer '; });
})();


/* Reviews carousel: swipe or scroll sideways, arrows, dots, and a gentle auto-advance
   that stops on hover, touch, focus, when off screen, and for reduced motion. */
(function () {
  var box = document.querySelector('[data-reviews]');
  if (!box) return;
  var track = box.querySelector('.reviews__track');
  var cards = track.children;
  var dotsBox = box.querySelector('.reviews__dots');
  var EVERY = 6000, timer = null, hover = false, seen = false, touched = false;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function step() { return cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth; }
  function pages() { return Math.max(1, cards.length - Math.round(track.clientWidth / step()) + 1); }
  function page() { return Math.min(pages() - 1, Math.round(track.scrollLeft / step())); }
  function go(i) { var n = pages(); i = (i + n) % n; track.scrollTo({ left: i * step(), behavior: still ? 'auto' : 'smooth' }); }

  function drawDots() {
    var n = pages();
    if (dotsBox.children.length !== n) {
      dotsBox.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var b = document.createElement('button');
        b.type = 'button'; b.setAttribute('aria-label', 'Show review ' + (i + 1));
        b.addEventListener('click', (function (k) { return function () { go(k); restart(); }; })(i));
        dotsBox.appendChild(b);
      }
    }
    var p = page();
    Array.prototype.forEach.call(dotsBox.children, function (b, i) { b.setAttribute('aria-current', i === p ? 'true' : 'false'); });
    box.querySelector('.reviews__nav').hidden = n < 2;
  }

  box.querySelectorAll('.reviews__btn').forEach(function (b) {
    b.addEventListener('click', function () { go(page() + Number(b.getAttribute('data-dir'))); restart(); });
  });

  var raf;
  track.addEventListener('scroll', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(drawDots); }, { passive: true });
  window.addEventListener('resize', drawDots);

  function stop() { clearInterval(timer); timer = null; }
  function restart() {
    stop();
    if (still || hover || touched || !seen || document.hidden) return;
    timer = setInterval(function () { go(page() + 1); }, EVERY);
  }
  box.addEventListener('mouseenter', function () { hover = true; stop(); });
  box.addEventListener('mouseleave', function () { hover = false; restart(); });
  box.addEventListener('focusin', function () { hover = true; stop(); });
  box.addEventListener('focusout', function () { hover = false; restart(); });
  track.addEventListener('touchstart', function () { touched = true; stop(); }, { passive: true }); // a swipe means they are reading
  document.addEventListener('visibilitychange', restart);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { seen = e[0].isIntersecting; restart(); }, { threshold: 0.4 }).observe(box);
  } else { seen = true; restart(); }

  drawDots();
})();
