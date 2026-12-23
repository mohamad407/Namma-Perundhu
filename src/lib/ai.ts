import { getFirebaseApp } from './firebase';

const SYSTEM = `You are Vazhikaatti, a bus schedule guide for Vellore.
Answer ONLY from the DATA provided. Never invent stops, routes, or times.
If DATA does not answer the question, reply with exactly: UNSURE
This is a schedule guide, not live tracking.
Reply in the language named in DATA.replyLanguage, in at most two short sentences.`;

/**
 * Optional Firebase AI Logic path. Loaded only when VITE_AI_ENABLED=true and only when the
 * deterministic matcher found nothing. Returns null on any failure so the buttons remain the fallback.
 */
export async function askGuideAI(question: string, context: string): Promise<string | null> {
  if (import.meta.env.VITE_AI_ENABLED !== 'true') return null;
  try {
    const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai');
    const ai = getAI(getFirebaseApp(), { backend: new GoogleAIBackend() });
    const model = getGenerativeModel(ai, { model: 'gemini-2.5-flash', systemInstruction: SYSTEM });
    const result = await model.generateContent(`DATA: ${context}\n\nQUESTION: ${question}`);
    const text = result.response.text().trim();
    if (!text || text === 'UNSURE' || text.length > 600) return null;
    return text;
  } catch {
    return null;
  }
}
