const path = require('node:path');
const fs = require('node:fs');
const reportPath = path.join(__dirname, 'project-duplicates.json');
const excluded = new Set((fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')).duplicates : [])
  .map(item => item.exclude.replace(/\.[^.]+$/, '').toLowerCase()));
module.exports = relative => excluded.has(relative.split(path.sep).join('/').replace(/\.[^.]+$/, '').toLowerCase());
