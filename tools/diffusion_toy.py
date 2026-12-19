"""8회차: 작은 확산 모델 실험 도구 (NumPy만 사용). episodes/08_diffusion_voices/ep08.js 와 같은 방법.

재료: 하루·시아·모아가 모음 다섯 개(아·에·이·오·우)를 낼 때의 "한 주기" 파형을 48점으로 맞춘 것.
모델: 은닉층 하나(tanh)짜리 신경망 ε̂(x_t, t, 조건) — 섞인 잡음을 맞힌다(DDPM, DiffWave와 같은 목표).
일정: T = 50걸음, β = 0.0001 ~ 0.2 (DiffWave 기본은 ~0.05. 조건이 약한 장난감이라 끝을 순수 잡음에 가깝게 둠).

- make_periods(voices, ...) → X (N × 48), C (N × 8 조건), labels
- schedule() → beta, alpha, abar
- train(X, C, ...) → 무게 사전 P, 손실 기록
- sample(P, cond, n, steps, ...) → 생성한 주기들
- periods_to_wave(periods, f0, sr) → 주기를 이어 붙인 소리
"""
import numpy as np
from voice_tts import synth_units

L = 48
CHARS = ["haru", "sia", "moa"]
VOWELS = ["a", "e", "i", "o", "u"]
VOWEL_KO = {"a": "아", "e": "에", "i": "이", "o": "오", "u": "우"}
T = 50


def schedule(T=T, hi=0.2):
    beta = np.linspace(1e-4, hi, T)
    alpha = 1 - beta
    return beta, alpha, np.cumprod(alpha)


def extract_periods(y, sr, f0):
    """봉우리 고르기: 첫 주기의 가장 큰 값에서 시작해 약 한 주기 뒤의 가장 큰 값을 차례로 찾는다."""
    P = sr / f0
    a = np.abs(y)
    st = int(np.argmax(a[:int(2 * P)]))
    pk = [st]
    while True:
        lo, hi = int(pk[-1] + 0.8 * P), int(pk[-1] + 1.2 * P)
        if hi >= len(y):
            break
        pk.append(lo + int(np.argmax(a[lo:hi])))
    return pk


def resample_period(seg, n=L):
    t = np.linspace(0, len(seg), n, endpoint=False)
    return np.interp(t, np.arange(len(seg)), seg)


def cond_vec(ci, vi):
    c = np.zeros(8)
    c[ci] = 1
    c[3 + vi] = 1
    return c


def make_periods(voices, sr=16000, dur=0.7, seeds=(1, 2), keep=(0.15, 0.85)):
    X, C, lab = [], [], []
    for ci, cid in enumerate(CHARS):
        v = dict(voices[cid]); v["speed"] = 1.0
        for vi, vw in enumerate(VOWELS):
            for sd in seeds:
                y, info = synth_units([(vw, dur, 0)], [(0, 1.0), (dur, 1.0)], v, sr, seed=sd)
                body = y[round(sr * 0.12):len(y) - round(sr * 0.12)]
                pk = extract_periods(body, sr, v["f0_hz"])
                n0, n1 = int(len(pk) * keep[0]), int(len(pk) * keep[1])
                for i in range(n0, n1 - 1):
                    seg = body[pk[i]:pk[i + 1]]
                    p = resample_period(seg)
                    p = p / (np.sqrt(np.mean(p ** 2)) + 1e-9)
                    X.append(p); C.append(cond_vec(ci, vi)); lab.append((ci, vi))
    return np.array(X), np.array(C), np.array(lab)


def temb(t):
    """걸음 번호 t(1~T)를 8칸 사인·코사인으로."""
    t = np.atleast_1d(t).astype(float)
    s = t[:, None] / T
    fr = np.array([1, 2, 4, 8]) * np.pi / 2
    return np.concatenate([np.sin(s * fr), np.cos(s * fr)], 1)


def init(h=192, seed=1):
    rng = np.random.default_rng(seed)
    d = L + 8 + 8
    return dict(W1=rng.standard_normal((d, h)) / np.sqrt(d), b1=np.zeros(h),
                W2=rng.standard_normal((h, L)) / np.sqrt(h) * 0.1, b2=np.zeros(L))


def forward(P, xt, c, t):
    inp = np.concatenate([xt, c, temb(t)], 1)
    H = np.tanh(inp @ P["W1"] + P["b1"])
    return H @ P["W2"] + P["b2"], (inp, H)


