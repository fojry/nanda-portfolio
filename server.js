const http = require('http');
const fs = require('fs');
const path = require('path');
const isDuplicateProject = require('./project-dedup.cjs');
const externalLinks = require('./project-links.js');

const port = 3000;
const root = __dirname;
const categoryFolders = {
  'event-documentation': 'dokumentasi event',
  'drone-shot': 'drone shot',
  'instagram-content': 'konten instagram',
  'short-film': 'film'
};
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

async function findVideos(directory, relativeDirectory = '') {
  const entries = await fs.promises.readdir(directory, { withFileTypes: true });
  const videos = [];
  for (const entry of entries) {
    const absoluteEntry = path.join(directory, entry.name);
    const relativeEntry = path.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) {
      videos.push(...await findVideos(absoluteEntry, relativeEntry));
    } else if (/\.(mp4|webm|ogg|mov)$/i.test(entry.name)) {
      if (isDuplicateProject(path.relative(path.join(root, 'projects'), absoluteEntry))) continue;
      const webmAlternative = absoluteEntry.replace(/\.mp4$/i, '.webm');
      if (/\.mp4$/i.test(entry.name) && fs.existsSync(webmAlternative)) continue;
      videos.push(relativeEntry.split(path.sep).join('/'));
    }
  }
  return videos;
}

const server = http.createServer(async (request, response) => {
  const requestedPath = decodeURIComponent(request.url.split('?')[0]);

  const categoryMatch = requestedPath.match(/^\/api\/projects\/(event-documentation|drone-shot|instagram-content|short-film)$/);
  if (categoryMatch) {
    try {
      const category = categoryMatch[1];
      const folder = categoryFolders[category];
      const directory = path.join(root, 'projects', folder);
      const files = await findVideos(directory);
      for (const key of Object.keys(externalLinks)) {
        const prefix = folder.toLowerCase() + '/';
        if (!key.startsWith(prefix)) continue;
        const linkedFile = key.slice(prefix.length) + '.webm';
        if (!files.some(file => file.toLowerCase() === linkedFile)) files.push(linkedFile);
      }
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' });
      response.end(JSON.stringify({ category, folder, files }));
    } catch (error) {
      response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ error: 'Unable to scan project folder' }));
    }
    return;
  }

  const relativePath = requestedPath === '/' ? '/index.html' : requestedPath;
  let filePath = path.resolve(root, `.${relativePath}`);
  // Only completed, quality-validated copies receive the final optimized name.
  // Preserve existing /playback URLs and retain the original as fallback.
  if (relativePath.startsWith('/playback/')) {
    const optimizedPath = path.resolve(root, 'optimized', `.${relativePath.slice('/playback'.length)}`);
    if (optimizedPath.startsWith(path.join(root, 'optimized') + path.sep) && fs.existsSync(optimizedPath)) filePath = optimizedPath;
  }

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }

    const fileSize = stats.size;
    const contentType = mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    const range = request.headers.range;

    if (range) {
      const match = range.match(/bytes=(\d*)-(\d*)/);
      const start = match && match[1] ? Number(match[1]) : 0;
      const end = Math.min(match && match[2] ? Number(match[2]) : fileSize - 1, fileSize - 1);
      if (start >= fileSize || start > end) {
        response.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        response.end();
        return;
      }
      response.writeHead(206, {
        'Content-Type': contentType,
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Cache-Control': 'no-cache'
      });
      fs.createReadStream(filePath, { start, end }).pipe(response);
      return;
    }

    response.writeHead(200, {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Length': fileSize,
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(response);
  });
});

server.listen(port, () => {
  console.log(`Portfolio preview running at http://localhost:${port}`);
});
