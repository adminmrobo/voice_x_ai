"""8회차: 최종 목소리 검사 도구 (NumPy만 사용). episodes/08_diffusion_voices/ep08.js 와 같은 방법.

- mfcc_seq: MFCC 12개 줄(25ms 창, 10ms 이동, 평균 빼기, 조용한 조각 버림) — 2회차와 같음
- dtw_dist: 동적 시간 맞춤 거리(경로 길이로 나눔) — 2회차와 같음
- f0_track: 자기상관으로 잰 높이(Hz) 줄, 말소리 조각만
- recognize: 다른 캐릭터가 말한 본보기 낱말과 DTW로 비교해 가장 가까운 낱말 고르기
"""
import numpy as np


def _mel_bank(nm, nfft, sr, fmin=0.0, fmax=None):
    fmax = fmax or sr / 2
    hz2 = lambda f: 2595 * np.log10(1 + f / 700)
    mel2 = lambda m: 700 * (10 ** (m / 2595) - 1)
    pts = mel2(np.linspace(hz2(fmin), hz2(fmax), nm + 2))
    bins = np.floor((nfft + 1) * pts / sr).astype(int)
    B = np.zeros((nm, nfft // 2 + 1))
    for m in range(1, nm + 1):
        a, b, c = bins[m - 1], bins[m], bins[m + 1]
        for k in range(a, b):
            B[m - 1, k] = (k - a) / max(1, b - a)
        for k in range(b, c):
            B[m - 1, k] = (c - k) / max(1, c - b)
    return B


def mfcc_seq(y, sr=16000):
    n, hop = round(sr * 0.025), round(sr * 0.01)
    nfft = 1 << (n - 1).bit_length()
    win = np.hanning(n + 1)[:-1]; B = _mel_bank(40, nfft, sr)
    fr = np.array([y[s:s + n] * win for s in range(0, len(y) - n + 1, hop)])
    mag = np.abs(np.fft.rfft(fr, nfft)); e = 10 * np.log10((mag ** 2).sum(1) + 1e-10)
    lm = 10 * np.log10(mag @ B.T + 1e-10)
    N = lm.shape[1]; dct = np.cos(np.pi / N * (np.arange(N) + 0.5)[None, :] * np.arange(13)[:, None])
    mf = (lm @ dct.T)[:, 1:]
    mf = mf[e > e.max() - 35]
    return mf - mf.mean(0)


def dtw_dist(a, b):
    C = np.sqrt(((a[:, None, :] - b[None, :, :]) ** 2).sum(2))
    I, J = C.shape
    D = np.full((I + 1, J + 1), np.inf); D[0, 0] = 0
    for i in range(1, I + 1):
        for j in range(1, J + 1):
            D[i, j] = C[i - 1, j - 1] + min(D[i - 1, j], D[i, j - 1], D[i - 1, j - 1])
    return D[I, J] / (I + J)


def f0_track(y, sr=16000, lo=120, hi=420, win=640, hop=160, rmin=0.5):
    e = np.array([np.sum(y[s:s + win] ** 2) for s in range(0, len(y) - win, hop)])
    keep = 10 * np.log10(e + 1e-12) > 10 * np.log10(e.max() + 1e-12) - 25
    out = []
    for k, s in enumerate(range(0, len(y) - win, hop)):
        if not keep[k]:
            continue
        z = y[s:s + win] - y[s:s + win].mean(); e0 = np.dot(z, z) + 1e-12
        best, bl = -1, 0
        for Lg in range(int(sr / hi), int(np.ceil(sr / lo)) + 1):
            r = np.dot(z[:-Lg], z[Lg:]) / e0
            if r > best:
                best, bl = r, Lg
        if best > rmin:
            out.append(sr / bl)
    return np.array(out)


def recognize(test, templates):
    """templates: {낱말: [MFCC 줄, ...]} → 가장 가까운 낱말과 거리"""
    best, bw = np.inf, None
    for w, seqs in templates.items():
        d = min(dtw_dist(test, s) for s in seqs)
        if d < best:
            best, bw = d, w
    return bw, best
