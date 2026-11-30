document.documentElement.classList.add('motion-ready');

const isCollectionView = new URLSearchParams(window.location.search).get('view') === 'all';
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!isCollectionView) {
  window.scrollTo(0, 0);
  window.addEventListener('load', () => window.scrollTo(0, 0), { once: true });
  window.setTimeout(() => window.scrollTo(0, 0), 160);
}

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('page-enter');
  window.setTimeout(() => document.documentElement.classList.add('page-ready'), 90);
}

const motionTargets = [
  ...document.querySelectorAll('.hero-copy, .hero-art, .hero-footer, .section-kicker, .work-head, .filter-row, .profile-grid, .process-list, .contact-grid'),
  ...document.querySelectorAll('.project-card')
];

motionTargets.forEach((element, index) => {
  element.classList.add('motion-reveal');
  element.style.transitionDelay = `${Math.min((index % 8) * 65, 390)}ms`;
});

const reveal = element => element.classList.add('is-visible');

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        reveal(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: .12, rootMargin: '0px 0px -40px' });
  motionTargets.forEach(element => observer.observe(element));

  const grid = document.querySelector('.project-grid');
  const gridObserver = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (!(node instanceof Element) || !node.matches('.project-card')) return;
      node.classList.add('motion-reveal');
      observer.observe(node);
    }));
  });
  if (grid) gridObserver.observe(grid, { childList: true });
} else {
  motionTargets.forEach(reveal);
}
