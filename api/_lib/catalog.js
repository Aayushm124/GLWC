// Loads the product catalog from Firestore (REST API) for the chatbot.
// Uses the same public Firebase config the storefront uses; the `products`
// collection is already publicly readable because the site reads it in the browser.

const CACHE_MS = 5 * 60 * 1000; // re-fetch the catalog at most every 5 minutes
let cache = { at: 0, products: null };

function decodeValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeValue);
  if ("mapValue" in v) return decodeFields(v.mapValue.fields || {});
  return null;
}

function decodeFields(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields)) out[k] = decodeValue(v);
  return out;
}

async function fetchProducts() {
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.REACT_APP_FIREBASE_PROJECT_ID;
  const apiKey =
    process.env.FIREBASE_API_KEY || process.env.REACT_APP_FIREBASE_API_KEY;
  if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not set");

  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/products`;
  const products = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({ pageSize: "300" });
    if (apiKey) params.set("key", apiKey);
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(`${base}?${params}`, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Firestore returned ${res.status}`);
    const data = await res.json();
    for (const doc of data.documents || []) {
      const id = doc.name.split("/").pop();
      products.push({ id, ...decodeFields(doc.fields || {}) });
    }
    pageToken = data.nextPageToken || "";
  } while (pageToken);
  return products;
}

async function getCatalog() {
  if (cache.products && Date.now() - cache.at < CACHE_MS) return cache.products;
  try {
    const products = await fetchProducts();
    cache = { at: Date.now(), products };
    return products;
  } catch (err) {
    // Serve the last good copy if Firestore is briefly unavailable.
    if (cache.products) return cache.products;
    throw err;
  }
}

module.exports = { getCatalog, decodeFields };
