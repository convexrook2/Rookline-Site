// Permission for the earlier cookie-free preview does not cover Google Analytics.
export const choiceKey = 'rookline-privacy-ga4-v1';
export const appearanceKey = 'rookline-site-appearance';
const duration = 180 * 86400000;
let temporary;

export function readChoice() {
  let saved = temporary;
  try { saved ??= JSON.parse(localStorage.getItem(choiceKey)); } catch {}
  if (typeof saved?.functional === 'boolean' && typeof saved.analytics === 'boolean'
      && Number.isFinite(saved.expires) && saved.expires > Date.now()) return saved;
  return null;
}

export function saveChoice(functional, analytics) {
  const choice = { functional, analytics, expires: Date.now() + duration };
  try {
    localStorage.setItem(choiceKey, JSON.stringify(choice));
    temporary = undefined;
  } catch {
    temporary = choice;
    try { localStorage.removeItem(choiceKey); } catch {}
  }
  syncStorage();
}

export function syncStorage() {
  const choice = readChoice();
  if (!choice) {
    try {
      if (localStorage.getItem(choiceKey) === null) return null;
      localStorage.removeItem(choiceKey);
    } catch {}
  }
  if (!choice?.functional) {
    try { localStorage.removeItem(appearanceKey); } catch {}
  }
  return choice;
}

export function readPreference(key) {
  if (!readChoice()?.functional) return null;
  try { return localStorage.getItem(key); } catch { return null; }
}

export function rememberPreference(key, value) {
  if (!readChoice()?.functional) return;
  try { localStorage.setItem(key, value); } catch {}
}
