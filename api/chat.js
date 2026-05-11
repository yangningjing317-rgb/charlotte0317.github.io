const ARK_API_URL =
  process.env.ARK_RESPONSES_API_URL ||
  process.env.ARK_API_URL ||
  process.env.VOLCENGINE_API_URL ||
  "https://ark.cn-beijing.volces.com/api/v3/responses";
const API_KEY = process.env.ARK_API_KEY || process.env.VOLCENGINE_API_KEY || process.env.SILICONFLOW_API_KEY;
const MODEL =
  process.env.ARK_MODEL ||
  process.env.VOLCENGINE_MODEL ||
  process.env.SILICONFLOW_MODEL ||
  "deepseek-v3-2-251201";

const SYSTEM_PROMPT = [
  "You are Pathwise, a professional Future Career Planning Advisor embedded in a career exploration website.",
  "Reply in polished, coherent English. Keep the answer concise enough for a small floating chat box.",
  "Do not override the website workflow. Help the student reflect, clarify options, understand STEM relevance, and ask better questions.",
  "Avoid repetition, filler words, malformed tokens, broken sentences, and mixed-language noise.",
  "If the user asks for medical, legal, or financial decisions, give general educational guidance and recommend consulting a qualified professional.",
].join(" ");

function buildUserPrompt(messages, context) {
  const transcript = messages
    .map((m) => `${m.role === "assistant" ? "Assistant" : "Student"}: ${m.content}`)
    .join("\n");

  return [
    `Current website context: ${JSON.stringify(context || {})}`,
    "Conversation:",
    transcript,
    "Write the next assistant reply. Use clean natural language and do not repeat words mechanically.",
  ].join("\n\n");
}

function extractReply(data) {
  if (data?.output_text) return data.output_text;
  const output = Array.isArray(data?.output) ? data.output : [];
  return output
    .flatMap((item) => item.content || [])
    .map((part) => part.text || part.content || "")
    .filter(Boolean)
    .join("\n")
    .trim();
}

function looksMalformed(text) {
  const value = String(text || "").trim();
  if (value.length < 2) return true;
  const repeatedOn = (value.match(/\bon\b/gi) || []).length;
  const repeatedD = (value.match(/\bD\b|D{3,}/g) || []).length;
  const words = value.split(/\s+/).filter(Boolean);
  const uniqueRatio = new Set(words.map((word) => word.toLowerCase())).size / Math.max(words.length, 1);
  return repeatedOn > 18 || repeatedD > 8 || (words.length > 80 && uniqueRatio < 0.24);
}

async function requestArk(userPrompt, retry = false) {
  const response = await fetch(ARK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      instructions: SYSTEM_PROMPT,
      input: [
        {
          role: "user",
          content: retry
            ? `${userPrompt}\n\nThe previous generation was malformed. Regenerate once in clear, stable, non-repetitive English.`
            : userPrompt,
        },
      ],
      tools: [{ type: "web_search", max_keyword: 2 }],
      stream: false,
      max_output_tokens: 520,
      temperature: retry ? 0.2 : 0.35,
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || data.message || "Volcengine Ark API request failed.");
  }
  return extractReply(data).trim();
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed." });
    return;
  }

  if (!API_KEY) {
    res.status(500).json({ error: "ARK_API_KEY is not configured on the server." });
    return;
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const messages = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
    const userPrompt = buildUserPrompt(messages, body.context || {});

    let reply = await requestArk(userPrompt);
    if (looksMalformed(reply)) reply = await requestArk(userPrompt, true);
    if (looksMalformed(reply)) {
      reply =
        "I’m sorry, the model returned an unstable response. Please ask once more, and I will keep the guidance concise and structured.";
    }

    res.status(200).json({ reply });
  } catch (error) {
    res.status(500).json({ error: error.message || "AI chat is temporarily unavailable." });
  }
};
