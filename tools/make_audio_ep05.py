"""5회차 듣기 자료를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

세 캐릭터가 숨을 섞어 "아"를 말한다. 값은 voices/voice_design.json v3.

    python tools/make_audio_ep05.py
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from voice_synth import utter  # noqa: E402

SR = 22050
OUT = ROOT / "audio" / "ep05"


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / SR:.2f}s")


def main():
    design = json.loads((ROOT / "voices" / "voice_design.json").read_text(encoding="utf-8"))
    for c in design["characters"]:
        x = utter([("a", 0.7)], SR, f0=c["f0_hz"], f0_range=c["f0_range"], scale=c["formant_scale"], tilt=c["tilt"],
                  breath=c["breath"], breath_alpha=c["breath_alpha"], seed=5)
        save(f"{c['id']}_aa_breath.wav", x * 0.9)


if __name__ == "__main__":
    main()
