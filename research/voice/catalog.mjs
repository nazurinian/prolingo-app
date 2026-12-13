import { KOKORO_MODEL_REVISION as kokoroRevision } from '../../src/services/audio/voiceEngines/kokoroLabProfiles.js';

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
  [3, 'Kitten', 'KittenTTS 0.8 Nano INT8', 'en', kitten('kitten-tts-nano-0.8-int8'), 'Apache-2.0 model and Sherpa bundle', 'available', 'Pinned Sherpa CPU conversion. Bundled voices have unverified British provenance.'],
  [4, 'Kitten', 'KittenTTS 0.8 Micro', 'en', kitten('kitten-tts-micro-0.8'), 'Apache-2.0 model and Sherpa bundle', 'available', 'Pinned Sherpa CPU conversion. Generic English size/quality comparison.'],
  [5, 'Kitten', 'KittenTTS 0.8 Mini', 'en', kitten('kitten-tts-mini-0.8'), 'Apache-2.0 model and Sherpa bundle', 'available', 'Pinned Sherpa CPU conversion. Generic English size/quality comparison.'],
  [6, 'Kitten', 'Kitten TTS 2 Mini', 'en', kitten('kitten-tts-2-mini'), 'Review Mini release and preset terms', 'adapter', 'The downloadable Mini lists 16 languages and omits Indonesian. English needs its own v2 frontend and a defined British preset. The hosted model has a separate language list.'],
  [7, 'Kitten', 'Kitten TTS 2 Nano / Pico', 'en', 'https://github.com/KittenML/KittenTTS/blob/main/docs/kitten-tts-2-tiny.md', 'Pico model card Apache-2.0; verify each release and preset', 'adapter', 'Two distinct exports. Pico at a5632deac7d92f6178db814d933eba746a97f2dc is a candidate for the v2 frontend; confirm GB voice support for each export.'],
  [8, 'Pocket TTS', 'Pocket TTS', 'en', gh('kyutai-labs/pocket-tts'), 'Kyutai weights and supplied Alba prompt CC BY 4.0; Sherpa conversion local review', 'available', 'Pinned Sherpa January INT8 conversion with a single publisher-provided reference. British accent needs confirmation.'],
  [9, 'Supertonic', 'Supertonic 2', 'en', hf('Supertone/supertonic-2'), 'OpenRAIL model card', 'deferred', 'Use v3 for an Indonesian comparison first; v2 remains a separate release.'],
  [10, 'Supertonic', 'Supertonic 3', 'en id', hf('Supertone/supertonic-3'), 'OpenRAIL-M model weights', 'available', 'Pinned ONNX bundle with listed Indonesian support. English voices lack verified British accent provenance.'],
  [11, 'Melo', 'MeloTTS English', 'en', gh('myshell-ai/MeloTTS'), 'MIT project; review ONNX conversion', 'adapter', 'The upstream EN-BR speaker is applicable. The ONNX route requires graph and speaker-index parity plus its external multilingual text frontend.'],
  [12, 'MOSS', 'MOSS-TTS-Nano', 'en', gh('OpenMOSS/MOSS-TTS-Nano'), 'Review checkpoint and reference rights', 'rights', 'Choose an exact model plus audio tokenizer and an authorised British stock/reference voice before executing the local runtime.'],
  [13, 'Chatterbox', 'Chatterbox Nano', 'en', hf('ResembleAI/chatterbox-nano'), 'MIT model card', 'adapter', 'Revision 71ccd1d0081b430592cea481f4307e764e07bc64 identified. Pin a Windows runtime and resolve British stock/reference provenance.'],
  [14, 'Coqui', 'VITS VCTK', 'en', gh('coqui-ai/TTS/blob/dev/TTS/.models.json'), 'Apache-2.0 upstream model; output provenance review pending', 'adapter', 'Sherpa conversion acquired and fingerprinted. The converted bundle omits the numbered speaker map; the upstream project reports speaker/metadata mismatches. A traceable GB voice and compatible frontend remain open.'],
  [15, 'Phonon', 'Gradium Phonon 31M English', 'en', hf('gradium/phonon-31m-en'), 'Apache-2.0 model card', 'adapter', 'Revision 0a1604157a6c659480e779361a61f809451d0d49 identified; confirm the isolated ptts Windows backend and an eligible British preset.'],
  [16, 'Arbo', 'ArboTTS Standard', 'id en', `${arbo}/releases/tag/v2.0.0`, 'MIT project; output redistribution review pending', 'available', 'The v2.0 Standard graph exposes one Indonesian voice. Bilingual project routes and software personas do not establish a separate British voice for this artifact.'],
  [17, 'Arbo', 'ArboTTS Small', 'id', `${arbo}/releases/tag/v2.1.0`, 'MIT project; output redistribution review pending', 'available', 'The v2.1 Small graph defines two Indonesian speaker IDs. Software DSP personas are outside the ONNX comparison.'],
  [18, 'Arbo', 'ArboTTS Paradee-8M', 'id', `${arbo}/releases/tag/v2.4.0`, 'MIT project; output redistribution review pending', 'available', 'Pinned v2.4.0 INT8 graph and vocabulary. Ardi is the baked-in Indonesian voice.'],
  [19, 'Arbo', 'ArboTTS Piperlite', 'id en', arbo, 'Verify teacher and distilled weight terms', 'rights', 'C99 INT8 deployment is a distinct embedded runtime, not an ONNX dtype.'],
  [20, 'Arbo', 'ArboTTS Nina', 'id', `${arbo}/releases/tag/v2.6.0`, 'MIT project; output redistribution review pending', 'available', 'Nina VITS v2.6.0 INT8 19,329,003 bytes. FP32 sibling is a separate 63,516,051-byte checkpoint.'],
  [21, 'Laras', 'LarasTTS', 'id', gh('Urdemonlord/laras-tts/releases/tag/v0.2.1'), 'MIT/Apache-2.0 code, CC BY 4.0 weights, CC0 reference', 'available', 'Pinned local Rust ONNX CLI, with the fixed Indonesian Common Voice prompt and one take per target.'],
  [22, 'Pocket TTS', 'Pocket TTS Indonesian', 'id', hf('anak10thn/pocket-tts-indonesian/tree/382fe85ca848546efb04bf1b7fdba78c6396e2ce'), 'CC BY 4.0 model card; CC0 bundled prompts', 'adapter', 'The six-layer INT8 artifact is exercised through lead 21 (Laras). The independent PocketTTS.cpp and PyTorch runtimes have no Studio qualification.'],
  [23, 'Coqui', 'Wikidepia Indonesian TTS 1.2', 'id', gh('Wikidepia/indonesian-tts/releases'), 'Verify release weights and speaker terms', 'rights', 'v1.2 multi-speaker checkpoint; verify distribution and one named voice.'],
  [24, 'MMS', 'Meta MMS Indonesian', 'id', hf('facebook/mms-tts-ind'), 'CC BY-NC 4.0', 'available', 'Single Indonesian voice. Separately pinned community Q8 conversion, private noncommercial research.'],
  [25, 'F5', 'F5-TTS Indo V2', 'id', hf('Eempostor/F5-TTS-INDO-FINETUNE-V2'), 'Review base and fine-tune terms', 'rights', 'Community checkpoint identified; need licence chain and approved reference before use.'],
  [26, 'Qwen', 'Qwen3-TTS Indonesian fine-tune', 'id', qwen, 'Unverified community weights', 'unresolved', 'Separate from the official stock models. Require a pinned Indonesian checkpoint with clear terms.'],
  [27, 'VoxCPM', 'VoxCPM2', 'en id', hf('openbmb/VoxCPM2'), 'Apache-2.0 model card', 'adapter', 'Indonesian is documented. Upstream estimates about 8 GB VRAM for a GPU route. A pinned local environment and measured memory headroom or a supported CPU route are pending.'],
  [28, 'Qwen', 'Qwen3-TTS 0.6B', 'en', hf('Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice'), 'Apache-2.0 stock model', 'deferred', 'Stock revision 85e237c12c027371202489a0ec509ded67b5e4b5 includes English; the published speakers do not establish a British preset.'],
  [29, 'Qwen', 'Qwen3-TTS 1.7B', 'en', hf('Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice'), 'Apache-2.0 stock model', 'deferred', 'The stock speaker list has the same accent evidence gap as 0.6B. Revisit if a named GB preset or authorised fixed Base reference becomes available.'],
  [30, 'Chatterbox', 'Chatterbox Turbo', 'en', chat, 'MIT project; voice provenance unresolved', 'adapter', 'Separate English path from Nano. Pin a Windows PyTorch stack and an eligible default/fixed British voice.'],
  [31, 'Chatterbox', 'Chatterbox Multilingual', 'en', chat, 'MIT project; voice provenance unresolved', 'deferred', 'The published multilingual list omits Indonesian. English requires a named British configuration with traceable rights.'],
  [32, 'OmniVoice', 'OmniVoice', 'en id', hf('k2-fsa/OmniVoice/tree/3fc979d1cd72492cd679c5ac2611e0d7ac047ba1'), 'Apache-2.0 code and CC BY-NC weights', 'available', 'Pinned Windows CPU voice-design experiment with a British instruction or Indonesian language conditioning. Accent and guest speaker consistency require Owner listening.'],
  [33, 'MOSS', 'MOSS-TTS', 'en', gh('OpenMOSS/MOSS-TTS'), 'Verify exact checkpoint and voice', 'deferred', 'Separate model family from Nano. Revisit after identifying a project-relevant voice and a pinned desktop inference path.'],
  [34, 'Parler', 'Parler-TTS', 'en', hf('parler-tts/parler-tts-mini-v1'), 'Apache-2.0 Mini v1 model card', 'adapter', 'Revision 0392b9451a601e528fd863bbb0598431fee810d9 identified. Requires a reviewed local Torch stack and a fixed British-setting voice description.'],
  [35, 'StyleTTS2', 'StyleTTS2', 'en', gh('yl4579/StyleTTS2'), 'Checkpoint and voice rights vary', 'rights', 'Identify exact VCTK/English weights and eligible speaker before trial.'],
  ['edge', 'Edge', 'Edge TTS online reference', 'en id', gh('andresayac/msedge-tts'), 'Online service, local research only', 'available', 'Original MP3; network latency stays out of local rankings.'],
  ['sapi', 'Windows', 'Windows Speech (native control)', 'en', 'https://learn.microsoft.com/dotnet/api/system.speech.synthesis.speechsynthesizer', 'Installed Windows voice; distribution not cleared', 'available', 'Microsoft Hazel Desktop is an en-GB system voice; non-neural control.']
];
export const candidates = rows.map(([id, family, name, languages, source, license, gate, reason]) =>
  ({ id: String(id), family, name, languages: languages.split(' '), source, license, gate, reason }));
