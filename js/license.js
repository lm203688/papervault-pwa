/* PaperVault · P3 — Paddle license flow (client side).
   Buyout ($9 one-time) + /verify activation against the shared snapmark-license
   Worker. Zero credentials in this file; the Worker env var
   PLAN_PAPERVAULT_LIFETIME_PRICE is set by the user (see worker_patch.md). */

import { isPro, setPro, buyoutLink, setBuyoutLink } from './state.js';

const VERIFY_ENDPOINT = 'https://snapmark-license.463102527.workers.dev/verify';

export async function verifyLicense(key, { endpoint = VERIFY_ENDPOINT } = {}) {
  const license = (key || '').trim();
  if (!license) return { valid: false, error: 'Enter a license key.' };
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ license }),
    });
    const data = await res.json();
    if (data.valid) {
      setPro(license);
      return { valid: true, plan: data.plan, billing: data.billing };
    }
    return { valid: false, error: data.error || 'Invalid or expired license.' };
  } catch (e) {
    return { valid: false, error: 'Could not reach the license service: ' + (e.message || e) };
  }
}

export function openCheckout() {
  const link = buyoutLink();
  if (!link) return { ok: false, error: 'No checkout link configured. Set papervault.buyoutLink (Paddle checkout URL).' };
  window.open(link, '_blank', 'noopener');
  return { ok: true };
}

export function configureCheckout(url) { setBuyoutLink(url); }

export function proActive() { return isPro(); }
