/* ===================================================================
   Shared behaviour for the per-game store pages.

   Each page declares one object before loading this file:

     window.GAME = {
       key:   'forester',   // which game's reviews (the reviews server knows each)
       name:  'Forester',
       pixel: true,         // pixel art: don't smooth it when scaled
       reviews: [ ... ]     // see REVIEWS below
     };

   The media player, the lightbox and the reviews are each optional:
   a page with no strip gets no player, a page with no #reviews mount
   gets no reviews, and a page with no reviews gets an honest empty
   state rather than an invented one.
   =================================================================== */
(function () {
  'use strict';

  var GAME = window.GAME || {};

  var PIXEL = !!GAME.pixel;

  /* The hero's loop: a few silent seconds of the game behind the title, in place of the still, once it's really
     playing. Left out for anyone who asks for less motion or to save data, and paused when it's scrolled away. */
  (function heroLoop() {
    var hero = document.querySelector('.gp-hero[data-loop]');
    if (!hero) return;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var c = navigator.connection;
    if (still || (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')))) return;
    var v = document.createElement('video');
    v.className = 'gp-loop'; v.muted = true; v.loop = true; v.autoplay = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'auto';
    v.src = hero.getAttribute('data-loop');
    v.addEventListener('playing', function () { v.classList.add('is-on'); });
    hero.insertBefore(v, hero.firstChild);
    var p = v.play(); if (p && p.catch) p.catch(function () {});
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { var q = v.play(); if (q && q.catch) q.catch(function () {}); } else v.pause(); });
    }).observe(hero);
  })();

  /* The shop: Stripe's checkout, opened by the game's own server (which
     makes the licence key and hands it over once Stripe says it's paid).
     The Buy button goes to the server, which sends the buyer straight on to
     Stripe; Stripe sends them back here with ?paid=<the checkout's id>, and
     this page offers the way to their key. */
  (function shop() {
    var box = document.querySelector('.sp-buy');
    if (!box || !GAME.shop) return;
    var h = box.querySelector('h2'), note = box.querySelector('.sp-buy-note'), act = box.querySelector('.sp-buy-act');
    var paid = (location.search.match(/[?&]paid=(cs_(?:test|live)_[A-Za-z0-9]+)/) || [])[1];
    function button(text, href, ghost) {
      var a = document.createElement('a');
      a.className = ghost ? 'sp-btn-ghost' : 'sp-btn-play'; a.href = href; a.textContent = text;
      a.rel = 'nofollow'; /* (not for search engines to fetch: an installer counts as a download, and Buy opens a checkout) */
      act.appendChild(a);
    }
    /* The app to download (GAME.downloads: { mac, windows }) \u2014 free, as the demo. One big button for the visitor's own
       kind of computer, with its size; the other kind a small link under it (a Linux, phone or tablet visitor gets both
       as buttons, to send on to their computer) */
    function downloads(prefix) {
      var d = GAME.downloads || {}, sz = GAME.downloadSizes || {};
      var p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
      var odd = navigator.maxTouchPoints > 1 || /android|iphone|ipad|cros/i.test(navigator.userAgent) || /linux/i.test(p);
      var win = /win/i.test(p), mine = win ? 'windows' : 'mac', other = win ? 'mac' : 'windows';
      var label = function (os) { return prefix + (os === 'windows' ? 'Windows' : 'Mac') + (sz[os] ? ' (' + sz[os] + ')' : ''); };
      var made = [];
      if (odd) { ['windows', 'mac'].forEach(function (os) { if (d[os]) { button(label(os), d[os], true); made.push([act.lastChild, os]); } }); }
      else if (d[mine]) { button(label(mine), d[mine], false); made.push([act.lastChild, mine]); }
      /* (once a download starts, three plain steps for that computer appear right under the buttons: the first launch
          meets a security warning on both Mac and Windows, and that is where people give up) */
      if (d.mac || d.windows) {
        var w = document.createElement('p'); w.className = 'sp-buy-warn';
        w.innerHTML = '<b>Free, no account needed.</b> The first time you open it, a security warning pops up. That\u2019s normal for a small studio\u2019s game \u2014 click <b>' + (win ? 'More info \u2192 Run anyway' : 'Open Anyway') + '</b> and play.';
        act.parentNode.insertBefore(w, act.nextSibling);
      }
      /* (the other kind of computer's, a small link right under the buttons) */
      if (!odd && d[other]) {
        var o = document.createElement('p'); o.className = 'sp-buy-other';
        o.innerHTML = 'Need it for ' + (other === 'mac' ? 'a Mac' : 'Windows') + '? <a rel="nofollow" href="' + escapeHtml(d[other]) + '">Download for ' + (other === 'mac' ? 'Mac' : 'Windows') + '</a>' + (sz[other] ? ' (' + escapeHtml(sz[other]) + ')' : '');
        act.parentNode.insertBefore(o, act.nextSibling); made.push([o.querySelector('a'), other]);
      }
      made.forEach(function (m) { m[0].addEventListener('click', function () { showSteps(m[1] === 'windows' ? 'win' : 'mac', m[0].href); }); });
    }
    function showSteps(os, href) {
      var old = box.querySelector('.sp-steps'); if (old) old.remove();
      var name = escapeHtml(GAME.name || 'the game');
      var steps = os === 'win' ? [
        'Open <b>Forester-Reckoning-windows-setup.exe</b> from your Downloads. (If your browser asks whether to keep it, choose <b>Keep</b>.)',
        '<span class="sp-steps-key">A blue box will say <b>\u201cWindows protected your PC\u201d</b>. That\u2019s normal: just click <b>More info</b>, then <b>Run anyway</b>.</span> Windows shows it for every game whose maker hasn\u2019t paid for a signing certificate. We\u2019re a small studio and haven\u2019t; the game is safe.',
        'Click through the installer. ' + name + ' is now on your desktop and Start menu: open it and play.'
      ] : [
        'Open <b>Forester-Reckoning-mac.dmg</b> from your Downloads and drag the game into <b>Applications</b>.',
        'Open it from Applications. <span class="sp-steps-key">macOS will say it <b>can\u2019t check it</b>. That\u2019s normal: click <b>Done</b>, open <b>System Settings \u2192 Privacy &amp; Security</b>, scroll down and click <b>Open Anyway</b>.</span> Apple shows it for every game whose maker hasn\u2019t paid Apple for a signature. We\u2019re a small studio and haven\u2019t; the game is safe.',
        'Open the game once more and click <b>Open</b>. From then on it opens like any app.'
      ];
      var el = document.createElement('div'); el.className = 'sp-steps'; el.setAttribute('role', 'status');
      el.innerHTML = '<p class="sp-steps-head"><b>Your download has started.</b> Three steps to play' + (os === 'win' ? ' on Windows' : ' on a Mac') + ':</p>'
        + '<ol>' + steps.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol>'
        + '<p class="sp-steps-foot">Didn\u2019t start? <a href="' + escapeHtml(href) + '" rel="nofollow">Download again</a>' + (os === 'mac' ? ' \u00b7 needs a Mac with Apple silicon (M1 or newer)' : '')
        + ' \u00b7 Stuck? <a href="index.html?subject=Game%20Support#contact">Write to us</a> and we\u2019ll help.</p>';
      var row = box.querySelector('.sp-buy-row');
      row.parentNode.insertBefore(el, row.nextSibling);
      setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 150);
    }
    if (paid) {
      if (h) h.textContent = 'Thank you';
      if (note) note.textContent = 'Your payment went through. Your licence key is one click away \u2014 it\u2019s also in the description on your emailed receipt. Bought from inside the game? It has already unlocked by itself. Haven\u2019t got the game yet? Download it, then paste the key in on the title screen (Unlock the full game).';
      if (act) { act.innerHTML = ''; button('Show my licence key', GAME.shop + '/shop/key?s=' + paid); downloads('Download \u00b7 '); platformNote(act); }
      /* (the checkout's id taken out of the address once it's used: left there, it stays in the history and goes with the
         link if the page is shared — and with it, anyone could see the key) */
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
      box.scrollIntoView && setTimeout(function () { box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 300);
      return;
    }
    if (!GAME.shopOpen) return;
    /* a sale on: its banner over the buy box (and a strip at the top of the page pointing to it), the sale price on the button */
    var sale = GAME.sale && Date.now() < Date.parse(GAME.sale.until) ? GAME.sale : null;
    if (sale) {
      /* (days left, counted by the calendar to the day it ends here: it ends in the small hours, so that's the day before) */
      var endDay = new Date(Date.parse(sale.until) - 3 * 3600000), today = new Date();
      var left = Math.round((new Date(endDay.getFullYear(), endDay.getMonth(), endDay.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
      var b = document.createElement('div'); b.className = 'sp-sale';
      b.innerHTML = (sale.off ? '<span class="sp-sale-off">' + escapeHtml(sale.off) + '</span>' : '') + '<span class="sp-sale-name">' + escapeHtml(sale.name) + '</span><span class="sp-sale-price"><s>' + escapeHtml(GAME.price || '') + '</s> ' + escapeHtml(sale.price) + '</span><span class="sp-sale-ends">Ends ' + escapeHtml(sale.ends) + (left <= 0 ? ' &middot; last day' : left === 1 ? ' &middot; ends tomorrow' : left <= 14 ? ' &middot; ' + left + ' days left' : '') + '</span>';
      box.insertBefore(b, box.querySelector('.sp-buy-row'));
      var top = document.createElement('a'); top.className = 'sp-sale-strip'; top.href = '#buy';
      top.innerHTML = '<b>' + escapeHtml(sale.name) + (sale.off ? ': ' + escapeHtml(sale.off) : '') + '</b> &mdash; ' + escapeHtml(GAME.name || 'the game') + ' for ' + escapeHtml(sale.price) + ' <s>' + escapeHtml(GAME.price || '') + '</s> until ' + escapeHtml(sale.ends);
      var main = document.querySelector('main') || document.body; main.insertBefore(top, main.firstChild);
    }
    if (h) h.textContent = 'Play ' + (GAME.name || 'the game');
    /* the details, in pieces you can take in at a glance: what's free, what you get, how the key works, and (folded away) how to install */
    if (note) {
      var info = document.createElement('div'); info.className = 'sp-buy-info';
      info.innerHTML = (GAME.demo ? '<p class="sp-buy-lead"><b>Try it free.</b> The demo is ' + escapeHtml(GAME.demo) + '.</p>' : '')
        + '<ul class="sp-buy-list">'
        + '<li><b>One payment, yours for good:</b> the whole story, battles, duels and the campaign, the Worlds &amp; colonies, and every update to come.</li>'
        + '<li><b>Your licence key appears as soon as you\u2019ve paid.</b> Paste it into the game once, or buy from inside the game and it unlocks by itself.</li>'
        + '<li><b>Up to three computers</b> on one key.</li>'
        + '</ul>'
        + (GAME.downloadNote ? '<details class="sp-buy-help"><summary>Installing &amp; first launch</summary><p>' + escapeHtml(GAME.downloadNote).replace(/^(Mac:)/, '<b>$1</b>').replace(/ (Windows:)/, '</p><p><b>$1</b>') + '</p><p>Still stuck, or lost your key? <a href="index.html?subject=Game%20Support#contact">Write to us</a>.</p></details>' : '');
      note.parentNode.replaceChild(info, note);
    }
    /* the hero's main button downloads the free demo for this computer in one click, and shows the same three steps */
    (function heroDemo() {
      var main = document.querySelector('.gp-cta-main'), d = GAME.downloads || {};
      if (!main || !d.mac || !d.windows) return;
      var p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
      if (navigator.maxTouchPoints > 1 || /android|iphone|ipad|cros/i.test(navigator.userAgent) || /linux/i.test(p)) return;   /* (phones, tablets and Linux keep the button to the buy box) */
      var os = /win/i.test(p) ? 'win' : 'mac';
      main.href = os === 'win' ? d.windows : d.mac; main.rel = 'nofollow';
      main.textContent = 'Free demo for ' + (os === 'win' ? 'Windows' : 'Mac');
      main.addEventListener('click', function () { showSteps(os, main.href); });
    })();
    if (act) { act.innerHTML = ''; downloads('Download the free demo \u00b7 '); button('Buy' + (sale ? ' \u2014 ' + sale.price : GAME.price ? ' \u2014 ' + GAME.price : ''), GAME.shop + '/shop/buy'); phoneNote(act, true); platformNote(act); }
  })();


  /* ---------- On a phone or tablet: these games are for a computer --------
     Say so under the buy or play buttons, and offer to send the page on to
     yourself. (The desktop game can't be installed on a phone at all; the
     browser games open there but are made for a keyboard and mouse.) */
  function phoneNote(act, desktopApp) {
    if (!act || !window.matchMedia || !matchMedia('(pointer: coarse) and (hover: none)').matches) return;
    var p = document.createElement('p'); p.className = 'sp-buy-phone';
    p.innerHTML = desktopApp
      ? '<b>On a phone?</b> ' + escapeHtml(GAME.name || 'The game') + ' is played on a Mac or Windows computer. Open this page there to download it.'
      : '<b>On a phone?</b> ' + escapeHtml(GAME.name || 'The game') + ' opens here, but it\u2019s made for a keyboard and mouse and plays best on a computer.';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'sp-buy-send';
    b.textContent = navigator.share ? 'Send this page to myself' : 'Copy the link';
    b.onclick = function () {
      var url = location.origin + location.pathname;
      if (navigator.share) navigator.share({ title: document.title, url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { b.textContent = 'Link copied'; }, function () {});
    };
    p.appendChild(b);
    act.parentNode.insertBefore(p, act.nextSibling);
  }
  /* ---------- A computer the game won't run on: an Intel Mac, or Linux ----------
     The Mac download is for Apple silicon. Chrome and Firefox name the graphics
     chip, and on a Mac an Intel, AMD or NVIDIA one means an Intel Mac. (Safari
     doesn't say, so nothing shows there.) Read here only; nothing is sent. */
  function platformNote(act) {
    if (!act || !GAME.downloads || !GAME.downloads.mac) return;
    var p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    var say = function (html) { var n = document.createElement('p'); n.className = 'sp-buy-phone'; n.innerHTML = html; act.parentNode.insertBefore(n, act.nextSibling); };
    /* (and a Linux computer: there is no build for it) */
    if (/linux/i.test(p) && !/android|cros/i.test(navigator.userAgent) && !(navigator.maxTouchPoints > 0)) {
      say('<b>On Linux?</b> ' + escapeHtml(GAME.name || 'The game') + ' is made for Mac and Windows; there isn\u2019t a Linux version.');
      return;
    }
    if (!/mac/i.test(p) || navigator.maxTouchPoints > 1) return; /* (an iPad calls itself a Mac too) */
    var gpu = '';
    try {
      var gl = document.createElement('canvas').getContext('webgl');
      var ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      var lose = gl && gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    } catch (e) {}
    if (!/\b(intel|amd|radeon|nvidia|geforce)\b/i.test(gpu)) return;
    say('<b>This looks like an Intel Mac.</b> ' + escapeHtml(GAME.name || 'The game') + ' runs on Macs with Apple silicon (M1 or newer), so it won\u2019t start on this one. It does run on Windows.');
  }
  /* (the browser games: their play box is in the page as it stands) */
  if (!GAME.shop && !GAME.downloads) phoneNote(document.querySelector('.sp-buy .sp-buy-act'), false);

  /* ---------- What's new: the game's own update log, read when it scrolls near ---------- */
  (function () {
    var box = document.getElementById('spNews');
    if (!box || !box.dataset.src) return;
    var load = function () {
      /* (the log read as text and loaded as a module here: it's read from the game's repository, which serves it as plain text) */
      fetch(box.dataset.src, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (t) { return new Promise(function (ok, no) {
        /* (the game's update log is code, kept in the game's repository; it runs here in a worker of its own, which can't
           see this page, its links or anyone's sign-in, and only its list of updates comes back) */
        var mod = URL.createObjectURL(new Blob([t], { type: 'text/javascript' }));
        var w = new Worker(URL.createObjectURL(new Blob(['import(' + JSON.stringify(mod) + ').then(function (m) { postMessage({ CHANGELOG: JSON.parse(JSON.stringify(m.CHANGELOG || [])) }); }, function (e) { postMessage({ error: String(e) }); });'], { type: 'text/javascript' })));
        var done = function () { clearTimeout(tm); w.terminate(); URL.revokeObjectURL(mod); };
        var tm = setTimeout(function () { done(); no(new Error('timed out')); }, 10000);
        w.onmessage = function (e) { done(); if (e.data && e.data.error) no(new Error(e.data.error)); else ok(e.data); };
        w.onerror = function () { done(); no(new Error('the update log could not be read')); };
      }); }).then(function (m) {
        var list = (m.CHANGELOG || []).filter(function (u) { return !/server|secure address|website|https/i.test(u.title || ''); }).slice(0, 5); /* (players' news: not the server's housekeeping) */
        if (!list.length) throw new Error('empty');
        /* (the one shown open: the newest about the game itself, rather than housekeeping like counting players) */
        var open = Math.max(0, list.findIndex(function (u) { return !/count|privacy|anonymous/i.test(u.title || ''); }));
        box.innerHTML = list.map(function (u, i) {
          return '<details class="sp-news-item"' + (i === open ? ' open' : '') + '><summary><span class="sp-news-v">' + escapeHtml(u.v) + '</span><b>' + escapeHtml(u.title || '') + '</b><span class="sp-news-d">' + escapeHtml(u.date || '') + '</span></summary>'
            + '<ul>' + (u.items || []).map(function (t) { return '<li>' + escapeHtml(t) + '</li>'; }).join('') + '</ul></details>';
        }).join('') + '<p class="sp-news-more">Updates arrive by themselves when you start the game. <a href="updates.html">See every update &rsaquo;</a></p>';
      }).catch(function () { box.innerHTML = '<p class="sp-news-wait">The update log couldn\u2019t be loaded just now.</p>'; });
    };
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '600px' });
      io.observe(box);
    } else load();
  })();

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Navigation ------------------------------------------ */
  var toggle = document.querySelector('.nav-toggle');
  var navLinks = document.querySelector('.nav-links');
  if (toggle && navLinks) {
    var setNav = function (open) {
      navLinks.classList.toggle('active', open);
      toggle.classList.toggle('active', open);
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    setNav(false);
    toggle.addEventListener('click', function () { setNav(!navLinks.classList.contains('active')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && navLinks.classList.contains('active')) { setNav(false); toggle.focus(); } });
    navLinks.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setNav(false);
      });
    });
  }

  var navbar = document.querySelector('.navbar');
  if (navbar) {
    var onScroll = function () {
      navbar.classList.toggle('scrolled', window.scrollY > 50);
    };
    window.addEventListener('scroll', onScroll);
    onScroll();
  }

  /* Smooth scroll for same-page anchors only. A link to index.html#games
     must be left alone, or it never leaves this page. */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var target = document.querySelector(a.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ---------- Media player -----------------------------------------
     One stage, one filmstrip. The strip is authored in HTML so that
     with no JavaScript you still get the trailer and every screenshot;
     this only makes the thumbnails switch the stage.
     ---------------------------------------------------------------- */
  var stage = document.getElementById('spStage');
  var strip = document.getElementById('spStrip');
  var thumbs = strip ? Array.prototype.slice.call(strip.querySelectorAll('.sp-thumb')) : [];

  /* The lightbox walks the images only — you cannot open a video "full size". */
  var images = thumbs.filter(function (t) { return t.dataset.type === 'image'; });

  function showMedia(i) {
    var thumb = thumbs[i];
    if (!thumb || !stage) return;

    thumbs.forEach(function (t) { t.classList.remove('is-active'); t.setAttribute('aria-pressed', 'false'); });
    thumb.classList.add('is-active'); thumb.setAttribute('aria-pressed', 'true');

    stage.classList.toggle('pixel', PIXEL && thumb.dataset.type === 'image' && thumb.classList.contains('pixel'));

    if (thumb.dataset.type === 'video') {
      stage.classList.remove('is-image');
      stage.innerHTML =
        '<video controls preload="none" playsinline poster="' + escapeHtml(thumb.dataset.poster || '') + '">' +
          /* (a lighter 720p copy for phones, where one is given) */
          (thumb.dataset.srcSm ? '<source src="' + escapeHtml(thumb.dataset.srcSm) + '" type="video/mp4" media="(max-width: 900px)">' : '') +
          '<source src="' + escapeHtml(thumb.dataset.src) + '" type="video/mp4">' +
          '<p>Your browser will not play this video. ' +
          '<a href="' + escapeHtml(thumb.dataset.src) + '">Download it instead.</a></p>' +
        '</video>';
    } else {
      var img = thumb.querySelector('img');
      stage.classList.add('is-image');
      stage.innerHTML =
        /* (a 1280-wide copy, where one is given, for phones and small windows) */
        '<img src="' + escapeHtml(thumb.dataset.src) + '"' +
          (thumb.dataset.srcSm ? ' srcset="' + escapeHtml(thumb.dataset.srcSm) + ' 1280w, ' + escapeHtml(thumb.dataset.src) + ' 1920w" sizes="(min-width: 901px) 840px, 100vw"' : '') +
          ' alt="' + escapeHtml(img ? img.alt : '') + '">' +
        (thumb.dataset.caption ? '<div class="sp-stage-caption">' + thumb.dataset.caption + '</div>' : '');
      stage.onclick = function () { openLightbox(images.indexOf(thumb)); };
      /* (and from the keyboard: the picture is a button that opens it full size) */
      stage.tabIndex = 0; stage.setAttribute('role', 'button'); stage.setAttribute('aria-label', 'View full size: ' + (img ? img.alt : 'screenshot'));
      stage.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(images.indexOf(thumb)); } };
    }
    if (thumb.dataset.type === 'video') { stage.onclick = null; stage.onkeydown = null; stage.removeAttribute('tabindex'); stage.removeAttribute('role'); stage.removeAttribute('aria-label'); }
  }

  thumbs.forEach(function (thumb, i) {
    thumb.setAttribute('aria-pressed', thumb.classList.contains('is-active') ? 'true' : 'false');
    thumb.addEventListener('click', function () { showMedia(i); });
  });

  /* The stage as authored is already the first item; wire its click. */
  if (stage && thumbs.length && thumbs[0].dataset.type === 'image') {
    stage.onclick = function () { openLightbox(0); };
    var im0 = thumbs[0].querySelector('img');
    stage.tabIndex = 0; stage.setAttribute('role', 'button'); stage.setAttribute('aria-label', 'View full size: ' + (im0 ? im0.alt : 'screenshot'));
    stage.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(0); } };
  }

  /* Strip arrows. They scroll the filmstrip and grey out at the ends. */
  if (strip) {
    var arrows = Array.prototype.slice.call(document.querySelectorAll('.sp-strip-arrow'));
    arrows.forEach(function (btn) {
      btn.addEventListener('click', function () {
        strip.scrollLeft += Number(btn.dataset.dir) * strip.clientWidth * 0.8;
      });
    });
    var syncArrows = function () {
      var max = strip.scrollWidth - strip.clientWidth - 1;
      arrows.forEach(function (btn) {
        var back = Number(btn.dataset.dir) < 0;
        btn.disabled = back ? strip.scrollLeft <= 0 : strip.scrollLeft >= max;
      });
    };
    strip.addEventListener('scroll', syncArrows);
    window.addEventListener('resize', syncArrows);
    syncArrows();
  }

  /* ---------- Lightbox ---------------------------------------------- */
  var box = null, lbImg = null, lbCap = null, lbIndex = 0, lastFocus = null;

  function buildLightbox() {
    box = document.createElement('div');
    box.className = 'sp-lightbox' + (PIXEL ? ' pixel' : '');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Screenshot viewer');
    box.innerHTML =
      '<button class="sp-lb-btn sp-lb-close" aria-label="Close">&times;</button>' +
      '<button class="sp-lb-btn sp-lb-prev" aria-label="Previous screenshot">&#8249;</button>' +
      '<button class="sp-lb-btn sp-lb-next" aria-label="Next screenshot">&#8250;</button>' +
      '<figure><img alt=""><figcaption></figcaption></figure>';
    document.body.appendChild(box);

    lbImg = box.querySelector('img');
    lbCap = box.querySelector('figcaption');

    box.querySelector('.sp-lb-close').addEventListener('click', closeLightbox);
    box.querySelector('.sp-lb-prev').addEventListener('click', function () { showLightbox(lbIndex - 1); });
    box.querySelector('.sp-lb-next').addEventListener('click', function () { showLightbox(lbIndex + 1); });
    box.addEventListener('click', function (e) { if (e.target === box) closeLightbox(); });
    /* on a touch screen: swipe sideways for the next or the last, down to close */
    var sx = null, sy = 0;
    box.addEventListener('touchstart', function (e) { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) showLightbox(lbIndex + (dx < 0 ? 1 : -1));
      else if (dy > 90 && dy > Math.abs(dx) * 1.5) closeLightbox();
    }, { passive: true });
  }

  function showLightbox(i) {
    if (!images.length) return;
    lbIndex = (i + images.length) % images.length;
    var thumb = images[lbIndex];
    var img = thumb.querySelector('img');
    lbImg.src = thumb.dataset.src;
    lbImg.alt = img ? img.alt : '';
    lbCap.innerHTML = (thumb.dataset.caption || '') +
      '<span class="sp-lb-count">' + (lbIndex + 1) + ' / ' + images.length + '</span>';
  }

  function openLightbox(i) {
    if (!images.length) return;
    if (!box) buildLightbox();
    lastFocus = document.activeElement;
    showLightbox(i < 0 ? 0 : i);
    box.classList.add('open');
    document.body.style.overflow = 'hidden';
    box.querySelector('.sp-lb-close').focus();
  }

  function closeLightbox() {
    box.classList.remove('open');
    document.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }

  document.addEventListener('keydown', function (e) {
    if (!box || !box.classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') showLightbox(lbIndex - 1);
    if (e.key === 'ArrowRight') showLightbox(lbIndex + 1);
    /* (Tab goes round its three buttons, never out to the page behind) */
    if (e.key === 'Tab') {
      var bs = box.querySelectorAll('.sp-lb-btn'), first = bs[0], last = bs[bs.length - 1];
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Reviews ----------------------------------------------
     Reviews are real or they are nothing. Players write them with an
     account of their own on our server (two per game each, which they can
     edit or take down); the few sent in before accounts existed stay in
     the page's own GAME.reviews. The verdict is worked out from those real
     ones only.
     ---------------------------------------------------------------- */
  var REVIEWS_API = window.REVIEWS_API ||
    /* (testing on this machine: ?reviewsApi=http://127.0.0.1:47999 points it at a local server) */
    (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && (location.search.match(/[?&]reviewsApi=([^&]+)/) || [])[1] && decodeURIComponent(location.search.match(/[?&]reviewsApi=([^&]+)/)[1])) ||
    'https://45-76-245-44.sslip.io';
  var TOKEN_KEY = 'dd.reviews.token';
  var THUMB_SVG =
    '<svg class="sp-thumbicon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
    '<path d="M2 21h3V9H2v12zM22 10c0-1.1-.9-2-2-2h-5.3l.8-3.8v-.3c0-.4-.2-.8-.4-1.1L14.2 2 7.6 8.6c-.4.4-.6.9-.6 1.4v9c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7c.1-.2.2-.5.2-.8v-2z"/>' +
    '</svg>';

  /* The emphatic words only mean something once there are enough reviews
     to carry them. Below that it stays plain: one five-star review is a
     good review, not an overwhelming verdict. */
  function verdict(pct, count) {
    if (count < 5) {
      if (pct >= 70) return { word: 'Positive', tone: '' };
      if (pct >= 40) return { word: 'Mixed', tone: 'mixed' };
      return { word: 'Negative', tone: 'negative' };
    }
    if (pct >= 95) return { word: 'Overwhelmingly Positive', tone: '' };
    if (pct >= 80) return { word: 'Very Positive', tone: '' };
    if (pct >= 70) return { word: 'Mostly Positive', tone: '' };
    if (pct >= 40) return { word: 'Mixed', tone: 'mixed' };
    if (pct >= 20) return { word: 'Mostly Negative', tone: 'negative' };
    return { word: 'Negative', tone: 'negative' };
  }

  var mount = document.getElementById('reviews');
  if (mount) {
    var name = GAME.name || 'this game';
    var side = document.getElementById('spReviewSummary');
    var kept = (Array.isArray(GAME.reviews) ? GAME.reviews : []).map(function (r) {
      return { rating: r.rating, title: r.title, body: r.body, user: r.author, source: r.source,
               at: r.date ? new Date(r.date + 'T00:00:00').getTime() : 0, mine: false };
    });
    var state = { user: null, live: [], left: null, reached: null, /* (null: still asking) */ panel: null, editing: null, msg: '', bad: false };

    function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
    function setToken(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {} }
    function api(path, body) {
      var h = { 'Accept': 'application/json' }, t = token();
      if (t) h['Authorization'] = 'Bearer ' + t;
      if (body) h['Content-Type'] = 'application/json';
      return fetch(REVIEWS_API + '/reviews/' + path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { if (!res.ok) throw new Error(d.error || 'Something went wrong (' + res.status + ').'); return d; }); });
    }
    function load() {
      return Promise.all([api('me'), api('list?game=' + encodeURIComponent(GAME.key || ''))]).then(function (r) {
        state.user = r[0].user; state.admin = !!r[0].admin; if (state.admin && window.ddAdminOn) window.ddAdminOn(); if (!state.user && token()) setToken('');
        state.live = r[1].reviews || []; state.left = r[1].left; state.reached = true;
      }).catch(function () {
        /* (one more try a few seconds on, before saying so for good: a dropped connection or a server restarting) */
        if (!state.retried && state.reached === null) { state.retried = true; setTimeout(function () { load(); }, 4000); return; }
        state.reached = false;
      }).then(render);
    }

    function when(t) { return t ? new Date(t).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' }) : ''; } /* (28 October 2026, as the rest of the site writes dates) */
    function reviewHtml(r) {
      /* (a rating is a whole number of stars from 0 to 5, whatever came back: a 7 used to break the whole list) */
      var stars5 = Math.max(0, Math.min(5, Math.round(Number(r.rating) || 0)));
      var up = stars5 >= 3;
      return '<article class="sp-review">' +
        '<div class="sp-review-who">' +
          '<div class="sp-review-name">' + escapeHtml(r.user || 'Anonymous') + '</div>' +
          (r.source ? '<div class="sp-review-source">' + escapeHtml(r.source) + '</div>' : '') +
          (r.mine ? '<div class="sp-review-source">Your review</div>' : '') +
        '</div>' +
        '<div class="sp-review-main">' +
          '<div class="sp-verdict' + (up ? '' : ' down') + '">' + THUMB_SVG +
            '<span>' + (up ? 'Recommended' : 'Not Recommended') + '</span>' +
            '<span class="sp-review-stars" aria-label="' + stars5 + ' out of 5">' + new Array(stars5 + 1).join('&#9733;') + '<span class="sp-review-stars-off">' + new Array(6 - stars5).join('&#9733;') + '</span></span>' +
          '</div>' +
          (r.at ? '<div class="sp-review-date">Posted ' + when(r.at) + (r.edited ? ' &middot; edited ' + when(r.edited) : '') + '</div>' : '') +
          (r.title ? '<div class="sp-review-title">' + escapeHtml(r.title) + '</div>' : '') +
          '<p class="sp-review-body">' + escapeHtml(r.body || '') + '</p>' +
          (r.mine ? '<div class="sp-review-actions">' +
            '<button type="button" class="sp-btn-ghost sp-btn-small" data-edit="' + escapeHtml(r.id) + '">Edit</button>' +
            '<button type="button" class="sp-btn-ghost sp-btn-small" data-del="' + escapeHtml(r.id) + '">Delete</button></div>'
          /* (a moderator's account can take down anyone's) */
          : state.admin && r.id && !r.source ? '<div class="sp-review-actions"><button type="button" class="sp-btn-ghost sp-btn-small" data-del="' + escapeHtml(r.id) + '" data-mod="1">Delete (admin)</button></div>' : '') +
        '</div>' +
      '</article>';
    }

    function accountHtml() {
      var m = state.msg ? '<span class="sp-form-msg' + (state.bad ? ' bad' : '') + '" role="status">' + escapeHtml(state.msg) + '</span>' : '';
      if (state.reached === null) return '<div class="sp-write"><p class="sp-reviews-note">Looking for reviews&hellip;</p></div>';
      if (!state.reached) return '<div class="sp-write"><p class="sp-reviews-note">Reviews can\'t be reached right now, so writing one will have to wait. Try again in a little while.</p></div>';
      if (!state.user) {
        if (state.panel !== 'login' && state.panel !== 'signup')
          return '<div class="sp-write"><div class="sp-acct"><button type="button" class="sp-btn-ghost" data-act="login">Sign in to write a review</button>' +
            '<button type="button" class="sp-btn-ghost" data-act="signup">Create an account</button>' + m + '</div></div>';
        var su = state.panel === 'signup';
        return '<div class="sp-write"><form class="sp-form" id="spAuth" novalidate>' +
          '<h3 class="sp-form-head">' + (su ? 'Create an account' : 'Sign in') + '</h3>' +
          '<label class="sp-field"><span>Username</span><input type="text" name="user" maxlength="24" autocomplete="username" required></label>' +
          '<label class="sp-field"><span>Password' + (su ? ' <em>at least 8 characters</em>' : '') + '</span>' +
            '<input type="password" name="password" maxlength="200" autocomplete="' + (su ? 'new-password' : 'current-password') + '" required></label>' +
          (su ? '<div class="sp-hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' : '') +
          '<div class="sp-form-actions"><button type="submit" class="sp-btn-play">' + (su ? 'Create account' : 'Sign in') + '</button>' +
            '<button type="button" class="sp-btn-ghost" data-act="' + (su ? 'login' : 'signup') + '">' + (su ? 'I have an account' : 'Create an account instead') + '</button>' +
            '<button type="button" class="sp-btn-ghost" data-act="close">Cancel</button>' + m + '</div>' +
          (su ? '<p class="sp-reviews-note">Your username is shown on your reviews. No email needed.</p>' : '') +
        '</form></div>';
      }
      var head = '<div class="sp-acct"><span class="sp-acct-who">Signed in as <b>' + escapeHtml(state.user) + '</b></span>' +
        '<button type="button" class="sp-btn-ghost sp-btn-small" data-act="logout">Sign out</button></div>';
      if (state.panel !== 'write') {
        var left = state.left == null ? 2 : state.left;
        return '<div class="sp-write">' + head +
          (left > 0 ? '<button type="button" class="sp-btn-ghost" data-act="write">Write a Review</button>' +
            '<span class="sp-reviews-note"> ' + left + ' of 2 reviews of ' + escapeHtml(name) + ' left to write</span>'
            : '<p class="sp-reviews-note">You have written your two reviews of ' + escapeHtml(name) + '. Edit or delete one to write another.</p>') +
          m + '</div>';
      }
      var e = state.editing || {}, stars = '';
      for (var i = 5; i >= 1; i--) {
        stars += '<input type="radio" id="spStar' + i + '" name="rating" value="' + i + '"' + (Number(e.rating) === i ? ' checked' : '') + '>' +
          '<label for="spStar' + i + '"><span aria-hidden="true">&#9733;</span><span class="sp-sr">' + i + ' out of 5</span></label>';
      }
      return '<div class="sp-write">' + head + '<form class="sp-form" id="spForm" novalidate>' +
        '<h3 class="sp-form-head">' + (e.id ? 'Edit your review' : 'Write a review') + '</h3>' +
        '<fieldset class="sp-field"><legend>Your rating</legend><div class="sp-stars">' + stars + '</div>' +
          '<p class="sp-star-hint" id="spStarHint">Three or more shows as Recommended.</p></fieldset>' +
        '<label class="sp-field"><span>Headline</span><input type="text" name="title" maxlength="80" value="' + escapeHtml(e.title || '') + '" placeholder="One line on what it was like"></label>' +
        '<label class="sp-field"><span>Your review</span><textarea name="body" rows="5" maxlength="2000" placeholder="What happened, what you liked, what you did not">' + escapeHtml(e.body || '') + '</textarea></label>' +
        '<div class="sp-form-actions"><button type="submit" class="sp-btn-play">' + (e.id ? 'Save changes' : 'Post review') + '</button>' +
          '<button type="button" class="sp-btn-ghost" data-act="close">Cancel</button>' + m + '</div>' +
        '<p class="sp-reviews-note">It goes up on this page straight away, under your username.</p>' +
      '</form></div>';
    }

    function render() {
      var all = state.live.concat(kept);
      var html;
      if (!all.length) {
        html = '<div class="sp-reviews-empty"><p>No user reviews yet. ' + escapeHtml(name) +
          (GAME.shopOpen ? ' has a free demo &mdash; ' : ' is in beta and free to play &mdash; ') +
          'if you get a few hours out of it, tell everyone what you thought.</p></div>';
        if (side) side.innerHTML = 'None yet &middot; <a href="#reviews-section">write the first</a>';
      } else {
        var positive = all.filter(function (r) { return (Number(r.rating) || 0) >= 3; }).length;
        var pct = Math.round((positive / all.length) * 100), v = verdict(pct, all.length);
        html = '<div class="sp-reviews-summary"><span class="sp-reviews-label">Overall Reviews:</span>' +
          '<span class="sp-reviews-verdict ' + v.tone + '">' + v.word + '</span>' +
          '<span class="sp-reviews-count">' + pct + '% of the ' + all.length + (all.length === 1 ? ' review is' : ' reviews are') + ' positive</span></div>' +
          all.map(reviewHtml).join('');
        if (side) { side.innerHTML = '<a href="#reviews-section" class="sp-rv-jump">' + escapeHtml(v.word) + ' (' + all.length + ')</a>'; side.className = 'sp-tone-' + (v.tone || 'positive'); }
      }
      mount.innerHTML = html + '<div class="sp-reviews-foot"><p class="sp-reviews-note">Reviews are written by players, signed in with their own accounts. We do not write our own.</p></div>' + accountHtml();
      var f = document.getElementById('spAuth') || document.getElementById('spForm'), first = f && f.querySelector('input:not([type=hidden]):not([tabindex="-1"])');
      if (first && state.focus) { first.focus(); state.focus = false; }
    }
    function say(text, bad) { state.msg = text; state.bad = !!bad; render(); }

    mount.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'login' || act === 'signup' || act === 'write') { state.panel = act; state.editing = null; state.msg = ''; state.focus = true; render(); }
      else if (act === 'close') { state.panel = null; state.editing = null; state.msg = ''; render(); }
      else if (act === 'logout') { api('logout', {}).catch(function () {}).then(function () { setToken(''); state.user = null; state.admin = false; state.panel = null; state.msg = ''; load(); }); }
      else if (b.hasAttribute('data-edit')) {
        var id = b.getAttribute('data-edit'), r = state.live.filter(function (x) { return x.id === id; })[0];
        if (r) { state.panel = 'write'; state.editing = r; state.msg = ''; state.focus = true; render(); mount.querySelector('#spForm').scrollIntoView({ block: 'center' }); }
      } else if (b.hasAttribute('data-del')) {
        if (!window.confirm('Delete this review? It can\'t be brought back.')) return;
        var mod = b.hasAttribute('data-mod');
        api('delete', { id: b.getAttribute('data-del') }).then(function () { state.msg = mod ? 'The review is deleted.' : 'Your review is deleted.'; state.bad = false; return load(); })
          .catch(function (err) { say(err.message, true); });
      }
    });
    mount.addEventListener('change', function (e) {
      var hint = document.getElementById('spStarHint');
      if (e.target.name === 'rating' && hint) { var n = Number(e.target.value); hint.textContent = n + ' out of 5 — shows as ' + (n >= 3 ? 'Recommended.' : 'Not Recommended.'); }
    });
    mount.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, fd = new FormData(f), btn = f.querySelector('button[type="submit"]');
      if (btn) btn.disabled = true;
      var done = function () { if (btn) btn.disabled = false; };
      if (f.id === 'spAuth') {
        var su = state.panel === 'signup';
        api(su ? 'signup' : 'login', { user: (fd.get('user') || '').trim(), password: fd.get('password') || '', website: fd.get('website') || '' })
          .then(function (d) { if (!d.token) throw new Error('Something went wrong.'); setToken(d.token); state.panel = null; state.msg = ''; state.bad = false; /* (the line above the button already says who's signed in) */ return load(); })
          .catch(function (err) { done(); say(err.message, true); });
        return;
      }
      var body = { game: GAME.key, rating: Number(fd.get('rating')) || 0, title: (fd.get('title') || '').trim(), body: (fd.get('body') || '').trim() };
      if (!body.rating) { done(); return say('Pick a rating first.', true); }
      var ed = state.editing;
      if (ed) body.id = ed.id;
      api(ed ? 'edit' : 'post', body)
        .then(function () { state.panel = null; state.editing = null; state.msg = ed ? 'Your review is updated.' : 'Your review is up.'; state.bad = false; return load(); })
        .catch(function (err) { done(); say(err.message, true); });
    });

    render();
    load();
  }
})();
