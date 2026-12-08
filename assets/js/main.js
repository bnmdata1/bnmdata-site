// Mobile menu + dropdown toggles
document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.querySelector('.nav-toggle');
  var menu = document.querySelector('.menu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      menu.classList.toggle('show');
      toggle.setAttribute('aria-expanded', menu.classList.contains('show'));
    });
  }
  document.querySelectorAll('.menu > li > button').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var li = btn.parentElement;
      var wasOpen = li.classList.contains('open');
      document.querySelectorAll('.menu > li.open').forEach(function (x) { x.classList.remove('open'); });
      if (!wasOpen) li.classList.add('open');
    });
  });
  document.addEventListener('click', function () {
    document.querySelectorAll('.menu > li.open').forEach(function (x) { x.classList.remove('open'); });
  });
  var yr = document.getElementById('yr');
  if (yr) yr.textContent = new Date().getFullYear();
});
