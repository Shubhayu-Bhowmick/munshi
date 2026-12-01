/**
 * Speech to text. Sarvam handles code-mixed Hindi/English, which is what
 * generic ASR mangles.
 *
 * We call it twice: once as spoken, once translated to English. The agent
 * reasons over the English because Indic script costs noticeably more tokens,
 * and drafts in the original language so replies sound like the user.
 */
const BASE = 'https://api.sarvam.ai';

type SarvamResponse = { transcript: string; language_code?: string };

async function post(audio: ArrayBuffer, mode: 'transcribe' | 'translate') {
  const form = new FormData();
  form.append('file', new Blob([audio], { type: 'audio/ogg' }), 'note.ogg');
  form.append('model', 'saaras:v3');
  form.append('mode', mode);

  const res = await fetch(`${BASE}/speech-to-text`, {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY ?? '' },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`sarvam ${mode} failed: ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as SarvamResponse;
}

export async function transcribe(audio: ArrayBuffer) {
  const [spoken, english] = await Promise.all([
    post(audio, 'transcribe'),
    post(audio, 'translate'),
  ]);
  return {
    original: spoken.transcript,
    english: english.transcript,
    lang: spoken.language_code ?? 'unknown',
  };
}
