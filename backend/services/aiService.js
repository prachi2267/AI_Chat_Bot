const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatHistoryForGemini = (history = []) => {
  if (!Array.isArray(history)) return [];
  // Last 10 messages context ke liye lete hain
  return history
    .slice(-10)
    .filter((msg) => msg && typeof msg.text === 'string' && msg.text.trim().length > 0)
    .map((msg) => ({
      role: msg.sender === 'ai' ? 'model' : 'user',
      parts: [{ text: msg.text }],
    }));
};

const generateAIReply = async (prompt, category = 'general', history = []) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing in environment variables');
  }

  const systemInstruction = `You are a helpful AI assistant. Respond in a ${category} tone.`;
  const formattedHistory = formatHistoryForGemini(history);

  // Agar history ka aakhiri message already current user prompt hai toh duplicate na ho
  const lastHist = formattedHistory[formattedHistory.length - 1];
  const contents =
    lastHist && lastHist.role === 'user' && lastHist.parts[0]?.text === prompt
      ? formattedHistory
      : [...formattedHistory, { role: 'user', parts: [{ text: prompt }] }];

  let lastError = 'AI API request failed';

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemInstruction }],
              },
              contents,
            }),
          }
        );

        const data = await response.json();

        if (response.ok) {
          const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
          return reply || 'No response generated.';
        }

        lastError = data.error?.message || `HTTP ${response.status} (${model})`;
        console.warn(`Gemini model ${model} failed (attempt ${attempt}):`, lastError);

        if (response.status === 503 || response.status === 429) {
          await sleep(1000);
          continue;
        }
        break;
      } catch (err) {
        lastError = err.message || `Network error with ${model}`;
        console.warn(`Gemini model ${model} error (attempt ${attempt}):`, lastError);
      }
    }
  }

  throw new Error(lastError);
};

module.exports = { generateAIReply };