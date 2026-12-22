/* Faceless Media cookie consent.
   Choice is kept in localStorage under "fm-consent": "all" or "essential".
   For Noman: load ad pixels (Meta, TikTok) ONLY inside fmOnMarketingConsent, e.g.
     fmOnMarketingConsent(function () { ...Meta Pixel base code... });
   It runs right away if the visitor already chose "Accept all", or later when they do. */
(function () {
  var KEY = 'fm-consent';
  var queue = [];
  var banner;

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function runQueue() {
    while (queue.length) { try { queue.shift()(); } catch (e) {} }
  }

  window.fmOnMarketingConsent = function (fn) {
    if (read() === 'all') { try { fn(); } catch (e) {} } else { queue.push(fn); }
  };

  function choose(v) {
    var before = read();
    write(v);
    document.documentElement.setAttribute('data-consent', v);
    hide();
    if (v === 'all') runQueue();
    // Ad scripts can't be unloaded once running, so reload to switch them off.
    else if (before === 'all') location.reload();
  }

  function build() {
    banner = document.createElement('div');
    banner.className = 'cookie';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Cookie choices');
    banner.innerHTML =
      '<p class="cookie__title">Cookies</p>' +
      '<p>We use a few cookies so this site works. With your OK, we also use ad cookies from Meta and TikTok to see which of our ads work. <a href="cookies.html">Cookie Policy</a></p>' +
      '<div class="cookie__btns">' +
        '<button type="button" class="cookie__btn cookie__btn--yes" data-choice="all">Accept all</button>' +
        '<button type="button" class="cookie__btn" data-choice="essential">Essential only</button>' +
      '</div>';
    banner.addEventListener('click', function (e) {
      var b = e.target.closest('[data-choice]');
      if (b) choose(b.getAttribute('data-choice'));
    });
    document.body.appendChild(banner);
  }

  function show() {
    if (!banner) build();
    banner.hidden = false;
    var first = banner.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }
  function hide() { if (banner) banner.hidden = true; }

  function init() {
    var saved = read();
    if (saved) document.documentElement.setAttribute('data-consent', saved);
    else { build(); banner.hidden = false; }

    document.addEventListener('click', function (e) {
      var link = e.target.closest('[data-cookie-settings]');
      if (link) { e.preventDefault(); show(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && banner && !banner.hidden && read()) hide();
    });

    var y = new Date().getFullYear();
    document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = y; });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
