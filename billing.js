(function () {
  var api = (document.querySelector('meta[name="api-base"]') || {}).content || 'https://api.3tabz.com/v1';
  var mode = document.body.getAttribute('data-mode') || 'subscribe';
  var KEY = '3tabz_billing_session';
  var $ = function (id) { return document.getElementById(id); };
  var state = { email: '', token: null, session: null, plan: null, provider: null, kind: null, pass: null };
  var http = window.axios.create({ baseURL: api, timeout: 45000, withCredentials: false, validateStatus: function () { return true; } });
  var params = new URLSearchParams(location.search);

  // Loading states: a spinner on the button the person pressed, so they know we're working.
  (function loadUiCss() {
    if (document.getElementById('tabz-ui-css')) return;
    var l = document.createElement('link');
    l.id = 'tabz-ui-css'; l.rel = 'stylesheet'; l.href = '/ui.css';
    document.head.appendChild(l);
  })();
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) {
      if (btn.getAttribute('aria-busy') === 'true') return;
      btn.setAttribute('data-idle', btn.innerHTML);
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.innerHTML = '';
      var s = document.createElement('span'); s.className = 'spin'; s.setAttribute('aria-hidden', 'true');
      var t = document.createElement('span'); t.textContent = label || 'Please wait…';
      btn.appendChild(s); btn.appendChild(t);
      btn._slow = setTimeout(function () { t.textContent = 'Still working…'; }, 8000);
    } else {
      clearTimeout(btn._slow);
      if (btn.hasAttribute('data-idle')) btn.innerHTML = btn.getAttribute('data-idle');
      btn.removeAttribute('data-idle');
      btn.removeAttribute('aria-busy');
      btn.disabled = false;
    }
  }
  var busyBox = $('step-busy');
  if (busyBox) busyBox.innerHTML = '<div class="busy-box" role="status"><span class="spin" aria-hidden="true"></span><span>Loading your plan…</span></div>';
  // Wake the server as soon as the page opens, so it is ready by the time the person presses a button.
  try { window.axios.get(api.replace(/\/v1\/?$/, '') + '/health', { timeout: 60000 }).catch(function () { return null; }); } catch (e) { /* ignore */ }
  if (params.get('plan')) { state.plan = params.get('plan'); state.kind = 'sub'; }

  function hint() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
    if (tz === 'Africa/Lagos') return 'NG';
    var parts = (navigator.language || '').split('-');
    return (parts[1] || '').toUpperCase().slice(0, 2) || undefined;
  }

  function show(step) {
    ['step-email', 'step-code', 'step-plans', 'step-account', 'step-redeem', 'step-busy'].forEach(function (s) {
      var el = $(s);
      if (el) el.hidden = s !== step;
    });
  }

  function msg(id, text, tone) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'note' + (tone ? ' ' + tone : '');
    el.hidden = !text;
  }

  function call(path, body, auth) {
    var headers = { 'content-type': 'application/json' };
    if (auth && state.token) headers.authorization = 'Bearer ' + state.token;
    return http.post(path, body || {}, { headers: headers })
      .then(function (r) {
        var j = r.data || {};
        if (r.status < 200 || r.status >= 300) {
          var m = j && (Array.isArray(j.message) ? j.message.join(' ') : j.message);
          var err = new Error(r.status === 429 ? 'Too many attempts. Please wait a few minutes and try again.' : (m || 'Something went wrong. Please try again.'));
          err.status = r.status;
          throw err;
        }
        return j && j.data !== undefined ? j.data : j;
      }, function (e) {
        var slow = e && (e.code === 'ECONNABORTED' || /timeout/i.test(String(e.message)));
        var err = new Error(slow ? 'The server is taking longer than usual. Please try again in a moment.' : 'No connection. Check your internet and try again.');
        err.status = 0;
        throw err;
      });
  }

  function fmt(minor, cur) {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, maximumFractionDigits: cur === 'NGN' ? 0 : 2 }).format(minor / 100); }
    catch (e) { return cur + ' ' + (minor / 100).toFixed(2); }
  }

  function saveToken(t) {
    state.token = t;
    try { sessionStorage.setItem(KEY, JSON.stringify({ t: t, at: Date.now() })); } catch (e) { return; }
  }

  function loadToken() {
    try {
      var raw = sessionStorage.getItem(KEY);
      if (!raw) return null;
      var v = JSON.parse(raw);
      if (Date.now() - v.at > 25 * 60 * 1000) { sessionStorage.removeItem(KEY); return null; }
      return v.t;
    } catch (e) { return null; }
  }

  function signOut() {
    try { sessionStorage.removeItem(KEY); } catch (e) { state.token = null; }
    state.token = null;
    show('step-email');
  }

  function providerLabel(p, currency) {
    if (p === 'paystack') return 'Pay in ' + currency + ' · card, bank transfer or USSD';
    return 'Pay by card · ' + currency;
  }

  function renderPlans(s) {
    state.session = s;
    $('who').textContent = s.email;
    var list = $('plans');
    list.innerHTML = '';
    if (s.isPro && s.subscription && s.subscription.status !== 'expired') {
      $('already').hidden = false;
      $('plan-area').hidden = true;
      return;
    }
    $('already').hidden = true;
    $('plan-area').hidden = false;
    if (!s.providers || !s.providers.length || !s.prices || !s.prices.length) {
      msg('plans-msg', 'Web checkout is not available in your region yet. You can subscribe inside the app from the App Store or Google Play.', 'warn');
      return;
    }
    var order = ['pro_yearly', 'pro_monthly', 'family_yearly'];
    if (!state.provider) state.provider = s.providers[0];
    var passes = (state.provider === 'paystack' && s.passes) ? s.passes : [];
    var disc = s.discount;
    var dEl = $('discount');
    if (dEl) {
      dEl.hidden = !disc;
      if (disc) dEl.textContent = disc.code + ': ' + disc.percentOff + '% off is applied to your first web payment.';
    }
    if (!state.kind) state.kind = passes.length ? 'pass' : 'sub';
    if (!passes.length) state.kind = 'sub';
    var kinds = $('kinds');
    if (kinds) {
      kinds.innerHTML = '';
      kinds.hidden = !passes.length;
      [['pass', 'One-time pass \u00B7 bank transfer, USSD or card \u00B7 no auto-renew'], ['sub', 'Subscription \u00B7 card \u00B7 renews automatically']].forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.kind === k[0] ? ' on' : '');
        b.textContent = k[1];
        b.onclick = function () { state.kind = k[0]; renderPlans(s); };
        kinds.appendChild(b);
      });
    }
    var providers = $('providers');
    providers.innerHTML = '';
    if (s.providers.length > 1) {
      s.providers.forEach(function (p) {
        var cur = (s.prices.find(function (x) { return x.provider === p; }) || {}).currency || '';
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (state.provider === p ? ' on' : '');
        b.textContent = providerLabel(p, cur);
        b.onclick = function () { state.provider = p; renderPlans(s); };
        providers.appendChild(b);
      });
    }
    if (state.kind === 'pass' && passes.length) {
      if (!state.pass || !passes.some(function (p) { return p.id === state.pass; })) state.pass = (passes[1] || passes[0]).id;
      passes.forEach(function (p) {
        var row = document.createElement('label');
        row.className = 'plan-row' + (state.pass === p.id ? ' on' : '');
        var amount = disc ? Math.max(10000, Math.round(p.amountMinor * (100 - disc.percentOff) / 100)) : p.amountMinor;
        if (disc && disc.percentOff >= 100) amount = 0;
        row.innerHTML = '<input type="radio" name="plan" ' + (state.pass === p.id ? 'checked' : '') + ' /><span class="pl"><b></b><small></small></span><span class="pp"></span>';
        row.querySelector('b').textContent = p.days === 30 ? '1 month' : p.days === 90 ? '3 months' : '12 months';
        row.querySelector('small').textContent = 'Pro for ' + p.days + ' days \u00B7 ' + fmt(Math.round(amount / (p.days / 30)), p.currency) + ' a month';
        row.querySelector('.pp').textContent = (disc ? fmt(amount, p.currency) + ' (was ' + fmt(p.amountMinor, p.currency) + ')' : fmt(p.amountMinor, p.currency));
        row.onclick = function () { state.pass = p.id; renderPlans(s); };
        list.appendChild(row);
      });
      var selPass = passes.find(function (p) { return p.id === state.pass; });
      $('legal').textContent = selPass
        ? 'One payment. Pro runs for ' + selPass.days + ' days from today (added after any Pro you already have) and then simply stops. Nothing renews and no card is stored. Your reminders and records are always free.'
        : '';
      return;
    }
    var prices = s.prices.filter(function (x) { return x.provider === state.provider; })
      .sort(function (a, b) { return order.indexOf(a.plan) - order.indexOf(b.plan); });
    var seen = {};
    prices = prices.filter(function (p) {
      var k = p.plan;
      if (seen[k]) return false;
      seen[k] = true;
      return true;
    });
    if (!state.plan || !prices.some(function (p) { return p.plan === state.plan; })) state.plan = prices[0] && prices[0].plan;
    prices.forEach(function (p) {
      var row = document.createElement('label');
      row.className = 'plan-row' + (state.plan === p.plan ? ' on' : '');
      var perMonth = p.interval === 'year' ? ' · ' + fmt(Math.round(p.amountMinor / 12), p.currency) + ' a month' : '';
      row.innerHTML = '<input type="radio" name="plan" ' + (state.plan === p.plan ? 'checked' : '') + ' />' +
        '<span class="pl"><b></b><small></small></span><span class="pp"></span>';
      row.querySelector('b').textContent = p.label;
      row.querySelector('small').textContent = (p.interval === 'year' ? 'Billed yearly' : 'Billed monthly') + perMonth;
      row.querySelector('.pp').textContent = fmt(p.amountMinor, p.currency) + ' / ' + p.interval;
      row.onclick = function () { state.plan = p.plan; renderPlans(s); };
      list.appendChild(row);
    });
    var sel = prices.find(function (p) { return p.plan === state.plan; });
    $('legal').textContent = sel
      ? 'You will be charged ' + fmt(sel.amountMinor, sel.currency) + ' every ' + sel.interval + ' until you cancel. Cancel any time from your account page; Pro stays active until the end of the paid period. Your reminders and records are always free.'
      : '';
  }

  function renderAccount(s) {
    state.session = s;
    $('acct-email').textContent = s.email;
    var sub = s.subscription;
    var active = sub && (sub.status === 'active' || sub.status === 'grace_period');
    $('acct-status').textContent = active ? (sub.status === 'grace_period' ? 'Pro · payment needs attention' : 'Pro · active') : 'Free plan';
    var end = sub && sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString() : null;
    $('acct-detail').textContent = !active ? 'You are on the free plan. Reminders, logging and safety checks are always free.'
      : sub.billedOnWeb ? ((sub.autoRenew ? 'Renews on ' : 'Ends on ') + end + '. Billed on this website.')
      : sub.store === 'app_store' ? 'Billed by Apple. Manage it in iPhone Settings, then your name, then Subscriptions.'
      : sub.store === 'play_store' ? 'Billed by Google Play. Manage it in the Play Store, then Payments and subscriptions.'
      : (end ? 'Active until ' + end + '.' : 'Active.');
    $('manage').hidden = !(active && sub.billedOnWeb);
    $('upgrade').hidden = !!active;
  }

  function loadSession() {
    show('step-busy');
    return call('/billing/web/session', { country: hint() }, true)
      .then(function (s) {
        if (mode === 'account') { renderAccount(s); show('step-account'); }
        else if (mode === 'redeem') { $('redeem-who').textContent = s.email; show('step-redeem'); var c = $('redeem-code'); if (c) c.focus(); }
        else { renderPlans(s); show('step-plans'); }
      })
      .catch(function (e) {
        if (e.status === 401) { signOut(); msg('email-msg', 'Please sign in again.', 'warn'); }
        else { show(mode === 'account' ? 'step-account' : 'step-plans'); msg(mode === 'account' ? 'acct-msg' : 'plans-msg', e.message, 'danger'); }
      });
  }

  $('email-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var email = $('email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg('email-msg', 'Enter the email you use in the 3TABZ app.', 'warn'); return; }
    state.email = email;
    msg('email-msg', '');
    busy($('email-btn'), true, 'Sending code…');
    call('/billing/web/start', { email: email })
      .then(function () {
        $('code-email').textContent = email;
        msg('code-msg', 'No email after a minute? Check your spam or promotions folder, and make sure this is the email you signed up with in the app.', '');
        show('step-code');
        $('code').focus();
      })
      .catch(function (e) { msg('email-msg', e.message, 'danger'); })
      .finally(function () { busy($('email-btn'), false); });
  });

  $('code-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var code = $('code').value.replace(/\D/g, '');
    if (code.length !== 6) { msg('code-msg', 'Enter the 6-digit code from your email.', 'warn'); return; }
    msg('code-msg', '');
    busy($('code-btn'), true, 'Checking code…');
    call('/billing/web/verify', { email: state.email, code: code })
      .then(function (r) { saveToken(r.token); return loadSession(); })
      .catch(function (e) { msg('code-msg', e.message, 'danger'); })
      .finally(function () { busy($('code-btn'), false); });
  });

  var back = $('code-back');
  if (back) back.addEventListener('click', function () { show('step-email'); });

  var pay = $('pay');
  if (pay) pay.addEventListener('click', function () {
    if (state.kind === 'pass' && state.pass) {
      busy(pay, true, 'Opening secure checkout…');
      call('/billing/web/checkout-pass', { pass: state.pass, country: hint() }, true)
        .then(function (r) { if (r && r.url && (/^https:\/\//.test(r.url) || r.free)) location.href = r.url; else busy(pay, false); })
        .catch(function (e) { msg('plans-msg', e.message, 'danger'); busy(pay, false); });
      return;
    }
    if (!state.plan || !state.provider) return;
    busy(pay, true, 'Opening secure checkout…');
    call('/billing/web/checkout', { plan: state.plan, provider: state.provider, country: hint() }, true)
      .then(function (r) { if (r && r.url && /^https:\/\//.test(r.url)) location.href = r.url; else busy(pay, false); })
      .catch(function (e) { msg('plans-msg', e.message, 'danger'); busy(pay, false); });
  });

  var manage = $('manage');
  if (manage) manage.addEventListener('click', function () {
    busy(manage, true, 'Opening…');
    call('/billing/web/portal', {}, true)
      .then(function (r) { if (r && r.url && /^https:\/\//.test(r.url)) location.href = r.url; else busy(manage, false); })
      .catch(function (e) { msg('acct-msg', e.message, 'danger'); busy(manage, false); });
  });

  var redeemForm = $('redeem-form');
  if (redeemForm) {
    var pre = (params.get('code') || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40);
    if (pre) $('redeem-code').value = pre;
    redeemForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var code = $('redeem-code').value.trim().toUpperCase();
      if (code.length < 4) { msg('redeem-msg', 'Enter the code you were given.', 'warn'); return; }
      var btn = $('redeem-btn');
      busy(btn, true, 'Applying code…');
      call('/billing/web/redeem', { code: code }, true)
        .then(function (r) {
          msg('redeem-msg', r.message + (r.kind === 'pro_days' ? ' Open the 3TABZ app and pull down on Today to refresh.' : ''), '');
          if (r.kind === 'percent_off') { var go = $('redeem-next'); if (go) go.hidden = false; }
          $('redeem-code').value = '';
        })
        .catch(function (e) { msg('redeem-msg', e.message, 'danger'); })
        .finally(function () { busy(btn, false); });
    });
  }

  document.querySelectorAll('[data-signout]').forEach(function (b) { b.addEventListener('click', signOut); });

  if (params.get('status') === 'success') msg(mode === 'account' ? 'acct-msg' : 'plans-msg', 'Payment received. Open the 3TABZ app and sign in with the same email: Pro unlocks automatically.', '');
  if (params.get('status') === 'cancelled') msg('plans-msg', 'Checkout was cancelled. You have not been charged.', 'warn');

  state.token = loadToken();
  if (state.token) loadSession(); else show('step-email');
})();
