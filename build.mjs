// Bundles src/app.js (+ three.js, lil-gui) into self-contained pages:
//   index.html  – desktop version with the full control panel
//   mobile.html – phone version (random designs, touch gestures)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';

const result = await build({
  entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', write: false,
});
const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
for (const [tpl, out] of [['src/template.html', 'index.html'], ['src/template-mobile.html', 'mobile.html']]) {
  const html = readFileSync(tpl, 'utf8').replace('/*BUNDLE*/', () => js);
  writeFileSync(out, html);
  console.log(`${out} written (${(html.length / 1024).toFixed(0)} kB)`);
}

// public phone repo (Spiral-Torus-Pocket) checked out next to this one
if (existsSync('../spiral-torus-pocket/.git')) {
  copyFileSync('mobile.html', '../spiral-torus-pocket/index.html');
  console.log('copied mobile.html -> ../spiral-torus-pocket/index.html (commit & push there to publish)');
}
