(function () {
  var API = 'https://api.3tabz.com/v1';
  var params = new URLSearchParams(location.search || location.hash.replace(/^#/, '?'));
  var token = params.get('token') || '';
  if (history.replaceState) history.replaceState(null, '', location.pathname);
  var f = document.getElementById('f'), m = document.getElementById('m'), b = document.getElementById('b');
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    m.textContent = 'This link is invalid or incomplete. Request a new one from the app (Forgot password).';
    b.disabled = true;
    return;
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var p1 = document.getElementById('p1').value, p2 = document.getElementById('p2').value;
    if (p1.length < 8 || p1.length > 72) { m.textContent = 'Use 8 to 72 characters.'; return; }
    if (p1 !== p2) { m.textContent = 'The passwords do not match.'; return; }
    b.disabled = true; m.textContent = 'Saving…';
    window.axios.post(API + '/auth/reset-password', { token: token, newPassword: p1 }, { timeout: 15000, withCredentials: false, validateStatus: function () { return true; } })
      .then(function (r) {
        if (r.status >= 200 && r.status < 300) { f.innerHTML = '<p><strong>Password changed.</strong> Open 3TABZ and sign in with your new password.</p>'; token = ''; return; }
        var j = r.data || {};
        m.textContent = j.message ? String(Array.isArray(j.message) ? j.message.join(' ') : j.message) : 'This link has expired or was already used. Request a new one in the app.';
        b.disabled = false;
      })
      .catch(function () { m.textContent = 'No connection. Please try again.'; b.disabled = false; });
  });
})();
