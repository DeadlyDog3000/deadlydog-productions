/* Peacekeeper's alpha: "Alpha tester? Code here." opens a box for the access code the studio gave you (made on the
   admin page); the game server checks it and, if it's good, the download is the game server's, against that code, or
   the game in the browser.
   Nothing is kept in the browser. (?alphaApi=http://127.0.0.1:<port> to test against a local server, on localhost) */
(function () {
  var q = new URLSearchParams(location.search), local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = (local && q.get('alphaApi')) || 'https://45-76-245-44.sslip.io';
  var box = document.getElementById('alpha'), form = document.getElementById('pkAlphaForm'), input = document.getElementById('pkCode'), msg = document.getElementById('pkAlphaMsg');
  if (!box || !form) return;
  function open() { box.classList.add('open'); setTimeout(function () { input.focus(); }, 50); }
  document.getElementById('pkAlphaOpen').addEventListener('click', open);
  // (the hero's button scrolls here and opens the box too)
  document.querySelectorAll('a[href="#alpha"]').forEach(function (a) { a.addEventListener('click', open); });
  if (location.hash === '#alpha') open();
  function say(t, bad) { msg.textContent = t; msg.classList.toggle('bad', !!bad); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var code = input.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 10) { say('An access code is ten letters and numbers, like ABCDE-FGH23.', true); return; }
    say('Checking…');
    fetch(API + '/alpha/check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) { say(res.j.error || 'That code isn\'t right.', true); return; }
        var j = res.j;
        if (!j.ready) { say('Your code is good, but the build isn\'t up yet. Try again soon.'); return; }
        msg.classList.remove('bad'); msg.textContent = 'Welcome to the alpha. Pick your system:';
        // (a button for each system with a build up, this computer's own first; the server says which are there)
        var builds = j.builds || { mac: j.size }, names = { mac: 'Mac (Apple silicon)', 'mac-x64': 'Mac (Intel)', 'win-x64': 'Windows', 'linux-x64': 'Linux' };
        var ua = navigator.userAgent, mine = /Windows/.test(ua) ? ['win-x64'] : /Mac/.test(ua) ? ['mac', 'mac-x64'] : /Linux|X11/.test(ua) && !/Android/.test(ua) ? ['linux-x64'] : [];
        var order = Object.keys(names).sort(function (x, y) { return (mine.indexOf(x) < 0) - (mine.indexOf(y) < 0); });
        var row = document.createElement('span'); row.className = 'pk-alpha-builds';
        order.forEach(function (os) {
          if (!builds[os]) return;
          var a = document.createElement('a'); a.className = 'sp-btn-play' + (mine.indexOf(os) < 0 ? ' pk-alpha-other' : '');
          a.href = API + '/alpha/download?code=' + encodeURIComponent(code) + (os === 'mac' ? '' : '&os=' + os);
          a.textContent = names[os] + (builds[os] >= 1048576 ? ' · ' + Math.round(builds[os] / 1048576) + ' MB' : '');
          row.appendChild(a);
        });
        // (or straight into it in this browser: the same game, nothing to install; a slow computer is pointed back here)
        var web = document.createElement('a'); web.className = 'sp-btn-play pk-alpha-web'; web.href = 'https://deadlydog3000.github.io/Peacekeeper/'; web.target = '_blank'; web.rel = 'noopener';
        web.textContent = 'Play in your browser'; row.appendChild(web);
        if (j.version) { var v = document.createElement('span'); v.className = 'pk-alpha-ver'; v.textContent = j.name + ' ' + j.version; row.appendChild(v); }
        msg.appendChild(document.createElement('br')); msg.appendChild(row);
      })
      .catch(function () { say('Couldn\'t reach the server. Try again in a minute.', true); });
  });
})();
