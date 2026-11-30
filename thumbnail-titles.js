// Style only overlay headings. Media, poster images, and playback are untouched.
(() => {
  const styleTitle = title => {
    if (title.dataset.duotoneTitle || title.querySelector('i, em')) return;
    const words = title.textContent.trim().split(/\s+/);
    if (!words.length || !words[0]) return;
    title.dataset.duotoneTitle = 'true';
    title.classList.add('thumbnail-duotone-title');
    const accent = document.createElement('i');
    if (words.length === 1) {
      accent.textContent = words[0];
      title.replaceChildren(accent);
      return;
    }
    const halfway = words.join(' ').length / 2;
    let split = 1;
    let nearest = Infinity;
    for (let index = 1; index < words.length; index++) {
      const distance = Math.abs(words.slice(0, index).join(' ').length - halfway);
      if (distance < nearest) { nearest = distance; split = index; }
    }
    accent.textContent = words.slice(split).join(' ');
    title.replaceChildren(document.createTextNode(words.slice(0, split).join(' ')), document.createElement('br'), accent);
  };
  const scan = element => {
    if (element.matches?.('.project-visual strong')) styleTitle(element);
    element.querySelectorAll?.('.project-visual strong').forEach(styleTitle);
  };
  scan(document);
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType === 1) scan(node);
    }
  }).observe(document.body, {childList:true, subtree:true});
})();
