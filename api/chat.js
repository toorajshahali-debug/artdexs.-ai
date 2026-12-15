artdexs ai - تابع سرور برای Vercel
// متغیرها: GEMINI_API_KEY (رایگان) یا ANTHROPIC_API_KEY
const SYSTEM = "تو artdexs ai هستی، یک دستیار هوشمند فارسی‌زبان. همیشه به فارسی روان و دوستانه جواب بده و کوتاه بنویس مگر اینکه کاربر توضیح بیشتر بخواهد.";

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "method" });
  const body = req.body || {};
  let msgs = Array.isArray(body.messages) ? body.messages.slice(-20) : [];
  msgs = msgs
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return res.status(400).json({ error: "پیام خالی است" });

  try {
    let text = "";
    if (process.env.GEMINI_API_KEY) {
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          contents: msgs.map(m => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: 1000 }
        })
      });
      const d = await r.json();
      if (!r.ok) return res.status(502).json({ error: "خطای Gemini: " + ((d.error && d.error.message) || r.status).toString().slice(0, 150) });
      const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
      text = parts.map(p => p.text || "").join("");
    } else if (process.env.ANTHROPIC_API_KEY) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: process.env.MODEL || "claude-haiku-5-5", max_tokens: 1000, system: SYSTEM, messages: msgs })
      });
      const d = await r.json();
      if (!r.ok) return res.status(502).json({ error: "خطای Claude: " + ((d.error && d.error.message) || r.status).toString().slice(0, 150) });
      text = (d.content || []).map(c => c.text || "").join("");
    } else {
      return res.status(500).json({ error: "کلید API روی سرور تنظیم نشده است" });
    }
    return res.status(200).json({ text: text.trim() || "…" });
  } catch (e) {
    return res.status(502).json({ error: "خطای اتصال به سرویس" });
  }
};
