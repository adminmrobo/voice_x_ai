"""코드로 만드는 효과음(박수·휘파람·빗소리·종). assets/js/voice-sounds.js 와 같은 방법, 녹음 없음(CC0)."""
import numpy as np

from voice_synth import resonator


def _norm(x, a):
    return x / (np.max(np.abs(x)) + 1e-9) * a


def clap(sr, dur, rng):
    n = int(sr * dur); y = np.zeros(n); k = 3 + rng.integers(3); gap = 0.09 + rng.random() * 0.08
    for c in range(k):
        s = int(sr * (0.02 + c * gap * (0.85 + rng.random() * 0.3))); m = min(int(sr * 0.06), n - s)
        if m > 0:
            y[s:s + m] += rng.standard_normal(m) * np.exp(-np.arange(m) / (sr * 0.012))
    return _norm(resonator(y, 1300 + rng.random() * 600, 1500, sr), 0.9)


def whistle(sr, dur, rng):
    n = int(sr * dur); t = np.arange(n); f1 = 1300 + rng.random() * 800; f2 = f1 * (0.75 + rng.random() * 0.6); vib = 5 + rng.random() * 2
    f = f1 + (f2 - f1) * t / n + 25 * np.sin(2 * np.pi * vib * t / sr)
    env = np.minimum(1, np.minimum(t / (sr * 0.03), (n - t) / (sr * 0.05)))
    return _norm(np.sin(np.cumsum(2 * np.pi * f / sr)) * env + 0.02 * rng.standard_normal(n), 0.8)


def rain(sr, dur, rng):
    n = int(sr * dur); y = np.zeros(n); m = int(sr * 0.004); tt = np.arange(m)
    for _ in range(int(dur * (250 + rng.random() * 200))):
        s = rng.integers(n); f = 2000 + rng.random() * 4000; a = 0.2 + rng.random() * 0.8; L = min(m, n - s)
        y[s:s + L] += a * np.sin(2 * np.pi * f * tt[:L] / sr) * np.exp(-tt[:L] / (sr * 0.0012))
    b = np.zeros(n); acc = 0.0; w = rng.standard_normal(n) * 0.05
    for i in range(n):
        acc = 0.97 * acc + w[i]; b[i] = acc
    return _norm(y * 0.5 + b * 0.6, 0.7)


def bell(sr, dur, rng):
    n = int(sr * dur); t = np.arange(n); f = 450 + rng.random() * 500; y = np.zeros(n)
    for p, (r, a) in enumerate(zip([1, 2.76, 5.40, 8.93], [1, 0.6, 0.35, 0.2])):
        y += a * np.sin(2 * np.pi * f * r * t / sr) * np.exp(-t / (sr * 0.5 / (p + 1)))
    return _norm(y * np.minimum(1, t / (sr * 0.002)), 0.8)
