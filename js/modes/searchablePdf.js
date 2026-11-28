/* M3 · Scanned PDF → Searchable PDF  (F1) — P2: real OCR text layer.
   Pipeline: pdf.js rasterize each page → Tesseract OCR (local lib) →
   pdf-lib embeds the page image + an INVISIBLE, positioned text layer
   (from OCR word bounding boxes) so the PDF is searchable.
   Free: EN / ZH. Pro (advanced): 100+ packs. Zero outbound. */

import { recognize, getWorker, LANGS } from '../ocr.js';

async function loadPdfLibs() {
  if (window.pdfjsLib && window.PDFLib) return;
  await new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'lib/pdf.js'; s.onload = res;
    s.onerror = () => rej(new Error('pdf.js not found in lib/ (drop per tech_validation/lib/README.md)'));
    document.head.appendChild(s);
  });
  await new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'lib/pdf-lib.min.js'; s.onload = res;
    s.onerror = () => rej(new Error('pdf-lib not found in lib/'));
    document.head.appendChild(s);
  });
}

async function addOcrLayer(out, outPage, pageCanvas, lang) {
  const Tesseract = await getWorker(lang);
  const { data } = await Tesseract.recognize(pageCanvas);
  const font = await out.addStandardFont('Helvetica');
  const words = data.words || [];
  if (!words.length) return 0;
  const pxToX = 595 / pageCanvas.width;
  const pxToY = 842 / pageCanvas.height;
  for (const w of words) {
    if (!w.text || !w.text.trim()) continue;
    const x = w.bbox.x1 * pxToX;
    const y = 842 - w.bbox.y2 * pxToY;
    const size = Math.max(4, (w.bbox.y2 - w.bbox.y1) * pxToY * 0.9);
    outPage.drawText(w.text, { x, y, size, font, opacity: 0 });
  }
  return words.length;
}

export async function run(files, { onProgress, onResult, isPro, lang = 'eng' }) {
  const pdfFile = files.find((f) => /pdf/i.test(f.name) || f.type === 'application/pdf');
  if (!pdfFile) { onResult({ error: 'No PDF selected.' }); return; }

  try {
    onProgress(0.05, 'Loading PDF + OCR engines…');
    await loadPdfLibs();
    const pdfjs = window.pdfjsLib;
    const PDFDocument = window.PDFLib.PDFDocument;
    const src = await pdfjs.getDocument({ data: new Uint8Array(await pdfFile.arrayBuffer()) }).promise;
    const out = await PDFDocument.create();
    const rgb = window.PDFLib.PDFRGBColor;

    for (let n = 1; n <= src.numPages; n++) {
      const page = await src.getPage(n);
      const vp = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = vp.width; canvas.height = vp.height;
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;

      const outPage = out.addPage([595, 842]);
      const img = await out.embedPng(canvas.toDataURL('image/png'));
      outPage.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });

      const wordCount = await addOcrLayer(out, outPage, canvas, lang);
      onProgress(0.1 + ((n) / src.numPages) * 0.8, `Page ${n}/${src.numPages}: OCR + text layer…`);
      canvas.width = canvas.height = 0;
    }

    const bytes = await out.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    onResult({
      message: `Searchable PDF ready — ${src.numPages} pages, OCR text layer, 0 bytes uploaded.`,
      downloadUrl: url,
      downloadName: pdfFile.name.replace(/\.pdf$/i, '') + '-searchable.pdf',
    });
  } catch (e) {
    onResult({ error: e.message || 'Searchable-PDF build failed.' });
  }
}
