"""7회차: 작은 신경망 실험 도구 (NumPy만 사용). episodes/07_neural_speech/ep07.js 와 같은 방법.

- mu_enc / mu_dec: μ-law (μ = 255)
- lpc: 자기상관 + Levinson-Durbin 선형 예측
- train_ar / generate_ar: 앞 P개 표본 → 다음 칸(Q칸)을 맞히는 은닉층 하나짜리 자기회귀 신경망
- AXES, to_z, from_z, zdist: 목소리 공간(합성기 손잡이 7개를 0~1로 맞춤)
- speaker_vec, cosine: 화자 특징 벡터(MFCC 평균 12 + 로그 높이 평균·흔들림)와 코사인 유사도
"""
import numpy as np

MU = 255


def mu_enc(x):
    return np.sign(x) * np.log1p(MU * np.abs(x)) / np.log1p(MU)


def mu_dec(y):
    return np.sign(y) * ((1 + MU) ** np.abs(y) - 1) / MU


def lpc(x, p):
    """예측 무게 a[1..p] (예측 = Σ a[j] x[n-j])."""
    r = np.array([np.dot(x[j:], x[:len(x) - j]) for j in range(p + 1)])
    a = np.zeros(p + 1); a[0] = 1.0; e = r[0]
    for i in range(1, p + 1):
        k = (r[i] - np.dot(a[1:i], r[i - 1:0:-1])) / e
        prev = a.copy(); a[i] = k
        a[1:i] = prev[1:i] - k * prev[i - 1:0:-1]
        e *= 1 - k * k
    return a


def _q(y, Q):
    return np.clip(np.floor((y + 1) / 2 * Q), 0, Q - 1).astype(int)


def _dq(c, Q):
    return (c + 0.5) / Q * 2 - 1


def train_ar(x, P=40, Q=64, H=48, epochs=8, lr=0.003, seed=1, batch=64):
    """x(−1~1)를 μ-law Q칸으로 바꿔 '앞 P개 → 다음 칸'을 배운다. 반환: (모델, 바퀴별 손실)."""
    rng = np.random.default_rng(seed)
    c = _q(mu_enc(x * 0.8), Q)
    X = np.lib.stride_tricks.sliding_window_view(_dq(c, Q), P)[:-1]
    Y = c[P:]
    m = {"W1": rng.standard_normal((P, H)) / np.sqrt(P), "b1": np.zeros(H), "W2": rng.standard_normal((H, Q)) / np.sqrt(H), "b2": np.zeros(Q)}
    M = {k: np.zeros_like(v) for k, v in m.items()}; V = {k: np.zeros_like(v) for k, v in m.items()}; t = 0
    losses = []
    for _ in range(epochs):
        idx = rng.permutation(len(X)); tot = 0.0
        for b in range(0, len(idx), batch):
            bi = idx[b:b + batch]; xb, yb = X[bi], Y[bi]
            h = np.tanh(xb @ m["W1"] + m["b1"]); z = h @ m["W2"] + m["b2"]
            z = z - z.max(1, keepdims=True); lp = z - np.log(np.exp(z).sum(1, keepdims=True))
            tot -= lp[np.arange(len(bi)), yb].sum()
            gz = np.exp(lp); gz[np.arange(len(bi)), yb] -= 1; gz /= len(bi)
            gh = gz @ m["W2"].T * (1 - h * h)
            G = {"W2": h.T @ gz, "b2": gz.sum(0), "W1": xb.T @ gh, "b1": gh.sum(0)}
            t += 1
            for k in m:
                M[k] = 0.9 * M[k] + 0.1 * G[k]; V[k] = 0.999 * V[k] + 0.001 * G[k] ** 2
                m[k] -= lr * (M[k] / (1 - 0.9 ** t)) / (np.sqrt(V[k] / (1 - 0.999 ** t)) + 1e-8)
        losses.append(tot / len(X))
    m.update(P=P, Q=Q, seed_codes=c[:P])
    return m, losses


