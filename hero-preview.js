const heroPreview = document.querySelector('.hero-video-preview');
const heroPreviewTitle = document.querySelector('.hero-preview-title');

if (heroPreview) {
  heroPreview.style.backgroundImage = "url('projects/Nais%20Pictures%20Showreel%202025.jpg')";
  heroPreview.style.backgroundSize = 'cover';
  heroPreview.style.backgroundPosition = 'center';
  const previews = [
    { title: 'Nais Pictures Showreel 2025', type: 'Showreel', src: 'projects/Nais%20Pictures%20Showreel%202025-compatible.webm', preferWebm: true, fallbackSrc: 'playback/Nais%20Pictures%20Showreel%202025.mp4' }
  ];
  let activePreview = 0;
  const liveVideo = document.createElement('video');
  liveVideo.className = 'hero-live-video';
  liveVideo.poster = 'projects/Nais%20Pictures%20Showreel%202025.jpg';
  liveVideo.muted = true;
  liveVideo.defaultMuted = true;
  liveVideo.loop = true;
  liveVideo.playsInline = true;
  liveVideo.setAttribute('muted', '');
  liveVideo.setAttribute('playsinline', '');
  liveVideo.preload = 'metadata';
  liveVideo.setAttribute('aria-hidden', 'true');
  heroPreview.prepend(liveVideo);
  let heroVisible = !('IntersectionObserver' in window);
  let previewOpen = false;
  const updateHeroPlayback = () => {
    if (!heroVisible || previewOpen || document.hidden) liveVideo.pause();
    else if (liveVideo.src) liveVideo.play().catch(() => {});
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      heroVisible = entries[0].isIntersecting;
      updateHeroPlayback();
    }).observe(heroPreview);
  }
  document.addEventListener('projectpreviewopen', () => { previewOpen = true; updateHeroPlayback(); });
  document.addEventListener('projectpreviewclose', () => { previewOpen = false; updateHeroPlayback(); });
  document.addEventListener('visibilitychange', updateHeroPlayback);
  liveVideo.addEventListener('error', () => {
    if (/\.webm$/i.test(liveVideo.src) && liveVideo.dataset.originalFallback !== 'true') {
      liveVideo.dataset.originalFallback = 'true';
      liveVideo.src = previews[activePreview].fallbackSrc || liveVideo.src.replace('/projects/', '/playback/').replace(/\.webm$/i, '.mp4');
      liveVideo.load();
      updateHeroPlayback();
    }
  });
  liveVideo.addEventListener('canplay', updateHeroPlayback);

  const setPreview = index => {
    activePreview = index;
    const item = previews[index];
    liveVideo.removeAttribute('data-original-fallback');
    liveVideo.src = item.src;
    liveVideo.load();
    updateHeroPlayback();
    heroPreviewTitle.textContent = item.title.toUpperCase();
  };

  const openPreview = () => {
    const item = previews[activePreview];
    window.openProjectPreview(item);
  };

  setPreview(0);
  if (previews.length > 1) window.setInterval(() => setPreview((activePreview + 1) % previews.length), 5500);
  heroPreview.addEventListener('click', openPreview);
}
