// The Admin button in the menu: shown only in a browser where the admin page has opened for its owner, or where the
// studio's account has signed in (either leaves a mark here). Visitors' browsers never have the mark, so they never see
// the button, and nothing is asked of their computer.
(function () {
  function show() {
    var ul = document.querySelector(".nav-links"); if (!ul || ul.querySelector(".nav-admin")) return;
    var li = document.createElement("li"), a = document.createElement("a");
    a.href = "admin.html?t=" + Date.now(); a.textContent = "Admin"; a.className = "nav-admin";
    li.appendChild(a); ul.appendChild(li);
  }
  // (the studio's account signed in on a game page or the mods page: the mark left, and the button put up at once)
  window.ddAdminOn = function () { try { localStorage.setItem("dd-admin", "1"); } catch (e) {} show(); };
  var on = false; try { on = localStorage.getItem("dd-admin") === "1"; } catch (e) {}
  if (on) show();
})();
