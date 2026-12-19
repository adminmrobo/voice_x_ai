"""6회차 듣기 자료를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

세 캐릭터의 첫 자기소개를 규칙 기반 TTS(tools/voice_tts.py)로 말한다. 값은 voices/voice_design.json v4.

    python tools/make_audio_ep06.py
"""
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from voice_tts import load_voices, speak  # noqa: E402

SR = 22050
OUT = ROOT / "audio" / "ep06"
INTRO = {
    "haru": "안녕하세요! 저는 하루예요. 오늘도 신나게 해 봐요!",
    "sia": "안녕하세요. 저는 시아입니다. 차근차근 설명할게요.",
    "moa": "안녕하세요… 저는 모아예요. 잘 부탁해요.",
}


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / SR:.2f}s")


def main():
    voices = load_voices(v4=True)
    for cid, text in INTRO.items():
        y, info = speak(text, voices[cid], sr=SR, seed=11)
        save(f"{cid}_intro.wav", y * 0.9)


if __name__ == "__main__":
    main()
