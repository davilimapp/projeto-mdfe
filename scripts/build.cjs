const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(path.join(root, 'emissor-mdfe-versao103.html'), path.join(output, 'index.html'));
console.log('Página publicada em dist/index.html');
