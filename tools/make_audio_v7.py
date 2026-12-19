"""v7 목소리(모아 = 새 기준 영상 톤, 하루 = 더 나이 든 톤, 시아 = 가장 어른스러운 톤) 듣기 자료를 만든다.
말은 한국어(tools/voice_tts.py)와 영어(tools/voice_en.py) 두 가지만 쓰고, 파일 이름 끝 _ko / _en 으로 나눈다. 영상 소리는 쓰지 않고 voices/voice_design.json v7 숫자만 쓴다(CC0).

    python tools/make_audio_v7.py   → audio/v7/*.wav
"""
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from voice_tts import load_voices, speak, with_emotion  # noqa: E402
from voice_en import speak_en  # noqa: E402

SR = 22050
OUT = ROOT / "audio" / "v7"
INTRO = {"haru": "안녕하세요! 저는 연구실 조수 하루예요. 오늘도 신나게 실험해 볼까요?",
         "sia": "안녕하세요. 저는 인턴 시아입니다. 소리를 숫자로 읽는 일을 좋아해요.",
         "moa": "안녕하세요! 저는 인턴 모아예요. 우리 목소리로 인사하니까 조금 떨려요.",
         "teacher": "안녕하세요. 저는 작화선생이에요. 오늘은 목소리로 그림을 그려 볼까요?"}
EMO_ID = {"기본": "neutral", "기쁨": "joy", "놀람": "surprise", "슬픔": "sad", "화남": "angry", "속삭임": "whisper"}
# 영어: tools/voice_en.py (CMU 발음 사전 + 영어 모음·자음 단위 + 강세 억양)
HELLO_EN = {"haru": "Hello! I'm Haru, the lab assistant. Let's have fun with sound today!",
            "sia": "Hello. I'm Sia, an intern. I love reading sounds as numbers.",
            "moa": "Hello... I'm Moa, an intern too. Speaking in my own voice makes me a little nervous.",
            "teacher": "Hello. I'm the drawing teacher. Let's draw with sound today."}
EMO_EN = {"기본": "The results of today's experiment are ready.", "기쁨": "Wow, the experiment worked!", "놀람": "What? It really works?",
          "슬픔": "It failed again...", "화남": "Why did you make the same mistake again!", "속삭임": "Shh, the professor is sleeping."}
TRIO_EN = [("haru", "Hello, everyone! We finally have our own voices!"), ("sia", "We started from pure noise, and here we are."),
           ("moa", "Thank you for listening."), ("teacher", "Well done, everyone. Now tell your stories with these voices."), ("haru", "See you next time!")]
EMO_KO = {"기본": "오늘 실험 결과가 나왔어요.", "기쁨": "와, 실험이 성공했어요!", "놀람": "네? 정말 되는 거예요?",
          "슬픔": "또 실패했어요…", "화남": "왜 또 같은 실수를 했어요!", "속삭임": "쉿, 교수님 주무세요."}
TRIO = [("haru", "드디어 우리 목소리가 생겼어요!"), ("sia", "사인파 하나에서 출발해서 여기까지 왔어요."),
        ("moa", "처음 오신 분들, 반가워요."), ("teacher", "모두 잘했어요. 이제 이 목소리로 이야기를 들려줘요."), ("haru", "다음에 또 만나요!")]


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / SR:.2f}s")


def main():
    V = load_voices(); V6 = load_voices(version="v6")
    gap = lambda t: np.zeros(int(t * SR))
    for c in V:
        save(f"{c}_hello_ko.wav", speak(INTRO[c], V[c], sr=SR, seed=21)[0] * 0.9)
        save(f"{c}_hello_en.wav", speak_en(HELLO_EN[c], V[c], sr=SR, seed=50)[0] * 0.9)
        if c in V6:
            a = speak("소리를 듣는 기계, 소리를 만드는 기계.", V6[c], sr=SR, seed=12)[0]
            b = speak("소리를 듣는 기계, 소리를 만드는 기계.", V[c], sr=SR, seed=12)[0]
            save(f"{c}_v6_vs_v7.wav", np.concatenate([a, gap(0.3), b]) * 0.9)
        for lang, table, fn in (("ko", EMO_KO, speak), ("en", EMO_EN, speak_en)):
            parts = []
            for k, (e, t) in enumerate(table.items()):
                y = fn(t, with_emotion(V[c], e), sr=SR, seed=30 + k)[0]
                save(f"{c}_{EMO_ID[e]}_{lang}.wav", y * 0.9)
                parts += [y, gap(0.25)]
            save(f"{c}_emotions_{lang}.wav", np.concatenate(parts) * 0.9)
    for name, trio, fn, s0 in (("trio_hello_ko.wav", TRIO, speak, 40), ("trio_hello_en.wav", TRIO_EN, speak_en, 60)):
        parts = []
        for i, (c, t) in enumerate(trio):
            parts += [fn(t, V[c], sr=SR, seed=s0 + i)[0], gap(0.15)]
        save(name, np.concatenate(parts) * 0.9)


if __name__ == "__main__":
    main()
