// lib/home.js — accueil « la page fait son SIMAC ». Tout fonctionne sans ce script (les lettres et le bouton sont des liens) ;
// il ajoute : la lettre de la section en cours, le curseur posé dans le champ email, et l'ouverture au bon endroit
// quand l'accueil est rouvert pour lire les conditions ou attendre la confirmation.
const gate = document.getElementById('gate');
if (gate) {
  const $ = (s) => gate.querySelector(s);
  const letters = [...gate.querySelectorAll('.rail a.l')];
  const sections = [...gate.querySelectorAll('.hs')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = (el) => el?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });

  // Lettre en cours : un état, sans transition.
  if ('IntersectionObserver' in globalThis) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) letters.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    }), { root: gate, rootMargin: '-35% 0px -60% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  // Les liens internes font défiler l'accueil sans toucher à l'adresse de la page.
  gate.querySelectorAll('a[href^="#"]:not([href="#"])').forEach((a) => a.addEventListener('click', (e) => {
    const target = gate.querySelector(a.getAttribute('href')); if (!target) return;
    e.preventDefault(); go(target);
    if (a.hasAttribute('data-jump')) { const f = $('#gate-form'); const email = $('#gate-email'); if (f && !f.hidden) email?.focus({ preventScroll: true }); }
  }));

  // Accueil rouvert : conditions seules (formulaire masqué) ou attente de confirmation → on arrive au bon endroit.
  const place = () => {
    if (gate.hidden) return;
    const waiting = !$('#gate-wait').hidden, readOnly = $('#gate-form').hidden && !waiting;
    gate.classList.toggle('gate--readonly', readOnly);
    if (readOnly) { const t = $('.gate-terms'); t.open = true; t.scrollIntoView({ block: 'start' }); }
    else if (waiting) $('#c').scrollIntoView({ block: 'start' });
  };
  new MutationObserver(place).observe(gate, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(place).observe($('#gate-wait'), { attributes: true, attributeFilter: ['hidden'] });
  place();
}
