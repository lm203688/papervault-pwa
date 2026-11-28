/* M2 · PDF → Images  (pdf.js rasterize)
   P1: rasterize each page to PNG at 2× via pdf.js (local lib). */

async function ensureLib() {
  if (window.pdfjsLib) return window.pdfjsLib;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'lib/pdf.js'; s.onload = res;
    s.onerror = () => rej(new Error('pdf.js not found in lib/ (drop it per tech_validation/lib/README.md)'));
    document.head.appendChild(s);
  });
  await new Promise((res) => {
    const w = document.createElement('script');
    w.src = 'lib/pdf.worker.min.js'; w.onload = res; w.onerror = res;
    document.head.appendChild(w);
  });
  return window.pdfjsLib;
}

export async function run(files, { onProgress, onResult }) {
  const pdfFile = files.find((f) => /pdf/i.test(f.name) || f.type === 'application/pdf');
  if (!pdfFile) { onResult({ error: 'No PDF selected.' }); return; }
  const pdfjs = await ensureLib();
  const bytes = new Uint8Array(await pdfFile.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data: bytes }).promise;

  const links = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const vp = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    const blob = await new Promise((r) => canvas.toBlob((b) => r(b), 'image/png'));
    links.push({ name: `page-${String(n).padStart(3, '0')}.png`, url: URL.createObjectURL(blob) });
    onProgress(n / pdf.numPages, `Rasterizing page ${n} of ${pdf.numPages}…`);
  }
  onResult({
    message: `${pdf.numPages} page images ready (0 bytes uploaded).`,
    downloadUrl: links[0]?.url,
    downloadName: links[0]?.name,
  });
}
