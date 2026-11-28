/* M1 · Image(s) → PDF  (F3)
   P1: real implementation using jsPDF (local lib). One page per image. */

async function ensureLib() {
  if (window.jspdf) return window.jspdf;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'lib/jspdf.umd.min.js';
    s.onload = res; s.onerror = () => rej(new Error('jsPDF not found in lib/ (drop it per tech_validation/lib/README.md)'));
    document.head.appendChild(s);
  });
  return window.jspdf;
}

export async function run(files, { onProgress, onResult }) {
  const imgs = files.filter((f) => /image\//.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name));
  if (!imgs.length) { onResult({ error: 'No image files selected.' }); return; }
  const jsPDF = await ensureLib().then((j) => j.jsPDF);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  for (let i = 0; i < imgs.length; i++) {
    if (i > 0) doc.addPage();
    const img = await new Promise((res) => {
      const el = new Image();
      el.onload = () => res(el);
      el.src = URL.createObjectURL(imgs[i]);
    });
    const ratio = Math.min(595 / img.width, 842 / img.height);
    const w = img.width * ratio, h = img.height * ratio;
    doc.addImage(img, 'PNG', (595 - w) / 2, (842 - h) / 2, w, h);
    onProgress((i + 1) / imgs.length, `Adding page ${i + 1} of ${imgs.length}…`);
  }

  const outBytes = doc.output('arraybuffer');
  const url = URL.createObjectURL(new Blob([outBytes], { type: 'application/pdf' }));
  onResult({ message: `${imgs.length}-page PDF ready (0 bytes uploaded).`, downloadUrl: url, downloadName: 'paper-vault-images.pdf' });
}
