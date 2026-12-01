// Load project videos only when their cards enter the viewport.
const lazyVideos = document.querySelectorAll('.lazy-video');
const setVideoPoster = video => {
  if (video.poster) return;
  const source = video.querySelector('source');
  const url = source && (source.dataset.src || source.src);
  if (url && /\.webm(?:[?#].*)?$/i.test(url)) {
    video.poster = url.replace(/\.webm(?=[?#]|$)/i, '.jpg');
  }
};
const attachVideoFallback = video => {
  if (video.dataset.fallbackBound === 'true') return;
  video.dataset.fallbackBound = 'true';
  setVideoPoster(video);
  video.addEventListener('error', () => {
    const source = video.querySelector('source');
    const current = source && (source.src || source.getAttribute('src'));
    if (!source || !current || !/\.webm(?:[?#].*)?$/i.test(current) || video.dataset.originalFallback === 'true') return;
    video.dataset.originalFallback = 'true';
    source.src = current.replace(/\.webm(?=[?#]|$)/i, '.mp4');
    source.type = 'video/mp4';
    video.load();
  });
};

document.querySelectorAll('video').forEach(attachVideoFallback);
new MutationObserver(mutations => {
  mutations.forEach(mutation => mutation.addedNodes.forEach(node => {
    if (node.nodeType !== 1) return;
    if (node.matches?.('video')) attachVideoFallback(node);
    node.querySelectorAll?.('video').forEach(attachVideoFallback);
  }));
}).observe(document.body, { childList: true, subtree: true });

const loadVideo = video => {
  // Cards with an existing image do not need to download video frames.
  if (video.closest('.project-visual')?.dataset.thumbnailReady === 'true') return;
  setVideoPoster(video);
  video.querySelectorAll('source[data-src]').forEach(source => {
    source.src = source.dataset.src;
    source.removeAttribute('data-src');
  });
  const visual = video.closest('.project-visual');
  if (visual && !video.dataset.thumbnailBound) {
    video.dataset.thumbnailBound = 'true';
    const captureThumbnail = () => {
      if (visual.dataset.thumbnailReady === 'true') return;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      visual.style.backgroundImage = `url(${canvas.toDataURL('image/jpeg', 0.82)})`;
      visual.style.backgroundSize = 'cover';
      visual.style.backgroundPosition = 'center';
      visual.dataset.thumbnailReady = 'true';
      video.pause();
      video.style.display = 'none';
    };
    video.addEventListener('loadeddata', () => {
      const thumbnailTime = Math.min(8, Math.max(2, (video.duration || 10) * .12));
      if (Number.isFinite(video.duration) && video.duration > thumbnailTime) {
        video.addEventListener('seeked', captureThumbnail, { once: true });
        video.currentTime = thumbnailTime;
      } else {
        captureThumbnail();
      }
    }, { once: true });
  }
  video.load();
};

document.querySelectorAll('video').forEach(video => {
  video.addEventListener('error', () => {
    const visual = video.closest('.project-visual');
    if (visual) {
      visual.classList.add('video-load-error');
      visual.dataset.videoError = 'true';
    }
  }, { once: true });
});

if ('IntersectionObserver' in window) {
  const videoObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        loadVideo(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '240px 0px' });
  lazyVideos.forEach(video => videoObserver.observe(video));
} else {
  lazyVideos.forEach(loadVideo);
}
