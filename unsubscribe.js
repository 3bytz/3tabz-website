(function () {
  (function loadUiCss() {
    if (document.getElementById('tabz-ui-css')) return;
    var l = document.createElement('link');
    l.id = 'tabz-ui-css'; l.rel = 'stylesheet'; l.href = '/ui.css';
    document.head.appendChild(l);
  })();
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      btn.setAttribute('data-idle', btn.innerHTML);
      btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.innerHTML = '';
      var sp = document.createElement('span'); sp.className = 'spin'; sp.setAttribute('aria-hidden', 'true');
      var tx = document.createElement('span'); tx.textContent = label;
      btn.appendChild(sp); btn.appendChild(tx);
    } else {
      if (btn.hasAttribute('data-idle')) btn.innerHTML = btn.getAttribute('data-idle');
      btn.removeAttribute('data-idle'); btn.removeAttribute('aria-busy'); btn.disabled = false;
    }
  }
  var api = (document.querySelector('meta[name="api-base"]') || {}).content || 'https://api.3tabz.com/v1';
  var p = new URLSearchParams(location.search);
  var e = p.get('e') || '', t = p.get('t') || '';
  if (history.replaceState) history.replaceState(null, '', location.pathname);
  var btn = document.getElementById('u-btn'), m = document.getElementById('u-msg');
  function say(text, tone) { m.textContent = text; m.className = 'note' + (tone ? ' ' + tone : ''); m.hidden = false; }
  if (!e || !t || e.length > 400 || t.length > 64) { btn.disabled = true; say('This link is incomplete. Use the unsubscribe link in the email, or write to support@3tabz.com.', 'warn'); return; }
  btn.addEventListener('click', function () {
    busy(btn, true, 'Unsubscribing…');
    window.axios.post(api + '/email/unsubscribe', { e: e, t: t }, { timeout: 45000, validateStatus: function () { return true; } })
      .then(function (r) {
        if (r.status >= 200 && r.status < 300) {
          var d = (r.data && r.data.data) || r.data || {};
          document.getElementById('u-text').textContent = 'Done. ' + (d.email || 'This address') + ' will no longer receive news or offers from 3TABZ.';
          btn.hidden = true;
          say('Changed your mind? Turn product emails back on in the app under Privacy & data.', '');
        } else {
          busy(btn, false);
          say((r.data && r.data.message) || 'That link did not work. Write to support@3tabz.com and we will remove you by hand.', 'danger');
        }
      })
      .catch(function () { busy(btn, false); say('No connection. Please try again.', 'danger'); });
  });
})();
