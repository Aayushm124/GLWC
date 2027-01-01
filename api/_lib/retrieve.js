// Retrieval step of the RAG chatbot: picks the products and store-info
// entries most relevant to the shopper's question (BM25 keyword ranking,
// a few shopping synonyms, and budget filters such as "under 800").

const knowledge = require("./knowledge");

const STOPWORDS = new Set(
  "a an and are as at be but by can do does for from have i in is it me my of on or show some that the this to want what which with you your any get need looking please".split(" "),
);

// Words shoppers use that may not appear in product text.
const SYNONYMS = {
  gift: ["gift", "present", "birthday", "anniversary"],
  present: ["gift"],
  gaming: ["gaming", "gamer", "mousepad", "desk"],
  gamer: ["gaming", "mousepad"],
  mouse: ["mousepad"],
  mat: ["mousepad"],
  desk: ["desk", "mousepad", "office"],
  lamp: ["lamp", "led", "light"],
  light: ["led", "lamp", "light"],
  lights: ["led", "lamp"],
  decor: ["decor", "décor", "home", "wall"],
  décor: ["decor", "home"],
  wall: ["wall", "decor"],
  name: ["name", "custom", "personalised", "personalized"],
  custom: ["custom", "personalised", "personalized", "name"],
  personalised: ["custom", "personalized"],
  personalized: ["custom", "personalised"],
  cheap: ["cheap", "budget", "affordable"],
};

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !STOPWORDS.has(t))
    .map((t) => (t.length > 3 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t));
}

function expandQuery(tokens) {
  const out = new Set(tokens);
  for (const t of tokens) for (const s of SYNONYMS[t] || []) tokenize(s).forEach((x) => out.add(x));
  return [...out];
}

// "under 800", "below ₹1,000", "less than 500" / "above 300", "over 1000"
function parseBudget(query) {
  const q = query.toLowerCase().replace(/,/g, "");
  const max = q.match(/(?:under|below|less than|upto|up to|within|max|maximum)\s*(?:rs\.?|inr|₹)?\s*(\d{2,6})/);
  const min = q.match(/(?:above|over|more than|at least|min|minimum)\s*(?:rs\.?|inr|₹)?\s*(\d{2,6})/);
  return { max: max ? Number(max[1]) : null, min: min ? Number(min[1]) : null };
}

function productText(p) {
  const badges = Array.isArray(p.badges) ? p.badges.join(" ") : "";
  // Name and category count twice: they describe the product best.
  return [p.name, p.name, p.cat, p.cat, p.desc, badges].filter(Boolean).join(" ");
}

function bm25(docs, queryTokens, k1 = 1.4, b = 0.75) {
  const N = docs.length;
  const avgdl = docs.reduce((s, d) => s + d.tokens.length, 0) / Math.max(N, 1) || 1;
  const df = {};
  for (const d of docs) for (const t of new Set(d.tokens)) df[t] = (df[t] || 0) + 1;
  return docs.map((d) => {
    const tf = {};
    for (const t of d.tokens) tf[t] = (tf[t] || 0) + 1;
    let score = 0;
    for (const t of queryTokens) {
      if (!tf[t]) continue;
      const idf = Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5));
      score += (idf * tf[t] * (k1 + 1)) / (tf[t] + k1 * (1 - b + (b * d.tokens.length) / avgdl));
    }
    return score;
  });
}

/**
 * @param {string} query   the shopper's latest message (plus a little recent context)
 * @param {object[]} products  catalog from Firestore
 * @returns {{products: object[], knowledge: object[]}}
 */
function retrieve(query, products, { topProducts = 8, topKnowledge = 2 } = {}) {
  const qTokens = expandQuery(tokenize(query));
  const budget = parseBudget(query);

  let pool = products.filter((p) => p && p.name);
  if (budget.max != null) pool = pool.filter((p) => Number(p.price) <= budget.max);
  if (budget.min != null) pool = pool.filter((p) => Number(p.price) >= budget.min);

  const pDocs = pool.map((p) => ({ item: p, tokens: tokenize(productText(p)) }));
  const pScores = bm25(pDocs, qTokens);
  let ranked = pDocs
    .map((d, i) => ({ item: d.item, score: pScores[i] }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);

  // Nothing matched by keywords (e.g. "what do you recommend?"): fall back to
  // the best-rated products in the budget so the assistant still has options.
  if (ranked.length === 0) {
    ranked = [...pool].sort(
      (a, b) => (Number(b.rating) || 0) * Math.log(2 + (Number(b.reviews) || 0)) -
                (Number(a.rating) || 0) * Math.log(2 + (Number(a.reviews) || 0)),
    );
  }

  const kDocs = knowledge.map((k) => ({ item: k, tokens: tokenize(`${k.title} ${k.text}`) }));
  const kScores = bm25(kDocs, qTokens);
  const kRanked = kDocs
    .map((d, i) => ({ item: d.item, score: kScores[i] }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item);
  // Always include how buying works: it's the most common follow-up.
  const howToBuy = knowledge.find((k) => k.id === "how-to-buy");
  const kOut = [...new Set([...kRanked.slice(0, topKnowledge), howToBuy].filter(Boolean))];

  return { products: ranked.slice(0, topProducts), knowledge: kOut, budget };
}

module.exports = { retrieve, tokenize, parseBudget };
