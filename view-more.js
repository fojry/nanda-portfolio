const portfolioGrid = document.querySelector('.project-grid');
const initialWorkLimit = 6;
const fullProjectsView = new URLSearchParams(location.search).get('view') === 'all';
let collectionOpen = false;
let activePortfolioFilter = 'all';
let featuredSelection = new Set();
if (fullProjectsView) document.body.classList.add('full-projects-view');

window.animatePortfolioGrid = () => {
  if (!portfolioGrid || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  portfolioGrid.classList.remove('filter-changing');
  void portfolioGrid.offsetWidth;
  portfolioGrid.classList.add('filter-changing');
};

if (portfolioGrid) {
  const placeholder = document.createElement('div');
  placeholder.hidden = true;
  portfolioGrid.before(placeholder);
  const viewMoreWrap = document.createElement('nav');
  viewMoreWrap.className = 'view-more-wrap';
  viewMoreWrap.innerHTML = '<button class="view-more-button" type="button">View all work</button>';
  portfolioGrid.after(viewMoreWrap);
  const collection = document.createElement('dialog');
  collection.className = 'project-collection-modal collection-tabs-panel';
  collection.setAttribute('aria-labelledby', 'collection-heading');
  collection.innerHTML = `
    <header class="collection-topbar"><span>NANDA / PROJECT COLLECTION</span><button class="collection-back" type="button">&#8592; Back to homepage</button></header>
    <div class="collection-body">
      <div class="collection-heading"><span class="section-kicker">EXPLORE THE COLLECTION</span><h2 id="collection-heading">All projects.</h2><p>Pilih kategori, temukan project, dan putar videonya.</p></div>
      <div class="collection-tabs" role="tablist" aria-label="Kategori project"></div>
      <div class="collection-results" role="tabpanel" id="collection-results" tabindex="0"></div>
    </div>`;
  document.body.append(collection);
  const tabList = collection.querySelector('.collection-tabs');
  const results = collection.querySelector('.collection-results');
  const filters = [...document.querySelectorAll('.filter')];
  const tabs = filters.map((filter, index) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = `collection-tab-${index}`;
    tab.dataset.filter = filter.dataset.filter;
    tab.dataset.label = filter.textContent;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'collection-results');
    tabList.append(tab);
    tab.addEventListener('click', () => {
      window.applyPortfolioView(tab.dataset.filter);
      window.animatePortfolioGrid();
    });
    tab.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? filters.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + filters.length) % filters.length;
      tabs[next].focus();
      tabs[next].click();
    });
    return tab;
  });

  window.applyPortfolioView = (selected = 'all') => {
    activePortfolioFilter = selected;
    const allCards = [...portfolioGrid.querySelectorAll('.project-card')];
    const cards = allCards.filter(card => card.querySelector('video source'));
    if (!featuredSelection.size) {
      const shuffled = [...cards];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const highlight = cards.find(card => card.dataset.title === 'Ruang Aman Bersama');
      featuredSelection = new Set(highlight
        ? [highlight, ...shuffled.filter(card => card !== highlight).slice(0, initialWorkLimit - 1)]
        : shuffled.slice(0, initialWorkLimit));
    }
    const expanded = collectionOpen || fullProjectsView;
    allCards.forEach(card => {
      const visible = cards.includes(card) && (expanded
        ? selected === 'all' || card.dataset.category === selected
        : featuredSelection.has(card));
      card.classList.toggle('is-hidden', !visible);
      if (visible && expanded) card.classList.add('is-visible');
    });
    tabs.forEach(tab => {
      const count = cards.filter(card => tab.dataset.filter === 'all' || card.dataset.category === tab.dataset.filter).length;
      tab.textContent = `${tab.dataset.label} (${count})`;
      const active = tab.dataset.filter === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active) results.setAttribute('aria-labelledby', tab.id);
    });
    const label = tabs.find(tab => tab.dataset.filter === selected)?.dataset.label || 'All projects';
    const heading = collection.querySelector('h2');
    heading.replaceChildren();
    if (selected === 'all') {
      heading.append('All ');
      const accent = document.createElement('em');
      accent.textContent = 'projects';
      heading.append(accent);
    } else {
      heading.textContent = label;
    }
    viewMoreWrap.hidden = expanded || cards.length <= initialWorkLimit;
  };

  viewMoreWrap.querySelector('button').addEventListener('click', () => {
    collectionOpen = true;
    results.append(portfolioGrid);
    collection.showModal();
    document.body.classList.add('collection-is-open');
    window.applyPortfolioView('all');
    collection.scrollTop = 0;
  });
  collection.querySelector('.collection-back').addEventListener('click', () => collection.close());
  collection.addEventListener('click', event => { if (event.target === collection) collection.close(); });
  collection.addEventListener('close', () => {
    collectionOpen = false;
    document.body.classList.remove('collection-is-open');
    placeholder.after(portfolioGrid);
    window.applyPortfolioView('all');
  });
  let refreshTimer;
  new MutationObserver(() => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (!collectionOpen) featuredSelection = new Set();
      window.applyPortfolioView(activePortfolioFilter);
    }, 120);
  }).observe(portfolioGrid, { childList: true });
  window.applyPortfolioView();
}
