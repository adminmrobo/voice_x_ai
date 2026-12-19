"""3회차 듣기 자료를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

    python tools/make_audio_ep03.py
"""
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sfx import bell, clap, rain, whistle  # noqa: E402
from voice_synth import utter  # noqa: E402

SR = 22050
OUT = Path(__file__).resolve().parent.parent / "audio" / "ep03"
SIA = dict(f0=230, f0_range=0.10, scale=1.0, tilt=1.0, breath=0.0)


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / SR:.2f}s")


def main():
    rng = np.random.default_rng(3)
    for name, fn, d in [("clap", clap, 0.6), ("whistle", whistle, 0.6), ("rain", rain, 1.0), ("bell", bell, 1.0)]:
        save(name + ".wav", fn(SR, d, rng))
    n = int(SR * 1.6); mix = np.zeros(n)
    mix += rain(SR, 1.6, rng) * 0.6
    c = clap(SR, 0.5, rng); mix[int(SR * 0.1):int(SR * 0.1) + len(c)] += c
    sp = utter([("m", 0.08), ("o", 0.16), ("r", 0.06), ("u", 0.18)], SR, seed=4, **SIA)[int(SR * 0.15):-int(SR * 0.15)]
    sp = sp / np.max(np.abs(sp)) * 0.8; mix[int(SR * 0.8):int(SR * 0.8) + len(sp)] += sp
    save("mix_rain_clap_speech.wav", mix / np.max(np.abs(mix)) * 0.9)


if __name__ == "__main__":
    main()
