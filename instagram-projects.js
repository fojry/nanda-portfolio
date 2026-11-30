const instagramProjectGrid = document.querySelector('.project-grid');

function instagramProjectName(filePath) {
  const normalizedPath = filePath.toLowerCase().replace(/\.[^.]+$/, '');
  if (normalizedPath === 'peken banyumasan purbalingga/wirasaba 1 30 detik compressed') return 'Wirasaba';
  if (normalizedPath === 'peken banyumasan purbalingga/teaser motion') return 'Teaser Peken Banyumasan Motion';
  return filePath
    .split('/').pop()
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
}

function addInstagramProject(filePath, index) {
  const title = instagramProjectName(filePath);
  const extension = filePath.split('.').pop().toLowerCase();
  const sourceUrl = `projects/konten%20instagram/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const card = document.createElement('article');
  card.className = 'project-card dynamic-project';
  card.dataset.category = 'instagram-content';
  card.dataset.title = title;
  card.dataset.videoSrc = sourceUrl;
  card.dataset.type = 'Social Media Content';
  card.innerHTML = `
    <button class="project-visual project-video-visual" type="button" aria-label="${title}">
      <video class="slot-video" muted playsinline preload="none" aria-label="${title}"><source data-src="${sourceUrl}" type="video/${extension === 'webm' ? 'webm' : 'mp4'}"></video>
      <span class="slot-plus" aria-hidden="true">+</span><strong>${title}</strong><span class="slot-hint">SOCIAL MEDIA CONTENT<br>VIDEO</span>
    </button>
    <div class="project-info"><span>${String(index + 1).padStart(2, '0')} / SOCIAL MEDIA CONTENT</span><h3>${title}</h3><p>Social Media Content</p></div>`;
  instagramProjectGrid.appendChild(card);

  const video = card.querySelector('video');
  const visual = card.querySelector('.project-visual');
  if (/^north pizza group reels\.(mp4|webm)$/i.test(filePath)) {
    const posterPath = new URL(sourceUrl, document.baseURI).pathname.replace(/\.(mp4|webm)$/i, '.jpg');
    visual.style.backgroundImage = `url(${JSON.stringify(posterPath)})`;
    visual.style.backgroundSize = 'cover';
    visual.style.backgroundPosition = 'center';
    visual.dataset.thumbnailReady = 'true';
    video.style.display = 'none';
    return;
  }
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
    } else captureThumbnail();
  }, { once: true });
  const observer = new IntersectionObserver(([entry], instance) => {
    if (!entry.isIntersecting) return;
    const source = video.querySelector('source');
    source.src = source.dataset.src;
    source.removeAttribute('data-src');
    video.load();
    instance.disconnect();
  }, { rootMargin: '240px 0px' });
  observer.observe(card);

}

fetch('/api/projects/instagram-content')
  .then(response => response.ok ? response.json() : Promise.reject())
  .then(({ files }) => files.forEach((file, index) => addInstagramProject(file, index)));
