// Bundles src/app.js (+ three.js, lil-gui) into one self-contained index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const result = await build({
  entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', write: false,
});
const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync('src/template.html', 'utf8').replace('/*BUNDLE*/', () => js);
writeFileSync('index.html', html);
console.log(`index.html written (${(html.length / 1024).toFixed(0)} kB)`);
