const MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const generateAIReply = async (prompt, category = 'general') => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing in environment variables');
  }

  const systemInstruction = `You are a helpful AI assistant. Respond in a ${category} tone.`;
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
              contents: [
                {
                  role: 'user',
                  parts: [{ text: `${systemInstruction}\n\nUser: ${prompt}` }],
                },
              ],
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