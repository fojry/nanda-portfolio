const shortFilmProjectGrid = document.querySelector('.project-grid');

function shortFilmName(filePath) {
  return filePath.split('/').pop().replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, character => character.toUpperCase());
}

function addShortFilm(filePath, index) {
  const title = shortFilmName(filePath);
  const extension = filePath.split('.').pop().toLowerCase();
  const sourceUrl = `projects/film/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const externalKey = `film/${filePath}`.replace(/\.[^.]+$/, '').toLowerCase();
  const externalUrl = window.projectExternalLinks?.[externalKey];
  const visualTag = externalUrl ? 'a' : 'button';
  const card = document.createElement('article');
  card.className = 'project-card dynamic-project';
  card.dataset.category = 'short-film';
  card.dataset.title = title;
  card.dataset.videoSrc = sourceUrl;
  card.dataset.type = 'Short Film';
  card.innerHTML = `<${visualTag} class="project-visual project-video-visual" ${externalUrl ? `href="${externalUrl}" target="_blank" rel="noopener noreferrer"` : 'type="button"'} aria-label="${title}"><video class="slot-video" muted playsinline preload="none"><source data-src="${sourceUrl}" type="video/${extension === 'webm' ? 'webm' : 'mp4'}"></video><span class="slot-plus" aria-hidden="true">+</span><strong>${title}</strong><span class="slot-hint">SHORT FILM<br>VIDEO</span></${visualTag}><div class="project-info"><span>${String(index + 1).padStart(2, '0')} / SHORT FILM</span><h3>${title}</h3><p>Short Film</p></div>`;
  shortFilmProjectGrid.appendChild(card);
  const video = card.querySelector('video');
  const visual = card.querySelector('.project-visual');
  if (externalUrl) {
    const posterPath = new URL(sourceUrl, document.baseURI).pathname.replace(/\.[^.]+$/, '.jpg');
    visual.style.backgroundImage = `url(${JSON.stringify(posterPath)})`;
    visual.style.backgroundSize = 'cover';
    visual.style.backgroundPosition = 'center';
    visual.dataset.thumbnailReady = 'true';
    video.style.display = 'none';
    return;
  }
  const capture = () => {
    if (visual.dataset.thumbnailReady === 'true') return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    visual.style.backgroundImage = `url(${canvas.toDataURL('image/jpeg', .82)})`;
    visual.style.backgroundSize = 'cover';
    visual.style.backgroundPosition = 'center';
    visual.dataset.thumbnailReady = 'true';
    video.pause();
    video.style.display = 'none';
  };
  video.addEventListener('loadeddata', () => {
    const at = Math.min(8, Math.max(2, (video.duration || 10) * .12));
    if (Number.isFinite(video.duration) && video.duration > at) {
      video.addEventListener('seeked', capture, { once: true });
      video.currentTime = at;
    } else capture();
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

fetch('/api/projects/short-film').then(response => response.ok ? response.json() : Promise.reject()).then(({ files }) => files.forEach((file, index) => addShortFilm(file, index)));
