/* PaperVault · app shell — mode routing, drop zone, file handling, Pro gate.
   P1 skeletons: each mode delegates to js/modes/<name>.js.
   Zero-outbound: no network in the shell; only Pro license verify (P3) and
   Phase-2 user AI-key fetch would ever touch the network. */

import { isPro, requirePro, buyoutLink } from './state.js';
import { verifyLicense, openCheckout, configureCheckout } from './license.js';

const $ = (id) => document.getElementById(id);
let currentFiles = [];

function handleFiles(fileList) {
  currentFiles = Array.from(fileList);
  if (!currentFiles.length) return;
  $('drop-zone').hidden = true;
  $('modes').hidden = false;
  $('mode-file-name').textContent = currentFiles.map((f) => f.name).join(', ');
  $('mode-caption-count').textContent = currentFiles.length;
  enableModesByType();
}

function enableModesByType() {
  const has = (re) => currentFiles.some((f) => re.test(f.type) || re.test(f.name.toLowerCase()));
  const img   = has(/image\/|\.png$|\.jpe?g$|\.webp$/);
  const pdf   = has(/application\/pdf|\.pdf$/);
  setEnabled('imageToPdf', img && currentFiles.filter(isImage).length > 0);
  setEnabled('pdfToImages', pdf);
  setEnabled('searchablePdf', pdf);
  setEnabled('ocrText', img);
  const batchEl = card('batch');
  setEnabled('batch', isPro() && currentFiles.length > 1);
  if (!isPro()) {
    out('batch').textContent = 'Batch is a Pro feature. Unlock for $9 (one-time).';
  }
}

const isImage = (f) => /image\//.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name);
const card = (m) => document.querySelector(`.mode-card[data-mode="${m}"]`);
const out = (m) => document.querySelector(`output[data-result="${m}"]`);
function setEnabled(m, on) {
  const btn = card(m)?.querySelector('.btn-run');
  if (btn) btn.disabled = !on;
}

const dz = $('drop-zone');
['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
dz.addEventListener('drop', (e) => handleFiles(e.dataTransfer.files));
$('file-input').addEventListener('change', (e) => handleFiles(e.target.files));

const runHandlers = {};
async function ensureMode(name) {
  if (!runHandlers[name]) {
    const mod = await import(`./modes/${name}.js`);
    runHandlers[name] = mod;
  }
  return runHandlers[name];
}

document.querySelectorAll('.btn-run').forEach((btn) => {
  btn.addEventListener('click', async () => {
    const name = btn.dataset.run;
    const mod = await ensureMode(name);
    if (name === 'batch') {
      const ok = await requirePro('Batch conversion', { onPrompt: openProDialog });
      if (!ok) return;
    }
    const langSel = name === 'ocrText' ? $('ocr-lang') : name === 'searchablePdf' ? $('sp-lang') : null;
    const lang = langSel ? langSel.value : 'eng';
    setEnabled(name, true);
    const res = await mod.run(currentFiles, {
      onProgress: (p, label) => showProgress(p, label),
      onResult:  (r) => renderResult(name, r),
      isPro:     isPro(),
      lang,
    });
    hideProgress();
  });
});

let cancelFlag = null;
function showProgress(pct, label) {
  $('progress').hidden = false;
  $('progress-fill').style.width = Math.round(pct * 100) + '%';
  $('progress-label').textContent = label;
  cancelFlag = true;
  $('progress-cancel').onclick = () => { cancelFlag = false; };
}
function hideProgress() {
  $('progress').hidden = true;
  $('progress-fill').style.width = '0%';
  cancelFlag = null;
}
function renderResult(name, r) {
  const o = out(name);
  if (r.error) { o.innerHTML = `<span class="fail">${r.error}</span>`; return; }
  o.innerHTML = `<span class="pass">✅ ${r.message}</span>` +
    (r.downloadUrl ? ` · <a href="${r.downloadUrl}" download="${r.downloadName}">Download</a>` : '');
}

function showOnly(name) {
  document.querySelectorAll('.mode-card').forEach((c) => (c.hidden = c.dataset.mode !== name));
}
$('mode-prev').onclick = () => stepMode(-1);
$('mode-next').onclick = () => stepMode(1);
$('mode-all').onclick  = () => document.querySelectorAll('.mode-card').forEach((c) => (c.hidden = false));

let currentMode = 'imageToPdf';
const ORDER = ['imageToPdf', 'pdfToImages', 'searchablePdf', 'ocrText', 'batch'];

function visibleModes() {
  return ORDER.filter((m) => card(m) && !card(m).hidden);
}

function stepMode(dir) {
  const vis = visibleModes();
  if (!vis.length) return;
  let i = vis.indexOf(currentMode);
  if (i === -1) i = 0;
  i = (i + dir + vis.length) % vis.length;
  currentMode = vis[i];
  showOnly(currentMode);
  $('mode-caption-idx').textContent = i + 1;
}

const proDialog = $('pro-dialog');
function openProDialog() { proDialog.showModal(); }
$('btn-pro').onclick = () => openProDialog();
$('pro-close').onclick = () => proDialog.close();
$('pro-buy').onclick = async () => {
  const r = openCheckout();
  $('pro-status').textContent = r.ok
    ? 'Opening Paddle checkout…'
    : r.error;
};
$('pro-activate').onclick = async () => {
  const key = $('license-key').value.trim();
  if (!key) { $('pro-status').textContent = 'Paste your PaperVault Pro license key first.'; return; }
  $('pro-status').textContent = 'Verifying…';
  const r = await verifyLicense(key);
  $('pro-status').textContent = r.valid
    ? `Pro active (${r.billing || r.plan}). Batch + advanced OCR unlocked.`
    : `❌ ${r.error}`;
  if (r.valid) { proDialog.close(); enableModesByType(); }
};

$('btn-feedback').onclick = () => { $('fb-link').focus(); };