def train(X, C, h=192, epochs=60, bs=64, lr=2e-3, seed=1, P=None, log_every=1):
    rng = np.random.default_rng(seed + 100)
    beta, alpha, abar = schedule()
    P = P or init(h, seed)
    M = {k: np.zeros_like(v) for k, v in P.items()}; V = {k: np.zeros_like(v) for k, v in P.items()}
    step, hist = 0, []
    N = len(X)
    for ep in range(epochs):
        idx = rng.permutation(N); tot = 0
        for s in range(0, N, bs):
            b = idx[s:s + bs]; x0 = X[b]; c = C[b]
            t = rng.integers(1, T + 1, len(b)); eps = rng.standard_normal(x0.shape)
            ab = abar[t - 1][:, None]
            xt = np.sqrt(ab) * x0 + np.sqrt(1 - ab) * eps
            out, (inp, H) = forward(P, xt, c, t)
            g = 2 * (out - eps) / out.size
            tot += np.mean((out - eps) ** 2) * len(b)
            G = dict(W2=H.T @ g, b2=g.sum(0))
            gh = (g @ P["W2"].T) * (1 - H ** 2)
            G["W1"] = inp.T @ gh; G["b1"] = gh.sum(0)
            step += 1
            for k in P:
                M[k] = 0.9 * M[k] + 0.1 * G[k]; V[k] = 0.999 * V[k] + 0.001 * G[k] ** 2
                mh = M[k] / (1 - 0.9 ** step); vh = V[k] / (1 - 0.999 ** step)
                P[k] -= lr * mh / (np.sqrt(vh) + 1e-8)
        hist.append(tot / N)
    return P, hist


def sample(P, cond, n=8, steps=T, seed=0, ddim=False, keep_path=False):
    """steps < T 이면 걸음을 건너뛴다(ddim=True: 잡음을 더하지 않는 결정적 갱신)."""
    rng = np.random.default_rng(seed)
    beta, alpha, abar = schedule()
    x = rng.standard_normal((n, L)); c = np.repeat(np.atleast_2d(cond), n, 0)
    ts = np.unique(np.round(np.linspace(T, 1, steps)).astype(int))[::-1]
    path = [x.copy()]
    for i, t in enumerate(ts):
        eh, _ = forward(P, x, c, np.full(n, t))
        ab = abar[t - 1]; ab_prev = abar[ts[i + 1] - 1] if i + 1 < len(ts) else 1.0
        if steps == T and not ddim:
            x = (x - beta[t - 1] / np.sqrt(1 - ab) * eh) / np.sqrt(alpha[t - 1])
            if t > 1:
                sig = np.sqrt(beta[t - 1] * (1 - abar[t - 2]) / (1 - ab))
                x = x + sig * rng.standard_normal(x.shape)
        else:
            x0 = (x - np.sqrt(1 - ab) * eh) / np.sqrt(ab)
            x0 = np.clip(x0, -4, 4)
            x = np.sqrt(ab_prev) * x0 + np.sqrt(1 - ab_prev) * eh
        if keep_path:
            path.append(x.copy())
    return (x, path) if keep_path else x


def periods_to_wave(periods, f0, sr=16000, amp=None):
    """주기 하나하나를 그 순간의 높이에 맞는 길이로 늘여 이어 붙인다."""
    out = []
    for i, p in enumerate(periods):
        f = f0[i] if np.ndim(f0) else f0
        n = max(8, int(round(sr / f)))
        seg = np.interp(np.linspace(0, L, n, endpoint=False), np.arange(L + 1), np.r_[p, p[0]])
        out.append(seg * (amp[i] if amp is not None else 1))
    y = np.concatenate(out)
    return y / (np.max(np.abs(y)) + 1e-9) * 0.9


def nn_dist(A, B):
    """A의 각 줄에서 B의 가장 가까운 줄까지의 거리(RMS)."""
    d = ((A[:, None, :] - B[None, :, :]) ** 2).mean(2)
    return np.sqrt(d.min(1)), d.argmin(1)


def class_of(x, X, lab):
    """가장 가까운 재료의 (캐릭터, 모음)."""
    _, j = nn_dist(x, X)
    return lab[j]


def ideal_eps(xt, t, Xs):
    """재료 Xs를 '완벽하게' 외운 잡음 맞히기: 가능한 재료마다 무게를 매겨 평균(가우스 섞기의 사후 평균)."""
    beta, alpha, abar = schedule()
    ab = abar[t - 1]
    d2 = ((xt[:, None, :] - np.sqrt(ab) * Xs[None, :, :]) ** 2).sum(2) / (2 * (1 - ab))
    w = np.exp(-(d2 - d2.min(1, keepdims=True)))
    w /= w.sum(1, keepdims=True)
    x0 = w @ Xs
    return (xt - np.sqrt(ab) * x0) / np.sqrt(1 - ab)


def sample_ideal(Xs, n=8, seed=0):
    rng = np.random.default_rng(seed)
    beta, alpha, abar = schedule()
    x = rng.standard_normal((n, L))
    for t in range(T, 0, -1):
        eh = ideal_eps(x, t, Xs)
        x = (x - beta[t - 1] / np.sqrt(1 - abar[t - 1]) * eh) / np.sqrt(alpha[t - 1])
        if t > 1:
            x = x + np.sqrt(beta[t - 1] * (1 - abar[t - 2]) / (1 - abar[t - 1])) * rng.standard_normal(x.shape)
    return x
