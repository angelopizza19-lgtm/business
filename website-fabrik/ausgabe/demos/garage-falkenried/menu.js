(function () {
  var knopf = document.querySelector('.burger');
  var menu = document.getElementById('menu');
  function setze(offen) {
    knopf.setAttribute('aria-expanded', offen);
    menu.classList.toggle('offen', offen);
  }
  knopf.addEventListener('click', function () {
    setze(knopf.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (menu.classList.contains('offen')) { setze(false); knopf.focus(); }
    if (location.hash === '#termin') location.hash = 'zu';
  });
})();
