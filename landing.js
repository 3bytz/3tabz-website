(function () {
  var api = (document.querySelector('meta[name="api-base"]') || {}).content || 'https://api.3tabz.com/v1';
  var http = window.axios ? window.axios.create({ baseURL: api, timeout: 12000, withCredentials: false }) : null;
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = String(new Date().getFullYear());
  var tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
  var lang = (navigator.language || 'en-US').split('-');
  var country = (lang[1] || '').toUpperCase();
  if (tz === 'Africa/Lagos') country = 'NG';
  var ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/.test(ua)) document.querySelectorAll('[data-store="android"]').forEach(function (a) { a.style.display = 'none'; });
  if (/Android/.test(ua)) document.querySelectorAll('[data-store="ios"]').forEach(function (a) { a.style.display = 'none'; });

  function fmt(minor, cur) {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: cur === 'NGN' ? 0 : 2 }).format(minor / 100); }
    catch (e) { return cur + ' ' + (minor / 100).toFixed(2); }
  }
  function unwrap(res) { var b = res && res.data; return b && b.data !== undefined ? b.data : b; }
  if (!http) return;

  http.get('/billing/web/prices', { params: { country: country } })
    .then(function (res) {
      var d = unwrap(res);
      if (!d || !d.enabled || !d.prices || !d.prices.length) return;
      var preferred = d.providers && d.providers[0];
      ['pro_yearly', 'family_yearly'].forEach(function (plan) {
        var el = document.querySelector('[data-price="' + plan + '"]');
        var p = d.prices.find(function (x) { return x.plan === plan && x.provider === preferred; }) || d.prices.find(function (x) { return x.plan === plan; });
        if (!el || !p) return;
        el.textContent = fmt(p.amountMinor, p.currency) + ' ';
        var small = document.createElement('small');
        small.textContent = '/ ' + p.interval;
        el.appendChild(small);
      });
      var note = document.getElementById('price-note');
      if (note) note.textContent = 'Shown in your local currency. Taxes may apply at checkout.';
    })
    .catch(function () { return null; });

  // Real, approved testimonials only. The section stays hidden if there are none.
  http.get('/public/testimonials')
    .then(function (res) {
      var d = unwrap(res);
      if (!d || !d.items || d.items.length < 3) return;
      var list = document.getElementById('stories-list');
      var section = document.getElementById('stories');
      if (!list || !section) return;
      d.items.slice(0, 6).forEach(function (t) {
        var card = document.createElement('div');
        card.className = 'pain';
        var stars = document.createElement('div');
        stars.className = 'tag';
        stars.textContent = '★★★★★'.slice(0, Math.max(1, Math.min(5, t.rating)));
        var q = document.createElement('div');
        q.className = 'q';
        q.textContent = t.title ? '“' + t.title + '”' : '';
        var a = document.createElement('div');
        a.className = 'a';
        a.textContent = t.body;
        var who = document.createElement('span');
        who.className = 'tag';
        who.textContent = '— ' + t.name + (t.context ? ', ' + t.context : '') + (t.proMember ? ' · Pro member' : '');
        card.appendChild(stars);
        if (t.title) card.appendChild(q);
        card.appendChild(a);
        card.appendChild(who);
        list.appendChild(card);
      });
      var sum = document.getElementById('stories-summary');
      if (sum && d.summary && d.summary.count >= 5 && d.summary.averageRating) {
        sum.textContent = d.summary.averageRating.toFixed(1) + ' out of 5 from ' + d.summary.count + ' reviews written in the app and published with permission.';
      }
      section.hidden = false;
    })
    .catch(function () { return null; });
})();
