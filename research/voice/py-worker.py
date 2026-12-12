"""Fixed local Python hosts. Model assets are checked by the Studio before load."""
import base64
import ctypes
import io
import json
from pathlib import Path
import subprocess
import sys
import time
import wave


def send(value):
    print(json.dumps(value, ensure_ascii=True), flush=True)


def memory_usage():
    if sys.platform != "win32":
        return {}

    class MemoryCounters(ctypes.Structure):
        _fields_ = [("size", ctypes.c_ulong), ("faults", ctypes.c_ulong)] + [
            (field, ctypes.c_size_t) for field in (
                "peak_rss", "rss", "peak_paged", "paged", "peak_nonpaged",
                "nonpaged", "pagefile", "peak_pagefile"
            )
        ]

    query = ctypes.windll.psapi.GetProcessMemoryInfo
    query.argtypes = [ctypes.c_void_p, ctypes.POINTER(MemoryCounters), ctypes.c_ulong]
    counters = MemoryCounters()
    counters.size = ctypes.sizeof(counters)
    ctypes.windll.kernel32.GetCurrentProcess.restype = ctypes.c_void_p
    if query(ctypes.windll.kernel32.GetCurrentProcess(), ctypes.byref(counters), counters.size):
        return {"sampledRssBytes": counters.rss, "peakProcessRssBytes": counters.peak_rss}
    return {}


def create_piper(folder):
    from piper import PiperVoice

    voice = PiperVoice.load(folder / "en_GB-cori-medium.onnx", use_cuda=False)

    def render(request, target):
        if request["voice"] != "cori" or request["language"] != "en":
            raise ValueError("This Piper host supports only the checked Cori voice.")
        with wave.open(target, "wb") as wav:
            voice.synthesize_wav(request["text"], wav)
        return {"segmentation": "piper-default-sentence-frontend"}

    return render


def create_supertonic(folder):
    import numpy as np
    import soundfile
    from supertonic import TTS

    engine = TTS(model="supertonic-3", model_dir=folder, auto_download=False,
                 intra_op_num_threads=2, inter_op_num_threads=1)
    styles = {voice: engine.get_voice_style_from_path(folder / "voice_styles" / (voice + ".json"))
              for voice in ("F1", "M1")}

    def render(request, target):
        predicted, _duration = engine.synthesize(
            request["text"], voice_style=styles[request["voice"]], lang=request["language"],
            total_steps=8, speed=1.0, max_chunk_length=300, silence_duration=0.3,
        )
        pcm = np.squeeze(predicted)
        if pcm.ndim != 1 or not np.isfinite(pcm).all():
            raise ValueError("Supertonic produced invalid mono PCM.")
        soundfile.write(target, pcm, engine.sample_rate, format="WAV", subtype="PCM_16")
        return {"segmentation": "supertonic-300-char-chunker", "silenceMs": 300, "steps": 8}

    return render


def create_omnivoice(folder):
    import os
    os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1")
    import numpy as np
    import soundfile
    import torch
    from omnivoice import OmniVoice

    torch.set_num_threads(4)
    torch.set_num_interop_threads(1)
    engine = OmniVoice.from_pretrained(str(folder), local_files_only=True, device_map="cpu",
                                       dtype=torch.float32, load_asr=False)
    instructions = {
        ("en", "female-gb"): "female, british accent",
        ("en", "male-gb"): "male, british accent",
        ("id", "female-id"): "female",
        ("id", "male-id"): "male",
    }

    def render(request, target):
        instruction = instructions[(request["language"], request["voice"])]
        torch.manual_seed(42)
        with torch.inference_mode():
            outputs = engine.generate(text=request["text"], language=request["language"], instruct=instruction,
                                      speed=1.0, num_step=16)
        pcm = np.asarray(outputs[0])
        if pcm.ndim != 1 or not np.isfinite(pcm).all():
            raise ValueError("OmniVoice produced invalid mono PCM.")
        soundfile.write(target, pcm, engine.sampling_rate, format="WAV", subtype="PCM_16")
        return {"segmentation": "omnivoice-default", "seed": 42, "steps": 16, "voiceInstruction": instruction}

    return render


