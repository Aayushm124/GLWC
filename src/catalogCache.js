// Keeps the last seen products and carousel in the browser, so return visits and page
// changes show them straight away. Firestore then replaces them with live data.
const KEY = "glcw_catalog_v1";

export function readCatalog() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function saveCatalog(part) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readCatalog(), ...part }));
  } catch {
    // Storage blocked or full: the site just loads from Firestore as before.
  }
}
