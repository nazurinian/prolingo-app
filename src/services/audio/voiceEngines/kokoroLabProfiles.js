export const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
export const KOKORO_MODEL_REVISION = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';

export const KOKORO_PROFILES = Object.freeze({
  'wasm-q8': Object.freeze({
    id: 'wasm-q8', label: 'WASM / CPU · Q8 (~92 MB)', device: 'wasm', dtype: 'q8',
    modelFile: 'model_quantized.onnx'
  }),
  'webgpu-fp32': Object.freeze({
    id: 'webgpu-fp32', label: 'WebGPU / GPU · FP32 (~326 MB)', device: 'webgpu', dtype: 'fp32',
    modelFile: 'model.onnx'
  })
});
