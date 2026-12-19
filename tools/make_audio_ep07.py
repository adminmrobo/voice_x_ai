"""7회차 듣기 자료를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

- 세 캐릭터가 같은 문장을 말한 소리 (규칙 TTS, voice_design.json v4)
- 하루–모아를 목소리 공간에서 반씩 섞은 목소리
- 작은 자기회귀 신경망(tools/neural_toy.py)이 시아의 "아"를 배워 스스로 만든 소리 (8kHz)
또 voices/voice_space.json(목소리 공간 좌표)을 쓴다.

    python tools/make_audio_ep07.py
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from neural_toy import AXES, autocorr_f0, from_z, generate_ar, to_z, train_ar, zdist  # noqa: E402
from voice_tts import load_voices, speak, synth_units  # noqa: E402

SR = 22050
OUT = ROOT / "audio" / "ep07"
LINE = "소리를 듣는 기계, 소리를 만드는 기계."


def save(name, x, sr=SR):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / sr:.2f}s")


def main():
    V = load_voices(v4=True)
    for cid in ("haru", "sia", "moa"):
        y, _ = speak(LINE, V[cid], sr=SR, seed=12)
        save(f"{cid}_line.wav", y * 0.9)
    z = 0.5 * to_z(V["haru"]) + 0.5 * to_z(V["moa"])
    mix = from_z(z, V["moa"]); mix["name"] = "하루–모아 반반"
    y, _ = speak(LINE, mix, sr=SR, seed=12)
    save("mix_haru_moa.wav", y * 0.9)
    # 작은 자기회귀 신경망: 시아의 "아" 1.2초(8kHz)
    ar_sr = 8000
    v = dict(V["sia"], speed=1.0)
    x, info = synth_units([("a", 1.2, 0)], [(0, 1.05), (1.2, 0.92)], v, ar_sr, seed=3)
    x = x[int(ar_sr * 0.12):-int(ar_sr * 0.12)]
    model, losses = train_ar(x, epochs=8)
    g = generate_ar(model, n=4000, temperature=1.0)
    f0, r = autocorr_f0(g[1000:], ar_sr)
    print("AR loss", [round(l, 2) for l in losses], "generated f0", round(f0), "corr", round(r, 2))
    g = g / (np.max(np.abs(g)) + 1e-9) * 0.8
    fade = np.minimum(1, np.minimum(np.arange(len(g)), np.arange(len(g))[::-1]) / 160)
    save("ar_sia_aa.wav", g * fade, ar_sr)
    # 목소리 공간 좌표
    space = {"note": "7회차 목소리 공간. 합성기 손잡이 7개를 축마다 정한 범위로 0~1에 맞춘 좌표(높이는 로그 눈금). 거리는 축마다 0.15로 나눈 차이의 제곱평균제곱근(표준화 거리).",
             "axes": [{"key": k, "lo": lo, "hi": hi, "log": lg} for k, lo, hi, lg in AXES],
             "characters": {cid: [round(float(t), 4) for t in to_z(V[cid])] for cid in ("haru", "sia", "moa")},
             "distances": {f"{a}-{b}": round(zdist(to_z(V[a]), to_z(V[b])), 3) for a, b in (("haru", "sia"), ("haru", "moa"), ("sia", "moa"))},
             "new_voice_rule": "넷째 목소리는 세 캐릭터 모두와 표준화 거리 1.5 이상"}
    (ROOT / "voices" / "voice_space.json").write_text(json.dumps(space, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote voices/voice_space.json", space["distances"])


if __name__ == "__main__":
    main()
