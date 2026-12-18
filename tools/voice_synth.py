"""코드로 목소리 비슷한 소리를 만드는 작은 합성기 (소스-필터 방식, 외부 데이터 없음).

1회차부터 '분석할 재료'로 쓰고, 6회차에서 이 합성기 자체를 해설한다.
같은 방법을 episodes/01_sound_is_numbers/ep01.js 에서도 그대로 쓴다.
"""
import numpy as np


def resonator(x, freq, bw, sr):
    """2극 공진 필터: freq 근처를 울린다(포먼트 하나)."""
    r = np.exp(-np.pi * bw / sr)
    c1, c2 = 2 * r * np.cos(2 * np.pi * freq / sr), -r * r
    g = 1 - r                       # 대략적인 크기 맞춤
    y = np.zeros_like(x)
    y1 = y2 = 0.0
    for n in range(len(x)):
        v = g * x[n] + c1 * y1 + c2 * y2
        y[n] = v
        y2, y1 = y1, v
    return y


def glottal(f0_start, f0_end, dur, sr, rng, jitter=0.004):
    """성대 떨림(소스): 주기마다 한 번씩 치는 펄스를 부드럽게 다듬은 것."""
    n = int(sr * dur)
    x = np.zeros(n)
    t = 0.0
    while True:
        pos = int(t * sr)
        if pos >= n:
            break
        x[pos] = 1.0
        f0 = f0_start + (f0_end - f0_start) * pos / n
        t += 1.0 / f0 * (1 + jitter * rng.standard_normal())
    for _ in range(2):              # 고음 쪽으로 갈수록 약해지게(성대 펄스의 기울기)
        x = one_pole(x, 0.95)
    return np.diff(x, prepend=0.0)  # 입술에서 퍼져 나가는 효과(고음 +6dB/옥타브)


def one_pole(x, a):
    y = np.zeros_like(x)
    p = 0.0
    for n in range(len(x)):
        p = (1 - a) * x[n] + a * p
        y[n] = p
    return y


def vowel(f0, formants, dur, sr, rng, f0_end=None):
    src = glottal(f0, f0_end or f0 * 0.92, dur, sr, rng)
    y = src
    for F, B in formants:
        y = resonator(y, F, B, sr)
    return y


def envelope(n, sr, attack=0.03, release=0.06):
    e = np.ones(n)
    a, r = int(sr * attack), int(sr * release)
    e[:a] = np.linspace(0, 1, a)
    e[-r:] = np.linspace(1, 0, r)
    return e


def fricative_s(dur, sr, rng):
    """'ㅅ': 화이트노이즈를 높은 주파수 공진에 통과시킨 소리."""
    n = int(sr * dur)
    w = rng.standard_normal(n)
    y = resonator(np.diff(w, prepend=0.0), min(5500, sr * 0.4), 2500, sr)
    return y * envelope(n, sr, 0.04, 0.03)


A_FORMANTS = [(800, 80), (1200, 90), (2500, 120), (3500, 200)]   # 모음 '아'의 대략적인 포먼트


def saa(sr=22050, f0=220, scale=1.0, seed=1):
    """'사아': 침묵 0.25초 + ㅅ 0.18초 + 아 0.5초 + 침묵 0.25초."""
    rng = np.random.default_rng(seed)
    sil = np.zeros(int(sr * 0.25))
    s = fricative_s(0.18, sr, rng)
    a = vowel(f0, [(F * scale, B) for F, B in A_FORMANTS], 0.5, sr, rng)
    a = a / np.max(np.abs(a)) * envelope(len(a), sr)
    s = s / np.max(np.abs(s)) * 0.35
    return np.concatenate([sil, s, a, sil])
