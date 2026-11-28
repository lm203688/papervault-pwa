/* M4 · Batch conversion  (P1) — P3: parallel worker pool + JSZip combined output.
   Pro-gated (enforced in app.js via requirePro). Each queued file is routed to
   the matching mode module and processed by a bounded pool (default 2 workers,
   respecting browser memory limits). Results are bundled into one .zip.
   Zero outbound: all local; JSZip loads from lib/. */

import { isPro } from '../state.js';

const POOL_SIZE = 2;

async function ensureZip() {
  if (window.JSZip) return window.JSZip;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'lib/jszip.min.js'; s.onload = res;
    s.onerror = () => rej(new Error('JSZip not found in lib/ (drop it per tech_validation/lib/README.md)'));
    document.head.appendChild(s);
  });
  return window.JSZip;
}

async function route(file) {
  const pdf = /pdf/i.test(file.name) || file.type === 'application/pdf';
  if (pdf) return { mod: await import('./searchablePdf.js'), label: 'searchable-PDF' };
  if (/image\//.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name)) {
    return { mod: await import('./imageToPdf.js'), label: 'image-to-PDF' };
  }
  return null;
}

export async function run(files, { onProgress, onResult, isPro: pro }) {
  if (!pro) { onResult({ error: 'Batch is a Pro feature.' }); return; }
  if (files.length < 2) { onResult({ error: 'Batch needs 2+ files.' }); return; }

  const tasks = [];
  for (const f of files) {
    const r = await route(f);
    tasks.push({ file: f, route: r });
  }
  const supported = tasks.filter((t) => t.route);
  if (!supported.length) { onResult({ error: 'No supported files for batch (PDF/image).' }); return; }

  const JSZip = await ensureZip();
  const zip = new JSZip();
  const report = [];
  let done = 0;

  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    pool.push((async () => {
      while (true) {
        const idx = supported.findIndex((s) => !s._claimed);
        if (idx === -1) return;
        const item = supported[idx]; item._claimed = true;
        try {
          const captured = await new Promise((resolve) => {
            item.route.mod.run([item.file], {
              onProgress: () => {},
              onResult: (r) => resolve(r),
              isPro: pro,
            });
          });
          if (captured && captured.downloadUrl) {
            const bytes = await (await fetch(captured.downloadUrl)).arrayBuffer();
            zip.file(item.file.name + '.out', bytes);
          }
          report.push({ file: item.file.name, mode: item.route.label, ok: !captured?.error, note: captured?.message || '' });
        } catch (e) {
          report.push({ file: item.file.name, mode: item.route.label, ok: false, note: e.message });
        } finally {
          done++;
          onProgress(done / supported.length, `Batch: ${done}/${supported.length} processed…`);
        }
      }
    })());
  }
  await Promise.all(pool);

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(zipBlob);
  const okCount = report.filter((r) => r.ok).length;
  onResult({
    message: `Batch done — ${okCount}/${report.length} ok, combined ZIP (0 bytes uploaded).`,
    downloadUrl: url,
    downloadName: 'paper-vault-batch.zip',
  });
}
