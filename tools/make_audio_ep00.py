"""0회차 듣기 자료를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

    python tools/make_audio_ep00.py

모든 소리는 NumPy 계산으로 만든 순음·배음·잡음이다. 같은 씨앗(seed)을 쓰므로
다시 돌려도 같은 파일이 나온다.
"""
import json
import wave
from pathlib import Path

import numpy as np

SR = 22050          # 표본화 주파수(1초에 22,050번 잰다)
DUR = 1.6           # 길이(초)
PEAK = 0.5          # 최대 진폭(0~1), 귀에 편한 크기로 낮춤
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "audio" / "ep00"


def t_axis(dur=DUR):
    return np.arange(int(SR * dur)) / SR


def fade(x, ms=25):
    """앞뒤를 짧게 줄여 '딱' 소리(클릭)를 막는다."""
    n = int(SR * ms / 1000)
    w = np.ones_like(x)
    w[:n] = np.linspace(0, 1, n)
    w[-n:] = np.linspace(1, 0, n)
    return x * w


def norm(x, peak=PEAK):
    return x / np.max(np.abs(x)) * peak


def save(name, x):
    OUT.mkdir(parents=True, exist_ok=True)
    pcm = np.clip(x, -1, 1)
    pcm = (pcm * 32767).astype("<i2")
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print("wrote", name, f"{len(pcm) / SR:.2f}s")


def sine(f, a=1.0, phase=0.0, dur=DUR):
    t = t_axis(dur)
    return a * np.sin(2 * np.pi * f * t + phase)


def harmonic(f0, n=12, tilt=1.0, dur=DUR, vib=0.0):
    """배음 n개를 1/k^tilt 크기로 더한 소리. tilt가 작을수록 밝다."""
    t = t_axis(dur)
    inst = f0 * (1 + vib * np.sin(2 * np.pi * 5.0 * t))   # 살짝 떨림(비브라토)
    ph = 2 * np.pi * np.cumsum(inst) / SR
    x = np.zeros_like(t)
    for k in range(1, n + 1):
        if k * f0 < SR / 2:          # 나이퀴스트(표본화 주파수의 절반)를 넘는 배음은 뺀다
            x += np.sin(k * ph) / k ** tilt
    return x


def main():
    # 1) 순음 세 개: 한 옥타브씩 두 배
    for f in (220, 440, 880):
        save(f"sine_{f}.wav", norm(fade(sine(f))))
    # 2) 세 사인파의 합(같은 '라'의 배음 1·2·4번째)
    save("sum_220_440_880.wav", norm(fade(sine(220) + 0.5 * sine(440) + 0.25 * sine(880))))
    # 3) 라장조 화음(라·도#·미), 평균율 주파수
    chord = sine(220.0) + sine(277.18) + sine(329.63)
    save("chord_a_major.wav", norm(fade(chord)))
    # 4) 데시벨 단계: 같은 440Hz를 0, -6, -12, -18 dB로 차례로
    seg = []
    for db in (0, -6, -12, -18):
        a = 10 ** (db / 20)
        seg.append(fade(sine(440, a, dur=0.7)) * PEAK)
        seg.append(np.zeros(int(SR * 0.15)))
    save("db_steps_440.wav", np.concatenate(seg))
    # 5) 화이트노이즈: 균등 난수 / 정규 난수(Box-Muller)
    rng = np.random.default_rng(20261218)
    n = int(SR * DUR)
    uni = rng.uniform(-1, 1, n)
    u1, u2 = rng.uniform(size=n // 2), rng.uniform(size=n // 2)
    r = np.sqrt(-2 * np.log(1 - u1))           # 1-u1 은 0이 되지 않는다
    gauss = np.concatenate([r * np.cos(2 * np.pi * u2), r * np.sin(2 * np.pi * u2)])
    save("noise_uniform.wav", fade(uni * PEAK * 0.6))
    save("noise_gauss.wav", fade(np.clip(gauss / 4, -1, 1) * PEAK * 1.2))
    # 6) 오늘의 목소리: 하루·시아·모아 높이(F0) 가안
    design = json.loads((ROOT / "voices" / "voice_design.json").read_text(encoding="utf-8"))
    for c in design["characters"]:
        x = harmonic(c["f0_hz"], tilt=c["tilt"], vib=0.006)
        save(f"pitch_{c['id']}.wav", norm(fade(x)))


if __name__ == "__main__":
    main()
