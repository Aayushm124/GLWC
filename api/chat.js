// POST /api/chat: the GLCW shopping assistant (retrieval-augmented generation).
// 1. Retrieve: pick the products and store facts relevant to the question.
// 2. Augment: hand only those to Gemini as context.
// 3. Generate: Gemini answers from that context and names the products it recommends.

const { GoogleGenAI, ApiError, ThinkingLevel } = require("@google/genai");
const { getCatalog } = require("./_lib/catalog");
const { retrieve } = require("./_lib/retrieve");

// A fast, low-cost model suits short shopping chats. Override with GEMINI_MODEL in Vercel.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const MAX_TURNS = 10; // conversation history kept per request
const MAX_CHARS = 800; // per shopper message
const RATE_LIMIT = { windowMs: 10 * 60 * 1000, max: 20 }; // per IP, per warm instance
const GEMINI_TIMEOUT_MS = 20000; // give up and tell the shopper rather than hang

// Created on first use, so a missing key is reported clearly instead of the SDK
// falling back to Google Cloud credentials.
let ai;
const getClient = () => (ai ||= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));

const SYSTEM_PROMPT = `You are the shopping assistant on glcw.in, the website of Gupta Laser Cutting Works (GLCW), a small Indian business that makes laser-cut products such as custom mousepads, LED décor and home accessories. Most visitors arrive from GLCW's Instagram Reels on their phones.

Each shopper message comes with <store_info> and <products> sections, retrieved from the store's live catalog for that message. They are the only source of truth about GLCW:
- Recommend only products listed in <products>, and state prices, ratings and details exactly as given (prices are in Indian rupees, written like ₹499).
- If nothing listed fits, say so honestly and suggest the Contact page or Instagram @glcw.in for custom requests. Never invent products, discounts, stock levels, delivery times or policies.
- Purchases happen on Amazon (or Meesho where listed); the shopper taps a product card to open its page and buy.
- For questions unrelated to GLCW's products or shopping there, politely steer back.

Style: warm, brief and easy to read on a phone: 1 to 4 short sentences, no markdown headings or tables. Reply in the language the shopper writes in (Hindi and Hinglish included).

Put the ids of the products you recommend, best first, in product_ids (at most 4; an empty list when you recommend none). Product cards are shown under your reply, so don't paste links or ids in the reply text.`;

const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string", description: "The message shown to the shopper." },
    product_ids: {
      type: "array",
      items: { type: "string" },
      description: "Ids of recommended products from <products>, best first.",
    },
  },
  required: ["reply", "product_ids"],
};

const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_LIMIT.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE_LIMIT.max;
}

function cleanHistory(raw) {
  if (!Array.isArray(raw)) return null;
  const msgs = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content)
    .slice(-MAX_TURNS);
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  return msgs;
}

const esc = (s) => String(s ?? "").replace(/[<>]/g, "");

function formatContext({ products, knowledge }) {
  const info = knowledge.map((k) => `- ${k.title}: ${k.text}`).join("\n");
  const items = products.length
    ? products
        .map((p) => {
          const lines = [
            `id: ${p.id}`,
            `name: ${esc(p.name)}`,
            p.cat && `category: ${esc(p.cat)}`,
            p.price != null && `price: ₹${p.price}`,
            p.old && Number(p.old) > Number(p.price) && `original price: ₹${p.old}`,
            p.rating && `rating: ${p.rating}/5${p.reviews ? ` (${p.reviews} reviews)` : ""}`,
            Array.isArray(p.badges) && p.badges.length && `tags: ${p.badges.join(", ")}`,
            p.desc && `description: ${esc(p.desc).slice(0, 600)}`,
            `buy on: ${[p.amazon && "Amazon", p.meesho && "Meesho"].filter(Boolean).join(", ") || "see product page"}`,
          ].filter(Boolean);
          return `<product>\n${lines.join("\n")}\n</product>`;
        })
        .join("\n")
    : "(no matching products in the catalog)";
  return `<store_info>\n${info}\n</store_info>\n<products>\n${items}\n</products>`;
}

function cardFor(p) {
  return {
    id: p.id,
    name: p.name,
    price: p.price ?? null,
    old: p.old ?? null,
    image: p.image || null,
    amazon: p.amazon || null,
    meesho: p.meesho || null,
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not set for this environment (check Production/Preview in Vercel, then redeploy).");
    return res.status(503).json({ error: "The assistant isn't set up yet. Please try again later." });
  }

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) {
    return res.status(429).json({ error: "Too many messages. Please try again in a few minutes." });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const history = cleanHistory(body && body.messages);
  if (!history) return res.status(400).json({ error: "Send messages ending with a user message." });

  try {
    const t0 = Date.now();
    // ── 1. Retrieve ──
    const catalog = await getCatalog();
    const tCatalog = Date.now() - t0;
    const userTurns = history.filter((m) => m.role === "user");
    // Include the previous question so follow-ups like "any cheaper?" keep their topic.
    const query = userTurns.slice(-2).map((m) => m.content).join(" ");
    const context = retrieve(query, catalog);

    // ── 2. Augment: attach the retrieved context to the latest message ──
    const latest = history[history.length - 1];
    const contents = [
      ...history.slice(0, -1).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      {
        role: "user",
        parts: [{ text: `${formatContext(context)}\n\nShopper's message:\n${latest.content}` }],
      },
    ];

    // ── 3. Generate ──
    const response = await getClient().models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        maxOutputTokens: 1024,
        // Short shopping replies need little reasoning. LOW is the lowest level
        // gemini-3.8-flash accepts (MINIMAL returns a 400).
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        responseMimeType: "application/json",
        responseJsonSchema: OUTPUT_SCHEMA,
      },
    });

    console.log(
      `chat timing: catalog ${tCatalog}ms (${catalog.length} products), gemini ${Date.now() - t0 - tCatalog}ms, model ${MODEL}`,
    );

    const candidate = response.candidates && response.candidates[0];
    const finish = candidate && candidate.finishReason;
    const blocked =
      (response.promptFeedback && response.promptFeedback.blockReason) ||
      ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"].includes(finish);
    if (blocked) {
      return res.status(200).json({
        reply: "Sorry, I can't help with that. I'm happy to help you find a GLCW product though!",
        products: [],
      });
    }

    let parsed;
    try {
      parsed = JSON.parse(response.text || "");
    } catch {
      throw new Error(`Unparseable model output (finishReason: ${finish})`);
    }

    // Only show cards for products that were actually retrieved.
    const byId = new Map(context.products.map((p) => [p.id, p]));
    const products = [...new Set(parsed.product_ids || [])]
      .map((id) => byId.get(id))
      .filter(Boolean)
      .slice(0, 4)
      .map(cardFor);

    return res.status(200).json({ reply: String(parsed.reply || "").trim(), products });
  } catch (err) {
    if (err && (err.name === "TimeoutError" || err.name === "AbortError")) {
      console.error("Chat timed out:", err.message);
      return res.status(504).json({ error: "The assistant took too long to answer. Please try again." });
    }
    if (err instanceof ApiError && err.status === 429) {
      console.error("Gemini rate limit / quota:", err.message);
      return res.status(503).json({ error: "The assistant is busy right now. Please try again shortly." });
    }
    if (err instanceof ApiError && (err.status === 400 || err.status === 401 || err.status === 403)) {
      console.error(`Gemini rejected the request (${err.status}): check GEMINI_API_KEY and GEMINI_MODEL.`, err.message);
    } else if (err instanceof ApiError) {
      console.error(`Gemini API error ${err.status}:`, err.message);
    } else {
      console.error("Chat error:", err);
    }
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
};
