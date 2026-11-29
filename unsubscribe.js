(function () {
  var api = (document.querySelector('meta[name="api-base"]') || {}).content || 'https://api.3tabz.com/v1';
  var p = new URLSearchParams(location.search);
  var e = p.get('e') || '', t = p.get('t') || '';
  if (history.replaceState) history.replaceState(null, '', location.pathname);
  var btn = document.getElementById('u-btn'), m = document.getElementById('u-msg');
  function say(text, tone) { m.textContent = text; m.className = 'note' + (tone ? ' ' + tone : ''); m.hidden = false; }
  if (!e || !t || e.length > 400 || t.length > 64) { btn.disabled = true; say('This link is incomplete. Use the unsubscribe link in the email, or write to support@3tabz.com.', 'warn'); return; }
  btn.addEventListener('click', function () {
    btn.disabled = true;
    window.axios.post(api + '/email/unsubscribe', { e: e, t: t }, { timeout: 15000, validateStatus: function () { return true; } })
      .then(function (r) {
        if (r.status >= 200 && r.status < 300) {
          var d = (r.data && r.data.data) || r.data || {};
          document.getElementById('u-text').textContent = 'Done. ' + (d.email || 'This address') + ' will no longer receive news or offers from 3TABZ.';
          btn.hidden = true;
          say('Changed your mind? Turn product emails back on in the app under Privacy & data.', '');
        } else {
          btn.disabled = false;
          say((r.data && r.data.message) || 'That link did not work. Write to support@3tabz.com and we will remove you by hand.', 'danger');
        }
      })
      .catch(function () { btn.disabled = false; say('No connection. Please try again.', 'danger'); });
  });
})();
