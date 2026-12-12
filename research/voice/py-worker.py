"""Fixed local Python hosts. Model assets are checked by the Studio before load."""
import base64
import ctypes
import io
import json
from pathlib import Path
import sys
import time
import wave


def send(value):
    print(json.dumps(value, ensure_ascii=True), flush=True)


def current_rss():
    if sys.platform != "win32":
        return None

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
        return counters.rss
    return None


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


def main():
    model, path = sys.argv[1:]
    engines = {"piper-cori-medium": create_piper, "supertonic3-cpu": create_supertonic}
    render = engines[model](Path(path))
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
                "sampledRssBytes": current_rss(),
            })
        except (KeyError, ValueError, OSError, RuntimeError) as error:
            send({"error": str(error)})


if __name__ == "__main__":
    main()
