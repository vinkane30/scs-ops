// Packs the app into one self-contained file: dist/scs-ops.html
// (works when opened straight from a phone or computer, no server needed).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const r = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
let html = r('./index.html');
const icon = 'data:image/svg+xml;base64,' + Buffer.from(r('./icon.svg')).toString('base64');
html = html.replace('<link rel="manifest" href="manifest.webmanifest">\n', '')
  .replace(/(href|src)="(icons\/[\w-]+\.png)"/g, (m, a, f) => `${a}="data:image/png;base64,${readFileSync(new URL('./' + f, import.meta.url)).toString('base64')}"`)
  .replace(/href="icon.svg"/g, `href="${icon}"`).replace('src="icon.svg"', `src="${icon}"`)
  .replace('<link rel="stylesheet" href="app.css">', () => `<style>\n${r('./app.css')}\n</style>`);
for (const f of ['vendor/jspdf.umd.min.js', 'i18n.js', 'defaults.js', 'pdf.js', 'demo.js', 'app.js']) {
  html = html.replace(`<script src="${f}"></script>`, () => `<script>\n${r('./' + f).replace(/<\/script/gi, '<\\/script')}\n</script>`);
}
mkdirSync(new URL('./dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('./dist/scs-ops.html', import.meta.url), html);
console.log('dist/scs-ops.html', (html.length / 1024).toFixed(0) + ' KB');