def generate_ar(m, n=4000, temperature=1.0, seed=7):
    """처음 P개(학습 소리의 앞부분)에서 시작해 표본 n개를 하나씩 만든다."""
    rng = np.random.default_rng(seed); P, Q = m["P"], m["Q"]
    hist = list(_dq(m["seed_codes"], Q))
    for _ in range(n):
        h = np.tanh(np.array(hist[-P:]) @ m["W1"] + m["b1"]); z = (h @ m["W2"] + m["b2"]) / temperature
        p = np.exp(z - z.max()); p /= p.sum()
        hist.append(_dq(rng.choice(Q, p=p), Q))
    return mu_dec(np.array(hist)) / 0.8


def autocorr_f0(x, sr, lo=150, hi=400):
    x = x - x.mean(); e0 = np.dot(x, x)
    lags = np.arange(int(sr / hi), int(np.ceil(sr / lo)) + 1)
    r = np.array([np.dot(x[:-L], x[L:]) / e0 for L in lags])
    return sr / lags[r.argmax()], r.max()


AXES = [("f0_hz", 150, 350, True), ("f0_range", 0.05, 0.35, False), ("formant_scale", 0.85, 1.15, False), ("tilt", 0.6, 1.4, False),
        ("breath", 0.0, 0.4, False), ("breath_alpha", 0.0, 2.0, False), ("speed", 0.8, 1.25, False)]


def to_z(v):
    return np.array([(np.log(v[k]) - np.log(lo)) / (np.log(hi) - np.log(lo)) if lg else (v[k] - lo) / (hi - lo) for k, lo, hi, lg in AXES])


def from_z(z, base):
    v = dict(base)
    for zi, (k, lo, hi, lg) in zip(z, AXES):
        v[k] = float(np.exp(np.log(lo) + zi * (np.log(hi) - np.log(lo)))) if lg else float(lo + zi * (hi - lo))
    return v


def zdist(a, b, sd=0.15):
    return float(np.sqrt(np.mean(((np.asarray(a) - np.asarray(b)) / sd) ** 2)))


def _mel_bank(n_mel, nfft, sr):
    hz2mel = lambda f: 2595 * np.log10(1 + f / 700)
    mel2hz = lambda m: 700 * (10 ** (m / 2595) - 1)
    pts = mel2hz(np.linspace(hz2mel(0), hz2mel(sr / 2), n_mel + 2)); bins = pts / (sr / nfft)
    k = np.arange(nfft // 2 + 1); B = np.zeros((n_mel, len(k)))
    for i in range(n_mel):
        l, c, r = bins[i], bins[i + 1], bins[i + 2]
        B[i] = np.clip(np.minimum((k - l) / (c - l + 1e-9), (r - k) / (r - c + 1e-9)), 0, None)
    return B


def speaker_vec(y, sr=16000):
    n, hop, nfft = 400, 160, 512
    win = np.hanning(n + 1)[:-1]; B = _mel_bank(40, nfft, sr)
    fr = np.array([y[s:s + n] * win for s in range(0, len(y) - n + 1, hop)])
    mag = np.abs(np.fft.rfft(fr, nfft)); e = 10 * np.log10((mag ** 2).sum(1) + 1e-10)
    logmel = 10 * np.log10(mag @ B.T + 1e-10)
    N = logmel.shape[1]; dct = np.cos(np.pi / N * (np.arange(N) + 0.5)[None, :] * np.arange(13)[:, None])
    mf = (logmel @ dct.T)[:, 1:]
    keep = e >= e.max() - 25
    f0s = []
    for t in np.flatnonzero(keep):
        seg = y[t * hop:t * hop + 640]
        if len(seg) < 640:
            continue
        f, r = autocorr_f0(seg, sr, 120, 420)
        if r > 0.5:
            f0s.append(np.log(f))
    f0s = np.array(f0s)
    return np.r_[mf[keep].mean(0), f0s.mean(), f0s.std()]


def cosine(a, b):
    return float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))
