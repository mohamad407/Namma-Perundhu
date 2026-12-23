type RecogResult = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recog = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecogResult) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
};
type RecogCtor = new () => Recog;

/** Read-aloud via the device speech engine. Quality depends on the voices installed on the phone. */
export function speak(text: string, lang: string): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

/** Voice input. Resolves null when the device has no recogniser or the user says nothing. */
export function listen(lang: string): Promise<string | null> {
  const w = window as unknown as { SpeechRecognition?: RecogCtor; webkitSpeechRecognition?: RecogCtor };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return Promise.resolve(null);
  return new Promise((resolve) => {
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => resolve(e.results[0]?.[0]?.transcript ?? null);
    r.onerror = () => resolve(null);
    r.onend = () => resolve(null);
    r.start();
  });
}
