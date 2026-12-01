const projectModal = document.querySelector('.project-modal');
const projectModalVideo = document.querySelector('.modal-video');
const projectModalDescription = document.querySelector('.modal-description');
let alternateModalSource = '';

// Discourage ordinary saving without interfering with play, seeking, or audio.
document.addEventListener('contextmenu', event => {
  if (event.target.closest('video')) event.preventDefault();
});
document.addEventListener('dragstart', event => {
  if (event.target.closest('video')) event.preventDefault();
});

// These copies keep the original video stream and use MP3 audio, which also
// works in the embedded preview browser where AAC/Opus are unavailable.
window.openProjectPreview = ({ title, type, src, preferWebm = false, fallbackSrc = '' }) => {
  projectModalVideo.pause();
  projectModalVideo.removeAttribute('src');
  projectModalVideo.load();
  projectModalVideo.classList.toggle('is-visible', Boolean(src));
  document.querySelector('.modal-title').textContent = title || '';
  document.querySelector('.modal-type').textContent = type || '';
  projectModalDescription.textContent = src
    ? 'Putar video untuk melihat preview project ini.'
    : 'Preview video belum tersedia untuk project ini.';
  alternateModalSource = '';

  if (!projectModal.open) projectModal.showModal();
  document.dispatchEvent(new Event('projectpreviewopen'));
  if (!src) return;

  const sourceUrl = new URL(src, document.baseURI);
  const localBuild = sourceUrl.pathname.includes('/dist/projects/') && ['localhost', '127.0.0.1'].includes(location.hostname);
  const preferred = localBuild || (!preferWebm && sourceUrl.pathname.includes('/projects/'))
    ? sourceUrl.href.replace(localBuild ? '/dist/projects/' : '/projects/', '/playback/').replace(/\.(mp4|mov|m4v|webm)(?=[?#]|$)/i, '.mp4')
    : src;
  if (preferred !== src) alternateModalSource = src.replace(/\.webm(?=[?#]|$)/i, '.mp4');
  if (fallbackSrc && preferred === src) alternateModalSource = fallbackSrc;
  projectModalVideo.muted = false;
  projectModalVideo.defaultMuted = false;
  projectModalVideo.removeAttribute('muted');
  projectModalVideo.volume = 1;
  projectModalVideo.src = preferred;
  projectModalVideo.load();
  // Called directly from the user's click, so browsers can allow sound.
  projectModalVideo.play().catch(() => {
    if (projectModal.open && projectModalVideo.paused && !alternateModalSource) projectModalDescription.textContent = 'Tekan tombol play untuk memutar video dengan suara.';
  });
};

projectModalVideo.addEventListener('error', () => {
  if (alternateModalSource) {
    const fallback = alternateModalSource;
    alternateModalSource = '';
    projectModalVideo.src = fallback;
    projectModalVideo.load();
    projectModalVideo.play().catch(() => {
      projectModalDescription.textContent = 'Tekan tombol play untuk memutar video dengan suara.';
    });
  } else if (projectModal.open && projectModalVideo.getAttribute('src')) {
    projectModalDescription.textContent = 'Video belum dapat diputar di browser ini.';
  }
});

document.querySelector('.project-grid').addEventListener('click', event => {
  const visual = event.target.closest('.project-visual');
  if (!visual) return;
  if (visual.matches('a[href]')) return; // External projects use native links.
  const card = visual.closest('.project-card');
  const source = card.querySelector('video source');
  if (card.dataset.title === 'Ruang Aman Bersama') {
    window.openProjectPreview({ title: card.dataset.title, type: card.dataset.type,
      src: source.dataset.src || source.getAttribute('src'), preferWebm: true,
      fallbackSrc: 'playback/Ruang%20Aman%20Bersama.mp4' });
    return;
  }
  window.openProjectPreview({
    title: card.dataset.title,
    type: card.dataset.type,
    src: card.dataset.videoSrc || (source && (source.dataset.src || source.getAttribute('src')))
  });
});

projectModal.addEventListener('close', () => {
  // A queued close event from the previous preview must not clear a new one.
  if (projectModal.open) return;
  alternateModalSource = '';
  projectModalVideo.pause();
  projectModalVideo.removeAttribute('src');
  projectModalVideo.load();
  projectModalVideo.classList.remove('is-visible');
  document.dispatchEvent(new Event('projectpreviewclose'));
});
