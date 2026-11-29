(function () {
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
  if (ios) document.querySelectorAll('[data-store="android"]').forEach(function (a) { a.style.display = 'none'; });
  if (android) document.querySelectorAll('[data-store="ios"]').forEach(function (a) { a.style.display = 'none'; });
  var target = ios ? document.querySelector('[data-store="ios"]') : android ? document.querySelector('[data-store="android"]') : null;
  if (target && /^https:\/\/(apps\.apple\.com|play\.google\.com)\//.test(target.href) && !/id0000000000/.test(target.href)) {
    setTimeout(function () { location.replace(target.href); }, 600);
  }
})();
