// Bundles the game into docs/ (the folder GitHub Pages serves). No requests to other sites at run time.
// usage: node build.mjs [https://your.site/path/]   (the site URL makes the share image address absolute, which WeChat needs)
// The physics engine's WebAssembly is taken out of the script and written as docs/rapier.wasm: as a binary file it is
// about 210 KB smaller on the wire than as text inside the script, and it downloads beside the script, not after it.
// EMBED=1 keeps it inside the script (one file less, for hosts where the page cannot fetch its own files).
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD || 'esbuild');
const site = (process.argv[2] || '').replace(/\/?$/, process.argv[2] ? '/' : ''), embed = !!process.env.EMBED;
fs.mkdirSync('docs', { recursive: true });
let wasm = null;
const splitWasm = {
  name: 'split-wasm',
  setup(b) {
    b.onLoad({ filter: /rapier\.es\.js$/ }, async a => {
      const src = await fs.promises.readFile(a.path, 'utf8'), re = /\w+\.toByteArray\("([A-Za-z0-9+/=]{100000,})"\)\.buffer/, m = re.exec(src);
      if (!m) throw new Error('the WebAssembly literal was not found in ' + a.path);
      wasm = Buffer.from(m[1], 'base64');
      return { contents: src.replace(re, '(yield globalThis.__rapierWasm)'), loader: 'js' };   // a promise of the bytes, set by the page
    });
  },
};
await esbuild.build({ entryPoints: ['js/main.js'], bundle: true, minify: true, format: 'iife', target: ['es2018'], outfile: 'docs/app.js', legalComments: 'none', nodePaths: [process.env.NODE_PATH || 'node_modules'], logLevel: 'warning', plugins: embed ? [] : [splitWasm] });
if (!embed) fs.writeFileSync('docs/rapier.wasm', wasm); else fs.rmSync('docs/rapier.wasm', { force: true });
const js = fs.statSync('docs/app.js').size;
// the page: the loading screen's still is inlined so that it is on screen with the very first response
const poster = `<style>.loading{background-image:url(data:image/jpeg;base64,${fs.readFileSync('poster.jpg').toString('base64')})}</style>`;
const loader = embed ? '<script src="app.js"></script>' : `<script>
// the game script and the physics engine download side by side; the loading screen shows how far along both are
(function () {
  var SIZE = [${wasm.length}, ${js}], got = [0, 0], msg = document.getElementById('loadMsg');
  function show() { if (msg) msg.textContent = Math.min(99, Math.floor((got[0] + got[1]) / (SIZE[0] + SIZE[1]) * 100)) + '%'; }
  function pull(url, i, tries) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      if (!r.body || !r.body.getReader) return r.arrayBuffer();
      var rd = r.body.getReader(), parts = [], n = 0;
      return (function step() {
        return rd.read().then(function (c) {
          if (c.done) { var out = new Uint8Array(n), o = 0; parts.forEach(function (p) { out.set(p, o); o += p.length; }); return out.buffer; }
          parts.push(c.value); n += c.value.length; got[i] = n; show(); return step();
        });
      })();
    }).then(function (b) { got[i] = SIZE[i]; show(); return b; }, function (e) { if (tries > 0) return pull(url, i, tries - 1); throw e; });
  }
  function tag() { var s = document.createElement('script'); s.src = 'app.js'; document.body.appendChild(s); }
  if (!window.fetch) { tag(); return; }
  window.__rapierWasm = pull('rapier.wasm', 0, 2);
  window.__rapierWasm.catch(function () {});   // the game reports it when it starts
  if (!window.TextDecoder) { tag(); return; }
  pull('app.js', 1, 1).then(function (b) { var s = document.createElement('script'); s.text = new TextDecoder().decode(b); document.body.appendChild(s); }, tag);
})();
</script>`;
fs.writeFileSync('docs/index.html', fs.readFileSync('index.html', 'utf8').replace(/%SITE%/g, site).replace('<!--POSTER-->', poster).replace('<!--LOADER-->', loader));
fs.copyFileSync('style.css', 'docs/style.css');
fs.copyFileSync('share.jpg', 'docs/share.jpg');
fs.writeFileSync('docs/.nojekyll', '');
for (const f of fs.readdirSync('docs')) console.log(f.padEnd(12), (fs.statSync(path.join('docs', f)).size / 1024).toFixed(0) + ' KB');
