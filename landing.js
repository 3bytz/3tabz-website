(function () {
  var api = (document.querySelector('meta[name="api-base"]') || {}).content || 'https://api.3tabz.com/v1';
  var http = window.axios ? window.axios.create({ baseURL: api, timeout: 60000, withCredentials: false }) : null;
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
  (function loadUiCssEarly() {
    if (document.getElementById('tabz-ui-css')) return;
    var l = document.createElement('link');
    l.id = 'tabz-ui-css'; l.rel = 'stylesheet'; l.href = '/ui.css';
    document.head.appendChild(l);
  })();

  // Phone menu: the nav links are hidden below 960px, so add a menu button that opens them.
  (function mobileMenu() {
    var bar = document.querySelector('nav .container');
    if (!bar || document.querySelector('.menu-btn')) return;
    var seen = {};
    var links = [].slice.call(document.querySelectorAll('nav .navlinks a')).filter(function (a) {
      var h = a.getAttribute('href');
      if (!h || seen[h]) return false;
      seen[h] = true;
      return true;
    });
    if (!links.length) return;
    var panel = document.createElement('div');
    panel.className = 'mobile-menu';
    panel.id = 'mobile-menu';
    links.forEach(function (a) {
      var c = document.createElement('a');
      c.href = a.getAttribute('href');
      c.textContent = a.textContent.trim();
      panel.appendChild(c);
    });
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'menu-btn';
    btn.setAttribute('aria-label', 'Open menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'mobile-menu');
    btn.innerHTML = '<svg class="i-open" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' +
      '<svg class="i-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    // Keep "Get the app" and the menu button together on the right.
    var cta = bar.querySelector(':scope > .btn') || document.querySelector('nav .btn');
    var actions = document.createElement('div');
    actions.className = 'nav-actions';
    if (cta && cta.parentNode) { cta.parentNode.insertBefore(actions, cta); actions.appendChild(cta); }
    else bar.appendChild(actions);
    actions.appendChild(btn);
    bar.parentNode.appendChild(panel);
    function setOpen(open) {
      panel.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    btn.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!panel.classList.contains('open')); });
    panel.addEventListener('click', function (e) { if (e.target.tagName === 'A') setOpen(false); });
    document.addEventListener('click', function (e) { if (!panel.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setOpen(false); btn.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 960) setOpen(false); });
  })();

  if (!http) return;

  (function loadUiCss() {
    if (document.getElementById('tabz-ui-css')) return;
    var l = document.createElement('link');
    l.id = 'tabz-ui-css'; l.rel = 'stylesheet'; l.href = '/ui.css';
    document.head.appendChild(l);
  })();

  function setPrice(el, p, unit) {
    el.textContent = fmt(p.amountMinor, p.currency) + ' ';
    var small = document.createElement('small');
    small.textContent = '/ ' + unit;
    el.appendChild(small);
  }

  // Pro card: a Monthly / Yearly switch. Yearly is selected by default (best value).
  function setupProToggle(monthly, yearly) {
    var priceEl = document.querySelector('[data-price="pro_yearly"]');
    if (!priceEl || !yearly) return;
    var card = priceEl.closest('.plan');
    var cta = card && card.querySelector('a.btn');
    var alt = document.createElement('div');
    alt.className = 'price-alt';
    priceEl.insertAdjacentElement('afterend', alt);
    function pick(which) {
      var p = which === 'month' && monthly ? monthly : yearly;
      setPrice(priceEl, p, p.interval);
      alt.textContent = p.interval === 'year'
        ? fmt(Math.round(p.amountMinor / 12), p.currency) + ' a month, billed yearly'
        : 'Billed monthly. Cancel any time.';
      if (cta) cta.setAttribute('href', '/subscribe?plan=' + (p.interval === 'year' ? 'pro_yearly' : 'pro_monthly'));
      if (toggle) toggle.querySelectorAll('button').forEach(function (b) {
        var on = b.getAttribute('data-which') === which;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    var toggle = null;
    if (monthly) {
      var grid = document.querySelector('.pricing');
      toggle = document.createElement('div');
      toggle.className = 'billing-toggle';
      toggle.setAttribute('role', 'group');
      toggle.setAttribute('aria-label', 'Billing period');
      var save = Math.round((1 - yearly.amountMinor / (monthly.amountMinor * 12)) * 100);
      [['month', 'Monthly', ''], ['year', 'Yearly', save >= 5 ? 'Save ' + save + '%' : '']].forEach(function (o) {
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-which', o[0]);
        b.textContent = o[1];
        if (o[2]) { var sv = document.createElement('span'); sv.className = 'save'; sv.textContent = o[2]; b.appendChild(sv); }
        b.addEventListener('click', function () { pick(o[0]); });
        toggle.appendChild(b);
      });
      var title = card && card.querySelector('h3');
      if (title) title.insertAdjacentElement('afterend', toggle);
      else if (grid && grid.parentNode) grid.parentNode.insertBefore(toggle, grid);
    }
    pick('year');
  }

  // Wake the server early, so checkout is quick when the person clicks.
  http.get(api.replace(/\/v1\/?$/, '') + '/health', { baseURL: '' }).catch(function () { return null; });

  http.get('/billing/web/prices', { params: { country: country } })
    .then(function (res) {
      var d = unwrap(res);
      if (!d || !d.enabled || !d.prices || !d.prices.length) return;
      var preferred = d.providers && d.providers[0];
      function find(plan) {
        return d.prices.find(function (x) { return x.plan === plan && x.provider === preferred; }) || d.prices.find(function (x) { return x.plan === plan; });
      }
      setupProToggle(find('pro_monthly'), find('pro_yearly'));
      var fam = find('family_yearly');
      var famEl = document.querySelector('[data-price="family_yearly"]');
      if (fam && famEl) setPrice(famEl, fam, fam.interval);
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
