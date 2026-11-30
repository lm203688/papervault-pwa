/* PaperVault app state — license + settings, all local (localStorage).
   Zero outbound: nothing is sent anywhere. License key is stored locally
   only and verified (in Pro flow) via the shared /verify endpoint. */

const KEY_LICENSE = 'papervault_pro_license';
const KEY_BUYOUT  = 'papervault_buyout_link';

// Default Paddle checkout (shared checkout page, priceId deep link) for the
// PaperVault Pro $9 one-time buyout. The user may override this via
// configureCheckout() (stored in localStorage, which takes precedence).
const DEFAULT_BUYOUT_LINK = 'https://snapmark-t3-checkout.pages.dev/?priceId=pri_01m8kmst4fq7f2wqn0h1dncfnv';

export function isPro() {
  return !!localStorage.getItem(KEY_LICENSE);
}

export function setPro(licenseKey) {
  localStorage.setItem(KEY_LICENSE, licenseKey || '');
}

export function buyoutLink() {
  return localStorage.getItem(KEY_BUYOUT) || DEFAULT_BUYOUT_LINK;
}

export function setBuyoutLink(url) {
  localStorage.setItem(KEY_BUYOUT, url || '');
}

export async function requirePro(what, { onPrompt } = {}) {
  if (isPro()) return true;
  if (typeof onPrompt === 'function') onPrompt(what);
  return false;
}