const kokoroVoices = [
  ['bf_emma', 'Emma', 'en'], ['bf_isabella', 'Isabella', 'en'], ['bm_george', 'George', 'en'], ['bm_daniel', 'Daniel', 'en']
];
const sherpaBase = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/';
const sherpa = (id, lead, bundle, compressedBytes, digest, expandedBytes, options) => ({
  id, lead, host: 'native', python: 'sherpa-2.0.4', runtime: 'Sherpa-ONNX 2.0.4 · isolated Python CPU (2 threads)',
  revision: `sherpa-onnx/tts-models/${bundle} · ${digest}`,
  assetRoot: sherpaBase, assets: [[bundle + '.tar.bz2', compressedBytes, digest]],
  bundle: { name: bundle, expandedBytes }, maxText: 500, ...options
});
const kittenVoices = [['2', 'Bruno', 'en'], ['3', 'Luna', 'en']];
const kittenConfigs = {
  voices: kittenVoices, britishProvenance: false, redistribution: true,
  frontend: 'sherpa-kitten-en-us-lexicon-8b67ae54-v1',
  reference: [sherpaBase, ['lexicon-en-us.txt', 6305773, '8b67ae549a465eee78f92ecb74644ad90c3c58ce65f19c68baf85878a10ef73a']]
};
const arboId = (id, lead, release, voices, assets) => ({
  id, lead, release, voices, assets, host: 'native', precision: 'fp32', revision: `ARBO-TEAM/arboTTS ${release}`,
  runtime: 'ONNX Runtime Node 1.21.0 · CPU (2 threads)', maxText: 450,
  modelBytes: assets[0][1], frontend: 'prolingo-vits-id-g2p-v1', redistribution: false, privateReview: true
});
const pocketIdRevision = '382fe85ca848546efb04bf1b7fdba78c6396e2ce';
const larasRevision = 'abf3b850e5004f7a551bd3577dfed8ee3ff42dad';
const omniRevision = '3fc979d1cd72492cd679c5ac2611e0d7ac047ba1';
export const configurations = [
  { id: 'omnivoice-cpu-fp32', lead: '32', host: 'native', python: 'omnivoice-0.2.1',
    runtime: 'OmniVoice 0.2.1 · PyTorch 2.8.0 CPU (4 threads)', revision: omniRevision,
    precision: 'fp32', maxText: 500, modelBytes: 3256009740, executeTimeoutMs: 240000,
    frontend: 'omnivoice-locale-voice-design-16steps-seed42-v1', redistribution: false, privateReview: true,
    voices: [['female-gb', 'Designed female · British instruction', 'en'], ['male-gb', 'Designed male · British instruction', 'en'],
      ['female-id', 'Designed female · Indonesian', 'id'], ['male-id', 'Designed male · Indonesian', 'id']],
    assetRoot: `https://huggingface.co/k2-fsa/OmniVoice/resolve/${omniRevision}/`,
    assets: [
      ['audio_tokenizer/config.json', 2531, 'eefb20806f7104e77c9a5277c9df0f9bb8826b08eb1d4e8ab2b9829b6ef9fac1'],
      ['audio_tokenizer/model.safetensors', 805665628, 'fe7c5e8785e0a05833e1bfc3e002ec7f55af21e306b2e7154a448c1f54ccfb0d'],
      ['audio_tokenizer/preprocessor_config.json', 206, 'ae61eea88558608ee2fa86d2aec9fce8d99a5ff75d09cb7651ccce21ae1d9084'],
      ['chat_template.jinja', 4168, 'a55ee1b1660128b7098723e0abcd92caa0788061051c62d51cbe87d9cf1974d8'],
      ['config.json', 2238, '5e359117e13b420c5e0c925d4aba650d624767131f1d1746928f8b850d5dc372'],
      ['model.safetensors', 2450344112, '730839316de585f4c8298ec0e1712efc10fb19c6fa4e36eb741cb8d51ebcf6aa'],
      ['tokenizer.json', 11423986, '408f669b7e2b045fdf54201d815bd364e6667dbd845115da81239c40bc6dcfd1'],
      ['tokenizer_config.json', 533, '49f78845596a82bf15c83673794bdf9f76f812b11f60ab6a2239d9be65b00676']
    ] },
  { id: 'laras-id-int8', lead: '21', host: 'native',
    runtime: 'Laras ONNX v0.2.1 · Rust CPU CLI (2 threads)', revision: `${larasRevision} / Pocket ID @${pocketIdRevision}`,
    runtimeRevision: larasRevision, runtimeFolder: 'laras-0.2.1', executable: 'bin/laras_onnx.exe',
    precision: 'mixed-int8', maxText: 500, modelBytes: 164066504, assetFolder: 'pocket-sherpa-id',
    voices: [['cv-id-19961910', 'Common Voice ID · 19961910', 'id']], redistribution: false, privateReview: true,
    frontend: 'laras-id-prepare-text-cli-v0.2.1-takes1-seed42',
    assetRoot: `https://huggingface.co/anak10thn/pocket-tts-indonesian/resolve/${pocketIdRevision}/`,
    assets: [
      ['onnx/flow_lm_flow_int8.onnx', 9935594, '5160e2a82d0ce3839c048b3da413ab8c2fa330202a7dd00b55fe81934b8e0791'],
      ['onnx/flow_lm_main_int8.onnx', 75865936, 'dba97a71fdb9f099165298f930936d170a42d14967d1fb0ab6853a84a7fef026'],
      ['onnx/mimi_decoder_int8.onnx', 22616918, 'a05a81992037d3322e8945c3c7884e7a1f31b31932bdb550e5ee2861f2a6f79d'],
      ['onnx/mimi_encoder.onnx', 39259746, 'ec1ec959af10d161776a4385043448409e371312ceed5d7ff2ee7e47c24b766a'],
      ['onnx/text_conditioner.onnx', 16388310, 'f3927e4c01994d1aaad306820aead1033cabc30bb3ac43469ff9919a3d2006e7'],
      ['onnx/tokenizer.model', 311347, '3ae0af2658bf8f54c6720603b4d965cad97d67cb0f245636d0eb23ff4f865fd8'],
      ['onnx/bos_before_voice.npy', 4224, '2c52fe74873052f8daa1d0e6ff079c474b184ec2165c20cc4e5bca41ff9bbf0c'],
      ['onnx/bundle.json', 497, 'a777975cbbd61eaab340fcfeb71b2f77f2f8f236ce296657587db1769faeb710'],
      ['voices/common_voice_id_19961910.mp3', 36909, '3634489c1d07479c2c758e5c197a96bb66077d110e636040edaeb18a41ab7f12']
    ] },
  sherpa('kitten-nano-08', '3', 'kitten-nano-en-v0_8-int8', 31220690,
    '6fa5be852612ce761094ba74ee6123b4fc4acfefa79bf64dc63acae4a83af2fd', 45652547,
    { ...kittenConfigs, precision: 'int8', modelBytes: 24370878 }),
  sherpa('kitten-micro-08', '4', 'kitten-micro-en-v0_8', 44423643,
    '85faaea7511ca9d1d2f251fed0a4553bdf0d1ee046102fa60ddd8046c751f76f', 62667538,
    { ...kittenConfigs, precision: 'fp32', modelBytes: 41385869 }),
  sherpa('kitten-mini-08', '5', 'kitten-mini-en-v0_8', 67547594,
    '518f9b130320f690d5b5476df77bde4215fca67773cda16710318e5081234b9d', 99550582,
    { ...kittenConfigs, precision: 'fp32', modelBytes: 78268913 }),
  sherpa('pocket-sherpa-en-int8', '8', 'sherpa-onnx-pocket-tts-int8-2026-01-26', 98337865,
    'f4da7c7bd465f7b91e89191487fe90504396a51d6f0bcf94d0787633e2657293', 203216213,
    { precision: 'mixed-int8', modelBytes: 198098735, maxText: 500, britishProvenance: false,
      redistribution: false, privateReview: true, voices: [['alba', 'Alba · fixed publisher prompt', 'en']],
      frontend: 'sherpa-pocket-fixed-alba-casual-46264e83cb99-v1',
      reference: ['https://huggingface.co/kyutai/tts-voices/resolve/323332d33f997de8394f24a193e1a76df720e01a/',
        ['alba-mackenna/casual.wav', 958542, '46264e83cb99115c3d210260e029117566d9c64f20266d10daa78107759ede3e']] }),
  { id: 'mms-ind-q8', lead: '24', host: 'native', worker: 'mms-worker.mjs',
    runtime: 'Transformers.js 3.8.1 · ONNX Runtime Node CPU (2 threads)', maxText: 500,
    revision: 'payam1394/traxlate-mms-tts-ind@0129d3a400b90d51b598e7a46f10c9019aefdb5d',
    precision: 'q8', voices: [['mms-ind', 'MMS Indonesian', 'id']], redistribution: false, privateReview: true,
    modelBytes: 38295961, frontend: 'transformersjs-mms-unmodified-text-v1',
    assetRoot: 'https://huggingface.co/payam1394/traxlate-mms-tts-ind/resolve/0129d3a400b90d51b598e7a46f10c9019aefdb5d/',
    assets: [
      ['config.json', 1803, '9ac8bf872bfa9657227c3e023adb1bfd28223c73b9116eaa4efc983d466ebaef'],
      ['tokenizer.json', 2133, '6731cf6671b7be1433f028430c5de11959be36083f0e6ed83bdf4848b7277459'],
      ['tokenizer_config.json', 711, '10c9184a70a2d1f9575b5b7b3c95adfc5b5ab56c06d8672628750f38ac1edcc9'],
      ['onnx/model_quantized.onnx', 38295961, 'ac381fb1438249768d8431fb5d181fdf687835391b487de132527440b853eb1f']
    ] },
  arboId('arbo-standard-v2', '16', 'v2.0.0', [['arbo', 'Arbo', 'id']], [
    ['arbotts_v1.onnx', 63516051, '752ead6795d369064fd957ff0aeed62d851f559289d30c0fe73bf70f2632192b'],
    ['arbotts_v1.onnx.json', 7994, 'cadd94c06f27a201dc5174f07a5f4887a24f88b5f182cec055c6beba0b5ed51b']
  ]),
  arboId('arbo-small-v21', '17', 'v2.1.0', [['arbo', 'Arbo', 'id'], ['arba', 'Arba', 'id']], [
    ['arbotts_small.onnx', 32806261, '8fe4f5e9edf68f5c758ba7e4e45c817a6669ea602a1b4afe3495e1bfc1b0feb8'],
    ['arbotts_small.onnx.json', 5878, '747d9326512a9ffdae36fb4115b127df4391b89353b0f33759ba56ab2ad204f1']
  ]),
  { id: 'kokoro-webgpu-fp32', lead: '1', host: 'browser', runtime: 'Kokoro JS 1.2.1 • ORT WebGPU', revision: kokoroRevision, precision: 'fp32', profile: 'webgpu-fp32', voices: kokoroVoices, maxText: 450, modelBytes: 325532232, redistribution: true },
  { id: 'kokoro-wasm-q8', lead: '1', host: 'browser', runtime: 'Kokoro JS 1.2.1 • ORT WASM', revision: kokoroRevision, precision: 'q8', profile: 'wasm-q8', voices: kokoroVoices, maxText: 450, modelBytes: 92361116, redistribution: true },
  { id: 'kokoro-webgpu-fp16-b1a', lead: '1', host: 'browser', runtime: 'Kokoro JS 1.2.1 • ORT WebGPU', revision: kokoroRevision, precision: 'fp16', modelBytes: 163234740, voices: kokoroVoices, blocked: 'B1-A worker emitted non-finite PCM on first inference.' },
  { id: 'windows-hazel', lead: 'sapi', host: 'native', runtime: 'Windows System.Speech', revision: 'Windows 10 • SAPI Desktop', voices: [['Microsoft Hazel Desktop', 'Hazel', 'en']], maxText: 2400, redistribution: false },
  { id: 'arbo-paradee-int8', lead: '18', host: 'native', runtime: 'ONNX Runtime Node 1.21.0 • CPU (2 threads)',
    revision: 'ARBO-TEAM/arboTTS v2.4.0', release: 'v2.4.0', precision: 'int8', voices: [['ardi', 'Ardi', 'id']], maxText: 450,
    frontend: 'prolingo-paradee-id-g2p-v1', redistribution: false, privateReview: true,
    assets: [
      ['arbo_paradee_8m.onnx', 9037971, '0a858866e77923cc2f8f18dbcad2c398db4c99d60d39725ffd544f5f829d418c'],
      ['vocab.json', 1489, '2f463e209782e9a97c84c29bb7e6267a5eb9569db525e6b83d170d4a5ff73721']
    ], modelBytes: 9037971 },
  { id: 'arbo-nina-int8', lead: '20', host: 'native', runtime: 'ONNX Runtime Node 1.21.0 • CPU (2 threads)',
    revision: 'ARBO-TEAM/arboTTS v2.6.0 • deba3d8a779f290ce141ebdcfe9c1396e251f1b9', release: 'v2.6.0',
    precision: 'int8', voices: [['nina', 'Nina', 'id']], maxText: 450, modelBytes: 19329003,
    frontend: 'prolingo-vits-id-g2p-v1', redistribution: false, privateReview: true,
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
    britishProvenance: false, redistribution: false, privateReview: true,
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
