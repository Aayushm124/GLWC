// Random product order that is new for each visit but stays the same during it,
// so products don't jump around when data updates or the shopper comes back
// from a product page.

const KEY = 'glcw_shuffle';

function visitSeed() {
  const fresh = Math.random().toString(36).slice(2);
  try {
    const saved = sessionStorage.getItem(KEY);
    if (saved) return saved;
    sessionStorage.setItem(KEY, fresh);
  } catch {
    // Storage blocked: the order then lasts until the page is reloaded.
  }
  return fresh;
}

const seed = visitSeed();

function rank(id) {
  let h = 2166136261;
  for (const ch of seed + id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export default function shuffleForVisit(products) {
  return [...products].sort((a, b) => rank(a.id) - rank(b.id));
}
