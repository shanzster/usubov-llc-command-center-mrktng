// Google Gemini provider (free tier). Same ask() contract as the Anthropic path in claude.js.
const KEY = 'mcc_gemini_key';
const MODEL = 'mcc_gemini_model';
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

// Browser-saved key wins; otherwise the key from .env.local (VITE_GEMINI_API_KEY) auto-fills.
export const getGeminiKey = () => localStorage.getItem(KEY) || import.meta.env.VITE_GEMINI_API_KEY || '';
export const geminiKeySource = () => (localStorage.getItem(KEY) ? 'browser' : import.meta.env.VITE_GEMINI_API_KEY ? 'env' : 'none');
export const setGeminiKey = (k) => (k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY));
export const getGeminiModel = () => localStorage.getItem(MODEL) || DEFAULT_GEMINI_MODEL;
export const setGeminiModel = (m) => localStorage.setItem(MODEL, m);

function blobToBase64(blob) {
  return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = reject; r.readAsDataURL(blob); });
}

async function readError(r) {
  let msg = `Gemini answered HTTP ${r.status}`;
  try { const j = await r.json(); msg = j?.error?.message || msg; } catch { /* keep default */ }
  const e = new Error(msg); e.code = `gemini_${r.status}`; return e;
}

/** Models on this key that can generate text, newest first. */
export async function listGeminiModels(apiKey = getGeminiKey()) {
  const r = await fetch(`${BASE}/models?pageSize=200&key=${encodeURIComponent(apiKey)}`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw await readError(r);
  const j = await r.json();
  return (j.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/i.test(m.name) && !/embedding|tts|image|audio|live|veo|imagen/i.test(m.name))
    .map((m) => ({ id: m.name.replace(/^models\//, ''), label: m.displayName || m.name }))
    .sort((a, b) => b.id.localeCompare(a.id));
}

/** askGemini({ system, messages, images, onText, signal }) → final text (streams through onText). */
export async function askGemini({ system, messages, images = [], onText, signal }) {
  const apiKey = getGeminiKey();
  if (!apiKey) { const e = new Error('Gemini is not connected. Add a Gemini API key in Settings.'); e.code = 'NO_KEY'; throw e; }
  const model = getGeminiModel();
  const contents = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    const parts = [];
    if (m.role === 'user' && i === messages.length - 1 && images.length) {
      for (const img of images) parts.push({ inline_data: { mime_type: img.type || 'image/jpeg', data: await blobToBase64(img) } });
    }
    parts.push({ text: m.content });
    contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts });
  }
  const body = { system_instruction: { parts: [{ text: system || '' }] }, contents, generationConfig: { maxOutputTokens: 8000 } };
  const r = await fetch(`${BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
  });
  if (!r.ok) throw await readError(r);
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '', text = '', blocked = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split('\n'); buf = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      let j; try { j = JSON.parse(line.slice(5).trim()); } catch { continue; }
      if (j.promptFeedback?.blockReason) blocked = j.promptFeedback.blockReason;
      const c = j.candidates?.[0];
      for (const p of c?.content?.parts || []) if (p.text) text += p.text;
      if (c?.finishReason && c.finishReason !== 'STOP' && c.finishReason !== 'MAX_TOKENS') blocked = blocked || c.finishReason;
      if (onText) onText(text);
    }
  }
  if (!text && blocked) throw new Error(`Gemini declined this request (${blocked}).`);
  return text;
}
