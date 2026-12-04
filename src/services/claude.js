// AI adapter. One ask() call, three providers:
//  1. Artifact runtime (`window.claude.use('sample')`): when this app runs as a Claude artifact.
//  2. Anthropic API with a key stored only in this browser (never in exports or app state).
//  3. Google Gemini (free tier) with a key stored in this browser or pre-filled from .env.local.
import Anthropic from '@anthropic-ai/sdk';
import { askGemini, getGeminiKey, getGeminiModel } from './gemini.js';

const PROVIDER = 'mcc_ai_provider';   // 'anthropic' | 'gemini'
export const PROVIDERS = [['anthropic', 'Anthropic · Claude'], ['gemini', 'Google · Gemini (free tier)']];
// Default: whichever provider has a key; Anthropic wins when both do.
export const getProvider = () => localStorage.getItem(PROVIDER) || (getKey() ? 'anthropic' : getGeminiKey() ? 'gemini' : 'anthropic');
export const setProvider = (p) => localStorage.setItem(PROVIDER, p);

const KEY = 'mcc_anthropic_key';
const MODEL = 'mcc_claude_model';
export const MODELS = [
  ['claude-opus-5-5', 'Claude Opus 5.5 · default'],
  ['claude-sonnet-5-5', 'Claude Sonnet 5.5 · faster, cheaper'],
  ['claude-haiku-5-5', 'Claude Haiku 5.5 · cheapest'],
];
export const getKey = () => localStorage.getItem(KEY) || '';
export const setKey = (k) => (k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY));
export const getModel = () => localStorage.getItem(MODEL) || MODELS[0][0];
export const setModel = (m) => localStorage.setItem(MODEL, m);

let samplePromise = null;
function sample() {
  if (typeof window === 'undefined' || !window.claude?.use) return Promise.resolve(null);
  if (!samplePromise) samplePromise = window.claude.use('sample').catch(() => null);
  return samplePromise;
}

export async function providerInfo() {
  const s = await sample();
  if (s) return { kind: 'artifact', label: 'Claude through your claude.ai account (artifact runtime)' };
  const p = getProvider();
  if (p === 'gemini' && getGeminiKey()) return { kind: 'gemini', label: `Gemini · ${getGeminiModel()}` };
  if (p === 'anthropic' && getKey()) return { kind: 'api', label: `Anthropic API · ${getModel()}` };
  return { kind: 'none', label: 'Not connected' };
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1]); r.onerror = reject; r.readAsDataURL(blob); });
}

/**
 * ask({ system, messages:[{role,content}], images:Blob[], onText(fullText), signal }) -> final text.
 * Memoryless on both providers: the caller sends the whole conversation each time.
 */
export async function ask({ system, messages, images = [], onText, signal }) {
  const s = await sample();
  if (s) {
    const input = messages.map((m, i) => ({ role: m.role, content: i === 0 ? `${system}\n\n---\n\n${m.content}` : m.content }));
    const limits = await s.limits?.().catch(() => null);
    const r = await s(input, { onText: onText ? ({ text }) => onText(text) : undefined, signal, images: images.length && limits?.images ? images : undefined, cache: false });
    return r.text;
  }
  if (getProvider() === 'gemini') return askGemini({ system, messages, images, onText, signal });
  const apiKey = getKey();
  if (!apiKey) { const e = new Error('AI is not connected. Add an Anthropic or Gemini API key in Settings.'); e.code = 'NO_KEY'; throw e; }
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const model = getModel();
  const msgs = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.role === 'user' && i === messages.length - 1 && images.length) {
      const blocks = [];
      for (const img of images) blocks.push({ type: 'image', source: { type: 'base64', media_type: img.type || 'image/jpeg', data: await blobToBase64(img) } });
      blocks.push({ type: 'text', text: m.content });
      msgs.push({ role: 'user', content: blocks });
    } else msgs.push({ role: m.role, content: m.content });
  }
  const params = {
    model, max_tokens: 8000,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
    output_config: { effort: 'medium' },
    messages: msgs,
  };
  // Server-side refusal fallback (not available on Haiku).
  if (!model.includes('haiku')) { params.betas = ['server-side-fallback-2026-07-01']; params.fallbacks = 'default'; }
  const stream = client.beta.messages.stream(params, { signal });
  if (onText) stream.on('text', (_delta, snapshot) => onText(snapshot));
  const final = await stream.finalMessage();
  if (final.stop_reason === 'refusal') throw new Error(`Claude declined this request${final.stop_details?.explanation ? `: ${final.stop_details.explanation}` : '.'}`);
  return final.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
}

export function describeError(e) {
  if (e?.code === 'NO_KEY') return e.message;
  if (e instanceof Anthropic.AuthenticationError) return 'The API key was rejected. Check it in Settings.';
  if (e instanceof Anthropic.RateLimitError) return 'Rate limited by the API. Wait a minute and try again.';
  if (e instanceof Anthropic.APIError) return `API error ${e.status}: ${e.message}`;
  if (e?.code === 'not_granted') return 'Claude access was not granted for this page.';
  if (e?.code === 'rate_limited' || e?.code === 'gemini_429') return 'Rate limited. Try again in a minute.';
  if (e?.code === 'gemini_400' || e?.code === 'gemini_403') return `Gemini rejected the request: ${e.message}`;
  return e?.message || String(e);
}
