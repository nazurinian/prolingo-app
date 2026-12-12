// Stable IDs follow section 6. The ledger owns subsequent attempts and judgments.
const gh = slug => `https://github.com/${slug}`;
const hf = slug => `https://huggingface.co/${slug}`;
const kitten = name => hf(`KittenML/${name}`);
const arbo = gh('ARBO-TEAM/arboTTS');
const chat = gh('resemble-ai/chatterbox');
const qwen = gh('QwenLM/Qwen3-TTS');
const rows = [
  [1, 'Kokoro', 'Kokoro 82M', 'en', hf('onnx-community/Kokoro-82M-v1.0-ONNX'), 'Apache-2.0 weights', 'available', 'Two browser profiles; experimental FP16 failure retained.'],
  [2, 'Piper', 'Piper UK voices', 'en', hf('rhasspy/piper-voices/tree/5e5cbfd83ff2692b1220d72e3effc4a4a62c6dd7/en/en_GB/cori/medium'), 'GPL-3.0 engine; Cori model repository MIT and training card public domain', 'available', 'Cori medium is a named British candidate. Alan is marked all rights reserved upstream.'],
  [3, 'Kitten', 'KittenTTS 0.8 Nano INT8', 'en', kitten('kitten-tts-nano-0.8-int8'), 'Apache-2.0 model card', 'adapter', '24,369,971-byte ONNX at 84781d74e29ee25217551556398b42f80593a813. Hosted retirement does not remove open weights.'],
  [4, 'Kitten', 'KittenTTS 0.8 Micro', 'en', kitten('kitten-tts-micro-0.8'), 'Verify selected weights', 'adapter', 'Legacy local option. Compare only if Nano leaves a useful speed/quality question.'],
  [5, 'Kitten', 'KittenTTS 0.8 Mini', 'en', kitten('kitten-tts-mini-0.8'), 'Verify selected weights', 'budget', 'Legacy 80M variant; requires reviewed CPU package and a named British voice.'],
  [6, 'Kitten', 'Kitten TTS 2 Mini', 'en', kitten('kitten-tts-2-mini'), 'Model-specific terms', 'rights', 'Upstream identifies the Stellon Labs Community License for TTS 2; read exact release terms before execution/export.'],
  [7, 'Kitten', 'Kitten TTS 2 Nano / Pico', 'en', 'https://docs.kittenml.com/models', 'Model-specific terms', 'rights', 'Two distinct local exports; retain both names, resolve language-specific revisions and terms.'],
  [8, 'Pocket TTS', 'Pocket TTS', 'en', gh('kyutai-labs/pocket-tts'), 'Verify selected release and voice', 'budget', 'CPU route; resolve packaged British voice and exact English release.'],
  [9, 'Supertonic', 'Supertonic 2', 'en', hf('Supertone/supertonic-2'), 'OpenRAIL model card', 'deferred', 'Use v3 for an Indonesian comparison first; v2 remains a separate release.'],
  [10, 'Supertonic', 'Supertonic 3', 'en id', hf('Supertone/supertonic-3'), 'OpenRAIL-M model weights', 'available', 'Pinned ONNX bundle with listed Indonesian support. English voices lack verified British accent provenance.'],
  [11, 'Melo', 'MeloTTS English', 'en', gh('myshell-ai/MeloTTS'), 'Review checkpoint/dependency terms', 'budget', 'Upstream English supports a British speaker; pin checkpoint and isolated phonemization dependencies.'],
  [12, 'MOSS', 'MOSS-TTS-Nano', 'en', gh('OpenMOSS/MOSS-TTS-Nano'), 'Review checkpoint and reference rights', 'budget', 'Resolve exact package and an authorised reference voice; no cloning UI.'],
  [13, 'Chatterbox', 'Chatterbox Nano', 'en', hf('ResembleAI/chatterbox-nano'), 'Verify selected artifact', 'budget', 'Official model exists. Pin runtime and authorised named/reference voice.'],
  [14, 'Coqui', 'VITS VCTK', 'en', gh('coqui-ai/TTS'), 'Dataset/checkpoint-specific', 'rights', 'Catalog model tts_models/en/vctk/vits; confirm exact speakers, weight licence and distribution terms.'],
  [15, 'Phonon', 'Gradium Phonon 31M English', 'en', 'https://huggingface.co/blog/phonon-tts', 'Verify selected model card', 'adapter', 'Confirmed project. Resolve the English model and British preset before adding an adapter.'],
  [16, 'Arbo', 'ArboTTS Standard', 'id en', arbo, 'Verify individual artifact/voice', 'adapter', 'Upstream VITS ONNX tier; pin release assets and text frontend.'],
  [17, 'Arbo', 'ArboTTS Small', 'id', arbo, 'Verify individual artifact/voice', 'adapter', 'Confirm Small versus upstream Edge naming and exact voice bundle.'],
  [18, 'Arbo', 'ArboTTS Paradee-8M', 'id', `${arbo}/releases/tag/v2.4.0`, 'MIT project; output redistribution review pending', 'available', 'Pinned v2.4.0 INT8 graph and vocabulary. Ardi is the baked-in Indonesian voice.'],
  [19, 'Arbo', 'ArboTTS Piperlite', 'id en', arbo, 'Verify teacher and distilled weight terms', 'rights', 'C99 INT8 deployment is a distinct embedded runtime, not an ONNX dtype.'],
  [20, 'Arbo', 'ArboTTS Nina', 'id', `${arbo}/releases/tag/v2.6.0`, 'MIT project; output redistribution review pending', 'available', 'Nina VITS v2.6.0 INT8 19,329,003 bytes. FP32 sibling is a separate 63,516,051-byte checkpoint.'],
  [21, 'Laras', 'LarasTTS', 'id', gh('Urdemonlord/laras-tts'), 'Verify code, weights and reference speakers', 'deferred', 'Uses Pocket TTS Indonesian weights; native hosting comparison after checkpoint and reference rights review.'],
  [22, 'Pocket TTS', 'Pocket TTS Indonesian', 'id', hf('anak10thn/pocket-tts-indonesian'), 'Verify teacher, data and voice terms', 'rights', 'Indonesian fine-tune verified; multiple teacher/student variants are not interchangeable.'],
  [23, 'Coqui', 'Wikidepia Indonesian TTS 1.2', 'id', gh('Wikidepia/indonesian-tts/releases'), 'Verify release weights and speaker terms', 'rights', 'v1.2 multi-speaker checkpoint; verify distribution and one named voice.'],
  [24, 'MMS', 'Meta MMS Indonesian', 'id', hf('facebook/mms-tts-ind'), 'CC BY-NC 4.0', 'budget', 'Research only; 145,225,208-byte safetensors at 50dc8c10320a328391efaab25e4c629f9bf254ec.'],
  [25, 'F5', 'F5-TTS Indo V2', 'id', hf('Eempostor/F5-TTS-INDO-FINETUNE-V2'), 'Review base and fine-tune terms', 'rights', 'Community checkpoint identified; need licence chain and approved reference before use.'],
  [26, 'Qwen', 'Qwen3-TTS Indonesian fine-tune', 'id', qwen, 'Unverified community weights', 'unresolved', 'Separate from the official stock models. Require a pinned Indonesian checkpoint with clear terms.'],
  [27, 'VoxCPM', 'VoxCPM2', 'en id', gh('OpenBMB/VoxCPM'), 'Verify exact checkpoint terms', 'budget', 'Larger native GPU route. Confirm Windows fit and named/authorised voice before trial.'],
  [28, 'Qwen', 'Qwen3-TTS 0.6B', 'en', qwen, 'Apache-2.0 upstream; pin version', 'budget', 'Prioritise 0.6B only if an exact speaker is relevant and the dependency budget is approved.'],
  [29, 'Qwen', 'Qwen3-TTS 1.7B', 'en', qwen, 'Apache-2.0 upstream; pin version', 'budget', 'Larger comparison after 0.6B yields evidence.'],
  [30, 'Chatterbox', 'Chatterbox Turbo', 'en', chat, 'Verify exact checkpoint and voice', 'budget', 'Heavy quality comparator; benchmark only with pinned dependencies and approved voice.'],
  [31, 'Chatterbox', 'Chatterbox Multilingual', 'en', chat, 'Verify exact checkpoint and voice', 'budget', 'Use published language list before enrolling Indonesian.'],
  [32, 'OmniVoice', 'OmniVoice', 'en id', gh('k2-fsa/OmniVoice'), 'Verify exact checkpoint and voice', 'budget', 'Multilingual project identified; evidence for both language codes and a supplied voice is required.'],
  [33, 'MOSS', 'MOSS-TTS', 'en', gh('OpenMOSS/MOSS-TTS'), 'Verify exact checkpoint and voice', 'budget', 'Heavier family member; Nano is the first comparison.'],
  [34, 'Parler', 'Parler-TTS', 'en', gh('parler-tts/parler-tts'), 'Verify exact checkpoint and voice', 'budget', 'Resolve Mini revision, voice description, size and permissions.'],
  [35, 'StyleTTS2', 'StyleTTS2', 'en', gh('yl4579/StyleTTS2'), 'Checkpoint and voice rights vary', 'rights', 'Identify exact VCTK/English weights and eligible speaker before trial.'],
  ['edge', 'Edge', 'Edge TTS online reference', 'en id', gh('andresayac/msedge-tts'), 'Online service, local research only', 'available', 'Original MP3; network latency stays out of local rankings.'],
  ['sapi', 'Windows', 'Windows Speech (native control)', 'en', 'https://learn.microsoft.com/dotnet/api/system.speech.synthesis.speechsynthesizer', 'Installed Windows voice; distribution not cleared', 'available', 'Microsoft Hazel Desktop is an en-GB system voice; non-neural control.']
];
export const candidates = rows.map(([id, family, name, languages, source, license, gate, reason]) =>
  ({ id: String(id), family, name, languages: languages.split(' '), source, license, gate, reason }));
