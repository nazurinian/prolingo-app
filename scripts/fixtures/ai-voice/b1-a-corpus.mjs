export const corpusVersion = 'prolingo-b1a-en-gb-1';
export const defaultVoice = 'bf_emma';
export const speed = 1; // Default in kokoro-js 1.2.1.

export const probes = [
  { id: 'probe-word', text: 'Water', voiceId: defaultVoice },
  { id: 'probe-question', text: 'Could you pass me the water?', voiceId: defaultVoice }
];

export const listeningCases = [
  { id: 'word-queue', text: 'Queue', voiceId: defaultVoice },
  { id: 'word-schedule', text: 'Schedule', voiceId: defaultVoice },
  { id: 'ambiguous-lead', text: 'I will lead the group. The pipe is made of lead.', voiceId: defaultVoice },
  { id: 'ambiguous-read', text: 'I read the news yesterday. I read it every morning.', voiceId: defaultVoice },
  { id: 'sentence', text: 'I left my keys on the kitchen table.', voiceId: defaultVoice },
  { id: 'punctuation', text: 'Really? At half past three? Oh, brilliant!', voiceId: defaultVoice },
  { id: 'paragraph', text: 'On Saturday, we caught the train to Bath. It started to rain while we were waiting, so I bought a cup of tea. By the time we arrived, the sun was out again.', voiceId: defaultVoice },
  { id: 'dialogue-01', text: 'Excuse me, is this the train to Glasgow?', voiceId: defaultVoice },
  { id: 'dialogue-02', text: 'No, this one goes to Edinburgh.', voiceId: 'bm_george' },
  { id: 'dialogue-03', text: 'Oh, which platform do I need?', voiceId: defaultVoice },
  { id: 'dialogue-04', text: 'Platform four. You have plenty of time.', voiceId: 'bm_george' }
];

export const vocabularyPack = [
  'water', 'bath', 'grass', 'dance', 'chance', 'class', 'after', 'fast', 'path', 'last',
  'rather', 'garage', 'schedule', 'tomato', 'potato', 'vitamin', 'lieutenant', 'advertisement', 'aluminium', 'leisure',
  'privacy', 'herb', 'yoghurt', 'route', 'either', 'neither', 'queue', 'receipt', 'island', 'clothes',
  'choir', 'colonel', 'thorough', 'through', 'though', 'tough', 'cough', 'plough', 'draught', 'draughty',
  'comfortable', 'vegetable', 'Wednesday', 'February', 'library', 'specific', 'temperature', 'aeroplane', 'borough', 'castle'
].map((text, index) => ({ id: `vocab-${String(index + 1).padStart(2, '0')}-${text.toLowerCase()}`, text, voiceId: defaultVoice }));
