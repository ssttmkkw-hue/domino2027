// Bundles the game into docs/ (the folder GitHub Pages serves): one script, one stylesheet, one page, one share image. No network requests at run time.
// usage: node build.mjs [https://your.site/path/]   (the site URL makes the share image address absolute, which WeChat needs)
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD || 'esbuild');
const site = (process.argv[2] || '').replace(/\/?$/, process.argv[2] ? '/' : '');
fs.mkdirSync('docs', { recursive: true });
await esbuild.build({ entryPoints: ['js/main.js'], bundle: true, minify: true, format: 'iife', target: ['es2018'], outfile: 'docs/app.js', legalComments: 'none', nodePaths: [process.env.NODE_PATH || 'node_modules'], logLevel: 'warning' });
fs.writeFileSync('docs/index.html', fs.readFileSync('index.html', 'utf8').replace(/%SITE%/g, site));
fs.copyFileSync('style.css', 'docs/style.css');
fs.copyFileSync('share.jpg', 'docs/share.jpg');
fs.writeFileSync('docs/.nojekyll', '');
for (const f of fs.readdirSync('docs')) console.log(f.padEnd(12), (fs.statSync(path.join('docs', f)).size / 1024).toFixed(0) + ' KB');
