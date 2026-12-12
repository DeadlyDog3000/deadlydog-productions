/* Peacekeeper's alpha: "Alpha tester? Code here." opens a box for the access code the studio gave you (made on the
   admin page); the game server checks it and, if it's good, the download is the game server's, against that code.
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
        msg.classList.remove('bad'); msg.textContent = 'Welcome to the alpha. ';
        var a = document.createElement('a'); a.className = 'sp-btn-play';
        a.href = API + '/alpha/download?code=' + encodeURIComponent(code);
        a.textContent = 'Download ' + j.name + (j.version ? ' ' + j.version : '') + ' for Mac' + (j.size >= 1048576 ? ' · ' + Math.round(j.size / 1048576) + ' MB' : '');
        msg.appendChild(document.createElement('br')); msg.appendChild(a);
      })
      .catch(function () { say('Couldn\'t reach the server. Try again in a minute.', true); });
  });
})();