const kokoroRevision = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';
const kokoroVoices = [
  ['bf_emma', 'Emma', 'en'], ['bf_isabella', 'Isabella', 'en'], ['bm_george', 'George', 'en'], ['bm_daniel', 'Daniel', 'en']
];
export const configurations = [
  { id: 'kokoro-webgpu-fp32', lead: '1', host: 'browser', runtime: 'Kokoro JS 1.2.1 • ORT WebGPU', revision: kokoroRevision, precision: 'fp32', profile: 'webgpu-fp32', voices: kokoroVoices, maxText: 450, modelBytes: 325532232, redistribution: true },
  { id: 'kokoro-wasm-q8', lead: '1', host: 'browser', runtime: 'Kokoro JS 1.2.1 • ORT WASM', revision: kokoroRevision, precision: 'q8', profile: 'wasm-q8', voices: kokoroVoices, maxText: 450, modelBytes: 92361116, redistribution: true },
  { id: 'kokoro-webgpu-fp16-b1a', lead: '1', host: 'browser', runtime: 'Kokoro JS 1.2.1 • ORT WebGPU', revision: kokoroRevision, precision: 'fp16', modelBytes: 163234740, voices: kokoroVoices, blocked: 'B1-A worker emitted non-finite PCM on first inference.' },
  { id: 'windows-hazel', lead: 'sapi', host: 'native', runtime: 'Windows System.Speech', revision: 'Windows 10 • SAPI Desktop', voices: [['Microsoft Hazel Desktop', 'Hazel', 'en']], maxText: 2400, redistribution: false },
  { id: 'arbo-paradee-int8', lead: '18', host: 'native', runtime: 'ONNX Runtime Node 1.21.0 • CPU (2 threads)',
    revision: 'ARBO-TEAM/arboTTS v2.4.0', release: 'v2.4.0', precision: 'int8', voices: [['ardi', 'Ardi', 'id']], maxText: 450,
    frontend: 'prolingo-paradee-id-g2p-v1', redistribution: false,
    assets: [
      ['arbo_paradee_8m.onnx', 9037971, '0a858866e77923cc2f8f18dbcad2c398db4c99d60d39725ffd544f5f829d418c'],
      ['vocab.json', 1489, '2f463e209782e9a97c84c29bb7e6267a5eb9569db525e6b83d170d4a5ff73721']
    ], modelBytes: 9037971 },
  { id: 'arbo-nina-int8', lead: '20', host: 'native', runtime: 'ONNX Runtime Node 1.21.0 • CPU (2 threads)',
    revision: 'ARBO-TEAM/arboTTS v2.6.0 • deba3d8a779f290ce141ebdcfe9c1396e251f1b9', release: 'v2.6.0',
    precision: 'int8', voices: [['nina', 'Nina', 'id']], maxText: 450, modelBytes: 19329003,
    frontend: 'prolingo-vits-id-g2p-v1', redistribution: false,
    assets: [
      ['arbotts_v2_nina_int8.onnx', 19329003, '0415d4d6802ff1447e3edda36375045405f52e86cc56ab04e242a8e5f75280ab'],
      ['arbotts_v2_nina_int8.onnx.json', 5716, '3f28b90e42f8bfde45b00f189708c9b08d51f9b921330e185908945d38ff54ad']
    ] },
  { id: 'piper-cori-medium', lead: '2', host: 'native', runtime: 'Piper 1.9.1 • isolated Python CPU',
    revision: '5e5cbfd83ff2692b1220d72e3effc4a4a62c6dd7', python: 'piper-1.9.1', voices: [['cori', 'Cori', 'en']],
    maxText: 1000, modelBytes: 63221984, redistribution: true,
    assetRoot: 'https://huggingface.co/rhasspy/piper-voices/resolve/5e5cbfd83ff2692b1220d72e3effc4a4a62c6dd7/en/en_GB/cori/medium/',
    assets: [
      ['en_GB-cori-medium.onnx', 63221984, '2e0a55e140de672aa19b182602b407607bd2e6c35fc6020c0b1516053c02e995'],
      ['en_GB-cori-medium.onnx.json', 6354, '7204f5ead17759278419129290e51ebb414f09f7ac6cd0e567532592956bbbac']
    ] },
  { id: 'supertonic3-cpu', lead: '10', host: 'native', runtime: 'Supertonic 1.3.1 • isolated Python CPU',
    revision: '3cadd1ee6394adea1bd021217a0e650ede09a323', python: 'supertonic-1.3.1', maxText: 650, modelBytes: 398075273,
    frontend: 'supertonic-8-steps-300-char-chunks-300ms-pause',
    voices: [['F1', 'F1', 'id'], ['M1', 'M1', 'id'], ['F1', 'F1 · English comparison', 'en'], ['M1', 'M1 · English comparison', 'en']],
    britishProvenance: false, redistribution: false,
    assetRoot: 'https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323/',
    assets: [
      ['onnx/duration_predictor.onnx', 3700147, 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db'],
      ['onnx/text_encoder.onnx', 36416150, 'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff'],
      ['onnx/vector_estimator.onnx', 256534781, '883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c'],
      ['onnx/vocoder.onnx', 101424195, '085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba'],
      ['onnx/tts.json', 8253, '42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09'],
      ['onnx/unicode_indexer.json', 277676, '9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f'],
      ['voice_styles/F1.json', 292046, 'bbdec6ee00231c2c742ad05483df5334cab3b52fda3ba38e6a07059c4563dbc2'],
      ['voice_styles/M1.json', 291748, 'e35604687f5d23694b8e91593a93eec0e4eca6c0b02bb8ed69139ab2ea6b0a5b']
    ] },
  { id: 'edge-online-v2', lead: 'edge', host: 'online', runtime: 'msedge-tts 2.1.1', revision: 'Upstream service version not published', voices: [
    ['en-GB-SoniaNeural', 'Sonia', 'en'], ['en-GB-RyanNeural', 'Ryan', 'en'], ['en-GB-LibbyNeural', 'Libby', 'en'],
    ['id-ID-GadisNeural', 'Gadis', 'id'], ['id-ID-ArdiNeural', 'Ardi', 'id']
  ], maxText: 2400, codec: 'mp3', redistribution: false }
].map(config => ({ codec: 'wav', ...config }));