def create_sherpa(model, folder):
    import sherpa_onnx as sherpa

    bundle = folder / "unpacked"
    if model.startswith("kitten-"):
        graph = "model.int8.onnx" if model == "kitten-nano-08" else "model.onnx"
        selected = {"kitten": sherpa.OfflineTtsKittenModelConfig(
            model=str(bundle / graph), voices=str(bundle / "voices.bin"),
            tokens=str(bundle / "tokens.txt"), lexicon=str(folder / "lexicon-en-us.txt"))}
        reference = None
        segmentation = "sherpa-kitten-en-us-lexicon"
    else:
        selected = {"pocket": sherpa.OfflineTtsPocketModelConfig(**{
            label: str(bundle / filename) for label, filename in {
                "lm_flow": "lm_flow.int8.onnx", "lm_main": "lm_main.int8.onnx",
                "encoder": "encoder.onnx", "decoder": "decoder.int8.onnx",
                "text_conditioner": "text_conditioner.onnx", "vocab_json": "vocab.json",
                "token_scores_json": "token_scores.json",
            }.items()
        })}
        pcm = subprocess.run([
            "ffmpeg", "-v", "error", "-i", str(folder / "alba-mackenna/casual.wav"),
            "-ac", "1", "-ar", "24000", "-f", "s16le", "pipe:1",
        ], capture_output=True, check=True, timeout=15).stdout
        reference = memoryview(pcm).cast("h")
        segmentation = "sherpa-pocket-fixed-publisher-prompt"
    config = sherpa.OfflineTtsConfig(
        model=sherpa.OfflineTtsModelConfig(**selected, num_threads=2, provider="cpu"),
        max_num_sentences=1,
    )
    engine = sherpa.OfflineTts(config)

    def render(request, target):
        options = sherpa.GenerationConfig()
        options.speed = 1.0
        if reference is None:
            options.sid = int(request["voice"])
        else:
            if request["voice"] != "alba":
                raise ValueError("Only the fixed publisher reference may be used.")
            options.reference_audio = [sample / 32768 for sample in reference]
            options.reference_sample_rate = 24000
            options.num_steps = 6
        audio = engine.generate(request["text"], options)
        if not audio.samples:
            raise ValueError("Sherpa returned no PCM.")
        from math import isfinite
        from array import array
        if not all(isfinite(sample) for sample in audio.samples):
            raise ValueError("Sherpa returned non-finite PCM.")
        pcm16 = array("h", (round(max(-1, min(1, x)) * 32767) for x in audio.samples))
        if sys.byteorder != "little":
            pcm16.byteswap()
        with wave.open(target, "wb") as wav:
            wav.setparams((1, 2, audio.sample_rate, 0, "NONE", "not compressed"))
            wav.writeframes(pcm16.tobytes())
        return {"segmentation": segmentation}

    return render


def main():
    model, path = sys.argv[1:]
    engines = {"piper-cori-medium": create_piper, "supertonic3-cpu": create_supertonic,
               "omnivoice-cpu-fp32": create_omnivoice}
    render = engines[model](Path(path)) if model in engines else create_sherpa(model, Path(path))
    send({"ready": True})
    for line in sys.stdin:
        try:
            request = json.loads(line)
            start = time.perf_counter()
            cpu = time.process_time()
            buffer = io.BytesIO()
            metrics = render(request, buffer)
            send({
                **metrics,
                "bytes": base64.b64encode(buffer.getvalue()).decode("ascii"),
                "inferenceMs": round((time.perf_counter() - start) * 1000),
                "cpuMs": round((time.process_time() - cpu) * 1000),
                **memory_usage(),
            })
        except (KeyError, ValueError, OSError, RuntimeError) as error:
            send({"error": str(error)})


if __name__ == "__main__":
    main()
