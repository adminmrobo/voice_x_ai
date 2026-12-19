"""2회차 듣기 자료를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

    python tools/make_audio_ep02.py
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from voice_synth import word  # noqa: E402

SR = 22050
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "audio" / "ep02"


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / SR:.2f}s")


def main():
    design = json.loads((ROOT / "voices" / "voice_design.json").read_text(encoding="utf-8"))
    P = {c["id"]: c for c in design["characters"]}

    def say(w, who, speed=1.0, seed=1):
        c = P[who]
        return word(w, SR, f0=c["f0_hz"], f0_range=c["f0_range"], scale=c["formant_scale"],
                    tilt=c["tilt"], breath=c["breath"], speed=speed, seed=seed) * 0.6

    for who in P:
        for w in ("haru", "sia", "moa"):
            save(f"{who}_says_{w}.wav", say(w, who))
    save("haru_says_haru_fast.wav", say("haru", "haru", speed=1.4, seed=5))
    save("haru_says_haru_slow.wav", say("haru", "haru", speed=0.7, seed=5))


if __name__ == "__main__":
    main()
