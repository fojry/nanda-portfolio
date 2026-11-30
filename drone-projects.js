const droneProjectGrid = document.querySelector('.project-grid');

function droneProjectName(filePath) {
  return filePath
    .split('/').pop()
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
}

function addDroneProject(filePath, index) {
  const title = droneProjectName(filePath);
  const extension = filePath.split('.').pop().toLowerCase();
  const sourceUrl = `projects/drone%20shot/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const card = document.createElement('article');
  card.className = 'project-card dynamic-project';
  card.dataset.category = 'drone-shot';
  card.dataset.title = title;
  card.dataset.videoSrc = sourceUrl;
  card.dataset.type = 'Drone Shot';
  card.innerHTML = `
    <button class="project-visual project-video-visual" type="button" aria-label="${title}">
      <video class="slot-video" muted playsinline preload="none" aria-label="${title}"><source data-src="${sourceUrl}" type="video/${extension === 'webm' ? 'webm' : 'mp4'}"></video>
      <span class="slot-plus" aria-hidden="true">+</span><strong>${title}</strong><span class="slot-hint">DRONE SHOT<br>VIDEO</span>
    </button>
    <div class="project-info"><span>${String(index + 1).padStart(2, '0')} / DRONE SHOT</span><h3>${title}</h3><p>Drone Shot</p></div>`;
  droneProjectGrid.appendChild(card);

  const video = card.querySelector('video');
  const visual = card.querySelector('.project-visual');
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

fetch('/api/projects/drone-shot')
  .then(response => response.ok ? response.json() : Promise.reject())
  .then(({ files }) => files.forEach((file, index) => addDroneProject(file, index)));
