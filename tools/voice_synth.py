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


# ---------------------------------------------------------------------------
# 2회차: 낱말 합성 — 음소마다 포먼트 목표값을 두고 사이를 부드럽게 잇는다.
# 값은 한국어 모음의 대략적인 평균이며, 설명용으로 단순화했다.
PHONES = {
    "a": dict(kind="v", F=(800, 1200, 2500, 3500), amp=1.0),
    "i": dict(kind="v", F=(300, 2300, 3000, 3700), amp=0.9),
    "u": dict(kind="v", F=(320, 800, 2300, 3300), amp=0.9),
    "o": dict(kind="v", F=(450, 800, 2600, 3400), amp=0.95),
    "r": dict(kind="v", F=(350, 1300, 2600, 3500), amp=0.45),   # ㄹ(혀를 한 번 튕김)
    "m": dict(kind="n", F=(250, 1100, 2300, 3300), amp=0.3),    # ㅁ(코 울림)
    "s": dict(kind="s", F=(5500,), amp=0.35),                    # ㅅ
    "h": dict(kind="h", F=None, amp=0.3),                        # ㅎ(뒤 모음 모양의 숨)
}
WORDS = {
    "haru": [("h", 0.08), ("a", 0.16), ("r", 0.06), ("u", 0.20)],
    "sia": [("s", 0.14), ("i", 0.14), ("a", 0.22)],
    "moa": [("m", 0.09), ("o", 0.14), ("a", 0.22)],
}
BANDS = (80, 90, 120, 200)


def _tv_resonator(x, F, B, sr):
    """주파수가 시간에 따라 바뀌는 공진 필터."""
    y = np.zeros_like(x)
    y1 = y2 = 0.0
    r = np.exp(-np.pi * B / sr)
    for n in range(len(x)):
        c1 = 2 * r * np.cos(2 * np.pi * F[n] / sr)
        v = (1 - r) * x[n] + c1 * y1 - r * r * y2
        y[n] = v
        y2, y1 = y1, v
    return y


def word(name, sr=22050, f0=220.0, f0_range=0.1, scale=1.0, tilt=1.0, breath=0.0, speed=1.0, seed=1):
    """'하루'·'시아'·'모아'를 코드로 말한다. speed > 1 이면 빠르게."""
    return utter(WORDS[name], sr, f0, f0_range, scale, tilt, breath, speed, seed)


def kasdin(n, alpha, rng, L=512):
    """5회차: Kasdin(1995) 1/f^α 잡음. RMS 1로 맞춤."""
    h = np.ones(L)
    for k in range(1, L):
        h[k] = h[k - 1] * (k - 1 + alpha / 2) / k
    y = np.convolve(rng.standard_normal(n + L), h)[L:L + n]
    y = y - y.mean()
    return y / (np.sqrt(np.mean(y ** 2)) + 1e-12)


def utter(phones, sr=22050, f0=220.0, f0_range=0.1, scale=1.0, tilt=1.0, breath=0.0, speed=1.0, seed=1, breath_alpha=None):
    """음소 줄 [(음소, 초), ...]을 코드로 말한다(3회차부터). word()도 이것을 쓴다."""
    rng = np.random.default_rng(seed)
    segs = [(p, d / speed) for p, d in phones]
    lens = [int(sr * d) for _, d in segs]
    n = sum(lens)
    # 음소별 목표 포먼트를 이어 붙이고 25ms로 부드럽게
    Ft = np.zeros((4, n)); amp = np.zeros(n); kind = np.empty(n, dtype=object)
    pos = 0
    for i, (p, _) in enumerate(segs):
        ph = PHONES[p]
        F = ph["F"]
        if p == "h" and i + 1 < len(segs):         # ㅎ는 다음 모음의 입 모양
            F = PHONES[segs[i + 1][0]]["F"]
        if F is None or len(F) < 4:
            F = (500, 1500, 2500, 3500)
        for k in range(4):
            Ft[k, pos:pos + lens[i]] = F[k] * scale
        amp[pos:pos + lens[i]] = ph["amp"]
        kind[pos:pos + lens[i]] = ph["kind"]
        pos += lens[i]
    w = max(1, int(sr * 0.025))
    ker = np.ones(w) / w
    for k in range(4):
        Ft[k] = np.convolve(np.pad(Ft[k], (w, w), mode="edge"), ker, "same")[w:-w]
    amp = np.convolve(np.pad(amp, (w, w), mode="edge"), ker, "same")[w:-w]
    # 소스: 높이 곡선(올라갔다 내려옴, 폭 = f0_range)
    t = np.linspace(0, 1, n)
    f0c = f0 * (1 + f0_range * np.sin(np.pi * t) - f0_range * 0.6 * t)
    f0c = f0c * (1 + 0.004 * np.convolve(rng.standard_normal(n), np.ones(200) / 200 * 14, 'same'))  # 아주 작은 떨림
    ph = np.cumsum(f0c / sr)
    pulses = np.zeros(n)
    idx = np.flatnonzero(np.diff(np.floor(ph)) > 0)
    pulses[idx] = 1.0
    a = min(0.985, max(0.85, 0.95 + (tilt - 1) * 0.05))
    src = np.diff(one_pole(one_pole(pulses, a), a), prepend=0.0)
    src /= np.max(np.abs(src)) + 1e-9
    noise = rng.standard_normal(n)
    voiced = np.isin(kind, ["v", "n"])
    bnoise = kasdin(n, breath_alpha, np.random.default_rng(seed + 7919)) if (breath_alpha is not None and breath > 0) else noise
    exc = np.where(voiced, src + breath * 0.3 * bnoise, 0.0)
    exc = np.where(kind == "h", noise * 0.25, exc)
    y = exc
    for k in range(4):
        y = _tv_resonator(y, Ft[k], BANDS[k], sr)
    y = y * amp
    nasal = kind == "n"
    if nasal.any():
        y[nasal] = one_pole(y, 0.7)[nasal] * 1.6       # 코 울림은 고음이 약하다
    # ㅅ은 따로 만든 마찰음을 그 자리에 넣는다
    s_mask = kind == "s"
    if s_mask.any():
        idx = np.flatnonzero(s_mask)
        fr = fricative_s(len(idx) / sr, sr, rng)[:len(idx)]
        y[idx[:len(fr)]] = fr / (np.max(np.abs(fr)) + 1e-9) * PHONES["s"]["amp"] * np.max(np.abs(y[~s_mask]) + 1e-9)
    y = y / (np.max(np.abs(y)) + 1e-9) * envelope(n, sr, 0.015, 0.04)
    sil = np.zeros(int(sr * 0.15))
    return np.concatenate([sil, y, sil])
