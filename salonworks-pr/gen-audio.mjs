import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const AUDIO = path.join(HERE, 'audio');
const VOICE = 'ja-JP-Neural2-C', RATE = 1.10;
const ACCOUNT = 't3.5ty6@gmail.com', PROJECT = 'skeleton-skel-ec-2606';
mkdirSync(AUDIO, { recursive: true });
const { CLIPS: ALL } = await import(path.join(HERE, 'scripts.mjs'));
const only = process.argv.slice(2).filter(Boolean);
const CLIPS = only.length ? ALL.filter(c => only.includes(c.id)) : ALL;
const ssml = ph => `<speak>\n    ${ph.map(p =>
  p.mark ? `<mark name="${p.mark}"/>` :
  p.break ? `<break time="${p.break}"/>` :
  p.text ? `<prosody rate="${RATE}">${p.text}</prosody>` : ''
).join('\n    ')}\n</speak>`;
const TK = execSync(`gcloud auth print-access-token --account=${ACCOUNT}`, {encoding:'utf8'}).trim();
for (const c of CLIPS) {
  const req = JSON.stringify({ input: { ssml: ssml(c.phrases) }, voice: { languageCode: 'ja-JP', name: VOICE },
    audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 44100 }, enableTimePointing: ['SSML_MARK'] });
  writeFileSync(`/tmp/tts-${c.id}.json`, req);
  const raw = execSync(`curl -sS -X POST -H "Authorization: Bearer ${TK}" -H "Content-Type: application/json" `
    + `-H "x-goog-user-project: ${PROJECT}" -d @/tmp/tts-${c.id}.json "https://texttospeech.googleapis.com/v1beta1/text:synthesize"`,
    { encoding:'utf8', maxBuffer: 40*1024*1024 });
  const j = JSON.parse(raw);
  if (!j.audioContent) { console.error(c.id, JSON.stringify(j).slice(0,600)); process.exit(1); }
  writeFileSync(path.join(AUDIO, c.id + '.mp3'), Buffer.from(j.audioContent, 'base64'));
  const marks = {}; (j.timepoints||[]).forEach(t => marks[t.markName] = t.timeSeconds);
  writeFileSync(path.join(AUDIO, c.id + '-timepoints.json'), JSON.stringify({marks}, null, 2));
  console.log(c.id, Object.keys(marks).length + ' marks');
}
