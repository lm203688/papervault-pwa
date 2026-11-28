/* PaperVault app state — license + settings, all local (localStorage).
   Zero outbound: nothing is sent anywhere. License key is stored locally
   only and verified (in Pro flow) via the shared /verify endpoint. */

const KEY_LICENSE = 'papervault_pro_license';
const KEY_BUYOUT  = 'papervault_buyout_link';

export function isPro() {
  return !!localStorage.getItem(KEY_LICENSE);
}

export function setPro(licenseKey) {
  localStorage.setItem(KEY_LICENSE, licenseKey || '');
}

export function buyoutLink() {
  return localStorage.getItem(KEY_BUYOUT) || '';
}

export function setBuyoutLink(url) {
  localStorage.setItem(KEY_BUYOUT, url || '');
}

export async function requirePro(what, { onPrompt } = {}) {
  if (isPro()) return true;
  if (typeof onPrompt === 'function') onPrompt(what);
  return false;
}
