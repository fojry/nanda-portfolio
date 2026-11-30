const eventProjectGrid = document.querySelector('.project-grid');

function projectName(filePath) {
  const fileName = filePath.split('/').pop().replace(/\.[^.]+$/, '');
  const formattedName = fileName.replace(/[-_]+/g, ' ').replace(/\b\w/g, character => character.toUpperCase());
  if (filePath.toLowerCase().includes('tjilatjap international film festival/') && formattedName === 'Recap Day 1') return 'Tjilatjap International Festival Recap Day 1';
  if (formattedName === 'H 3') return 'Artenative Motion';
  if (filePath.toLowerCase().replace(/\.[^.]+$/, '') === 'fridays 4.0/after movie final banget' || formattedName.toLowerCase() === 'aftermovie final bamget') return 'After Movie Fridays';
  if (formattedName.toLowerCase() === 'teaser finall') return 'Fridays 4.0 Teaser';
  if (formattedName === 'After Movie') return 'After Movie Inul Vitza Family';
  if (formattedName === '3 2') return 'After Movie Artenative';
  if (formattedName.startsWith('COMING SOON HALO TEMAN TEMAN')) return 'Artenative Teaser';
  if (formattedName === 'Bu Linda') return 'Interview Dosen Buka Ruang [1]';
  if (formattedName === 'Pak Adit') return 'Interview Dosen Buka Ruang [2]';
  if (formattedName === 'After Movie 1') return 'Gema Fest 2023';
  if (formattedName === 'After Movie 2') return 'Disphoria 2023';
  if (formattedName === 'Final') return 'Scooter Land - Moeda Moedi';
  if (formattedName === 'Opening 1') return 'Motion Buka Ruang';
  if (formattedName === 'Recap Day 1') return 'Rekarya Recap Day 1';
  if (formattedName === 'Recap Day 2') return 'Rekarya Recap Day 2';
  if (formattedName === 'Recap Day 3') return 'Rekarya Recap Day 3';
  if (formattedName === 'D DAY 1') return 'Sekapur Sirih Day 1 Motion';
  if (formattedName === 'DAY 2 1') return 'Sekapur Sirih Day 2';
  if (formattedName === 'Recap Day 1 1') return 'Recap Sekapur Sirih';
  if (formattedName === 'Day 2') return 'Tjilatjap International Festival Recap';
  if (formattedName === 'Official After Movie') return 'Tjilatjap International Festival After Movie';
  if (formattedName === 'Video Recap') return 'Bikin Ngabuburit Anti Gabut With Infinix AI Workshop';
  return formattedName;
}

function addEventProject(filePath, index) {
  const title = projectName(filePath);
  const extension = filePath.split('.').pop().toLowerCase();
  const sourceUrl = `projects/dokumentasi%20event/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const externalKey = `dokumentasi event/${filePath}`.replace(/\.[^.]+$/, '').toLowerCase();
  const externalUrl = window.projectExternalLinks?.[externalKey];
  const visualTag = externalUrl ? 'a' : 'button';
  const card = document.createElement('article');
  card.className = 'project-card dynamic-project';
  card.dataset.category = 'event-documentation';
  card.dataset.title = title;
  card.dataset.videoSrc = sourceUrl;
  card.dataset.type = 'Event Documentation';
  card.innerHTML = `
    <${visualTag} class="project-visual project-video-visual" ${externalUrl ? `href="${externalUrl}" target="_blank" rel="noopener noreferrer"` : 'type="button"'} aria-label="${title}">
      <video class="slot-video lazy-video" muted playsinline preload="none" aria-label="${title}">
        <source data-src="${sourceUrl}" type="video/${extension === 'webm' ? 'webm' : 'mp4'}">
      </video>
      <span class="slot-plus" aria-hidden="true">+</span><strong>${title}</strong><span class="slot-hint">EVENT DOCUMENTATION<br>VIDEO</span>
    </${visualTag}>
    <div class="project-info"><span>${String(index + 1).padStart(2, '0')} / EVENT DOCUMENTATION</span><h3>${title}</h3><p>Event Documentation</p></div>`;
  eventProjectGrid.appendChild(card);
  const video = card.querySelector('video');
  const visual = card.querySelector('.project-visual');
  if (externalUrl) {
    const posterPath = new URL(sourceUrl, document.baseURI).pathname.replace(/\.[^.]+$/, '.jpg');
    visual.style.backgroundImage = `url(${JSON.stringify(posterPath)})`;
    visual.style.backgroundSize = 'cover';
    visual.style.backgroundPosition = 'center';
    visual.dataset.thumbnailReady = 'true';
    video.style.display = 'none';
    return card;
  }
  const makeThumbnail = () => {
    if (visual.dataset.thumbnailReady === 'true') return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 360;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    visual.style.backgroundImage = `url(${canvas.toDataURL('image/jpeg', 0.82)})`;
    visual.style.backgroundSize = 'cover';
    visual.style.backgroundPosition = 'center';
    video.pause();
    video.style.display = 'none';
    visual.dataset.thumbnailReady = 'true';
  };
  video.addEventListener('loadeddata', () => {
    const thumbnailTime = Math.min(8, Math.max(2, (video.duration || 10) * .12));
    if (Number.isFinite(video.duration) && video.duration > thumbnailTime) {
      video.addEventListener('seeked', makeThumbnail, { once: true });
      video.currentTime = thumbnailTime;
    } else {
      makeThumbnail();
    }
  }, { once: true });
  if ('IntersectionObserver' in window) {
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
  return card;
}

const visibleEventVideos = [
  'after movie paragon x mts pakis.mp4',
  'after movie.mp4',
  'draft 1.mp4',
  'innovillage - siritedah.mp4',
  'opening telcomica voice - Copy.mp4',
  'opening telcomica voice.mp4',
  'pengmas nanas pine final - Copy.mp4',
  'pengmas nanas pine final.mp4',
  'trah kasepuhan bonokeling.mp4'
];

function renderEventVideos(files) {
  const uniqueFiles = files; // Content-verified duplicates are removed by the catalog.
  uniqueFiles.forEach((file, index) => addEventProject(file, index));
}

fetch('/api/projects/event-documentation')
  .then(response => {
    if (!response.ok) throw new Error('Event API unavailable');
    return response.json();
  })
  .then(({ files }) => renderEventVideos(files))
  .catch(() => renderEventVideos(visibleEventVideos));
