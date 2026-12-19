"""v6 목소리(하루 측정 기준) 듣기 자료를 만든다. 영상 소리는 쓰지 않고 voices/voice_design.json v6 숫자만 쓴다(CC0).

    python tools/make_audio_v6.py   → audio/v6/*.wav
"""
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from voice_tts import load_voices, speak, with_emotion  # noqa: E402

SR = 22050
OUT = ROOT / "audio" / "v6"
INTRO = {"haru": "안녕하세요! 저는 연구실 조수 하루예요. 오늘도 신나게 실험해 볼까요?",
         "sia": "안녕하세요. 저는 인턴 시아입니다. 소리를 숫자로 읽는 일을 좋아해요.",
         "moa": "안녕하세요… 저는 인턴 모아예요. 우리 목소리로 인사하니까 조금 떨려요."}
EMO = {"기본": "오늘 실험 결과가 나왔어요.", "기쁨": "와, 실험이 성공했어요!", "놀람": "어? 이게 정말 된다고요?",
       "슬픔": "이번에도 실패했네요…", "화남": "왜 또 같은 실수를 했어요!", "속삭임": "쉿, 박사님이 주무세요."}
EMO_ID = {"기본": "neutral", "기쁨": "joy", "놀람": "surprise", "슬픔": "sad", "화남": "angry", "속삭임": "whisper"}
# 영어 인사: 우리 합성기는 한국어 규칙으로 말하므로 영어 발음을 한글로 옮겨 적는다(한국어 억양이 섞임)
HELLO_EN = {"haru": ("Hello! I'm Haru, the lab assistant. Let's have fun today!", "헬로우! 아임 하루, 더 랩 어시스턴트. 렛츠 해브 펀 투데이!"),
            "sia": ("Hello. I'm Sia. I love reading sounds as numbers.", "헬로우. 아임 시아. 아이 러브 리딩 사운즈 애즈 넘버즈."),
            "moa": ("Hello... I'm Moa. Nice to meet you.", "헬로우… 아임 모아. 나이스 투 밋 유.")}
TRIO_EN = [("haru", "헬로우, 에브리원! 위 파이널리 해브 아워 보이시즈!"), ("sia", "위 스타티드 프롬 노이즈, 앤드 히어 위 아."),
           ("moa", "땡큐 포 리스닝."), ("haru", "씨 유 넥스트 타임!")]
TRIO = [("haru", "드디어 우리 목소리가 생겼어요!"), ("sia", "하루 목소리에서 출발해서 우리 목소리도 만들었대요."),
        ("moa", "처음 오신 분들, 반가워요."), ("haru", "다음에 또 만나요!")]


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / SR:.2f}s")


def main():
    V = load_voices(); V5 = load_voices(version="v5")
    for c in V:
        save(f"{c}_intro.wav", speak(INTRO[c], V[c], sr=SR, seed=21)[0] * 0.9)
        a = speak("소리를 듣는 기계, 소리를 만드는 기계.", V5[c], sr=SR, seed=12)[0]
        b = speak("소리를 듣는 기계, 소리를 만드는 기계.", V[c], sr=SR, seed=12)[0]
        save(f"{c}_v5_vs_v6.wav", np.concatenate([a, np.zeros(int(0.3 * SR)), b]) * 0.9)
        parts = []
        for k, (e, t) in enumerate(EMO.items()):
            parts += [speak(t, with_emotion(V[c], e), sr=SR, seed=30 + k)[0], np.zeros(int(0.25 * SR))]
            save(f"{c}_{EMO_ID[e]}.wav", parts[-2] * 0.9)
        save(f"{c}_emotions.wav", np.concatenate(parts) * 0.9)
        save(f"{c}_hello_en.wav", speak(HELLO_EN[c][1], V[c], sr=SR, seed=50)[0] * 0.9)
    parts = []
    for i, (c, t) in enumerate(TRIO):
        parts += [speak(t, V[c], sr=SR, seed=40 + i)[0], np.zeros(int(0.15 * SR))]
    save("trio_hello.wav", np.concatenate(parts) * 0.9)
    parts = []
    for i, (c, t) in enumerate(TRIO_EN):
        parts += [speak(t, V[c], sr=SR, seed=60 + i)[0], np.zeros(int(0.15 * SR))]
    save("trio_hello_en.wav", np.concatenate(parts) * 0.9)


if __name__ == "__main__":
    main()
