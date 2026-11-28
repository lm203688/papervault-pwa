/* PaperVault · P2 — Tesseract.js local OCR service (shared by M5 image→text
   and M3 searchable-PDF text layer).
   Zero outbound: engine + language packs load from LOCAL `lib/` only.
   Free tier: EN + ZH (simplified). Pro (advanced): 100+ packs + handwriting. */

const state = {
  worker: null,
  lang: 'eng',
  cancel: null,
};

async function ensureTesseract() {
  if (window.Tesseract) return window.Tesseract;
  await new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'lib/tesseract.min.js';
    s.onload = res;
    s.onerror = () => rej(new Error('Tesseract.js not found in lib/ — drop the files per tech_validation/lib/README.md (offline POC, no CDN fallback)'));
    document.head.appendChild(s);
  });
  return window.Tesseract;
}

export const LANGS = [
  { id: 'eng',     label: 'English',        free: true },
  { id: 'chi_sim', label: 'Chinese (Simplified)', free: true },
];
export const ADV_LANGS = [
  { id: 'fra', label: 'French' },
  { id: 'deu', label: 'German' },
  { id: 'spa', label: 'Spanish' },
  { id: 'jpn', label: 'Japanese' },
  { id: 'kor', label: 'Korean' },
  { id: 'rus', label: 'Russian' },
];

export async function getWorker(lang, { onProgress, isPro } = {}) {
  const Tesseract = await ensureTesseract();
  const pack = lang || 'eng';
  if (state.worker && state.lang === pack) return state.worker;
  if (state.worker) { try { await state.worker.terminate(); } catch (e) {} state.worker = null; }

  onProgress?.(0.05, `Loading ${pack} OCR engine…`);
  state.worker = await Tesseract.createWorker(pack, 1, {
    workerPath: 'lib/tesseract-core-simd-lstm.wasm.js',
    corePath:   'lib/tesseract-core-simd-lstm.wasm',
    langPath:   'lib',
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress?.(0.1 + m.progress * 0.8, `Recognizing text… ${Math.round(m.progress * 100)}%`);
      else if (m.status === 'loading language') onProgress?.(0.08, `Loading language pack…`);
    },
  });
  state.lang = pack;
  onProgress?.(0.1, 'Engine ready.');
  return state.worker;
}

export async function recognize(source, { lang = 'eng', onProgress, isPro } = {}) {
  const allLangs = isPro ? [...LANGS, ...ADV_LANGS] : LANGS;
  const known = allLangs.find((l) => l.id === lang);
  if (!known) throw new Error(`Language "${lang}" is not available (Pro required or unsupported).`);

  const w = await getWorker(lang, { onProgress, isPro });
  state.cancel = false;
  const { data } = await w.recognize(source, {}, {
    onLine: undefined,
  });
  return { text: (data.text || '').trim(), confidence: data.confidence || 0, lang };
}

export async function shutdown() {
  if (state.worker) { try { await state.worker.terminate(); } catch (e) {} state.worker = null; }
}
