/* M5 · Image → Text (basic OCR)  (F2) — P2: real Tesseract.js local OCR.
   Free: EN + ZH (simplified). Pro (advanced): 100+ packs. Zero outbound —
   engine + packs load from local lib/. */

import { getWorker, recognize, LANGS, ADV_LANGS, shutdown } from '../ocr.js';

export async function run(files, { onProgress, onResult, isPro, lang = 'eng' }) {
  const img = files.find((f) => /image\//.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name));
  if (!img) { onResult({ error: 'No image selected.' }); return; }

  try {
    onProgress(0.05, `Loading ${lang} OCR engine…`);
    const { text, confidence } = await recognize(URL.createObjectURL(img), { lang, onProgress, isPro });
    if (!text) {
      onResult({ message: 'No text detected in this image (low contrast or no lettering?).' });
      return;
    }
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    onResult({
      message: `Text extracted — ${text.length} chars, ${confidence ? confidence + '%' : ''} confidence (0 bytes uploaded).`,
      downloadUrl: url,
      downloadName: img.name.replace(/\.[^.]+$/, '') + '.txt',
    });
  } catch (e) {
    onResult({ error: e.message || 'OCR failed.' });
  }
}
