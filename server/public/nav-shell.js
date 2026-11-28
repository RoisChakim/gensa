'use strict';

// Menjaga sidebar tetap stabil saat berpindah halaman (tanpa kedip/menghilang).
// Data di sessionStorage hanya untuk tampilan chrome UI; seluruh otorisasi tetap
// diverifikasi server lewat /api/me di setiap halaman.
(function () {
  var STORAGE_KEY = 'gensa_shell_user';
  var ROLE_LABELS = {
    admin: 'Admin \u00b7 akses penuh',
    daerah: 'Daerah',
    desa: 'Desa',
    kelompok: 'Kelompok',
  };

  function clearShellUser() {
    try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
    delete document.documentElement.dataset.navRole;
  }

  function readShellUser() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.role !== 'string' || !Object.hasOwn(ROLE_LABELS, parsed.role)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function saveShellUser(user) {
    if (!user || typeof user.role !== 'string' || !Object.hasOwn(ROLE_LABELS, user.role)) return;
    document.documentElement.dataset.navRole = user.role;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        email: typeof user.email === 'string' ? user.email : '',
        role: user.role,
      }));
    } catch {}
  }

  if (location.pathname === '/login.html' || location.pathname === '/reset-password.html') {
    clearShellUser();
    return;
  }

  var cached = readShellUser();
  if (cached) {
    document.documentElement.dataset.navRole = cached.role;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var user = readShellUser();
    if (!user) return;
    var nameEl = document.getElementById('userName');
    if (nameEl && !nameEl.textContent) nameEl.textContent = user.email;
    var label = ROLE_LABELS[user.role] || user.role;
    var roleEl = document.getElementById('userRole');
    if (roleEl && !roleEl.textContent) roleEl.textContent = label;
    var badgeEl = document.getElementById('scopeBadge');
    if (badgeEl && !badgeEl.textContent) badgeEl.textContent = label;
    if (user.role === 'admin') {
      for (var id of ['kelasMenu', 'akunLink', 'accountLink']) {
        var el = document.getElementById(id);
        if (el) el.hidden = false;
      }
    }
  });

  if (typeof window.fetch === 'function') {
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      var path = '';
      try { path = new URL(urlStr, location.origin).pathname; } catch {}
      if (path === '/api/logout') clearShellUser();

      return origFetch(input, init).then(function (response) {
        if (path === '/api/me') {
          if (response.status === 401) {
            clearShellUser();
          } else if (response.ok) {
            response.clone().json().then(function (data) {
              if (data && data.user) saveShellUser(data.user);
            }).catch(function () {});
          }
        }
        return response;
      });
    };
  }
})();
