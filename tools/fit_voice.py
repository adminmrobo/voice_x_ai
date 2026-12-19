"""하루 기준 목소리 맞추기 (NumPy만 사용).

사용자가 직접 생성해 재사용을 허락한 하루 영상(저장소에는 넣지 않음)에서 숫자 특징만 재고,
우리 규칙 합성기(tools/voice_tts.py)의 손잡이를 그 숫자에 가깝게 맞춘다(분석에 의한 합성).

    python tools/fit_voice.py 하루영상.wav [구간시작초 구간끝초]   # 16kHz 모노 wav (ffmpeg -i x.mp4 -ac 1 -ar 16000 x.wav)

- features(y): 높이 가운데값·10~90% 폭(반음)·포먼트 F1~F3 가운데값·밝기(0~1kHz 대 1~4kHz 에너지 차, dB)·주기성(HNR 근사, dB)
- fit(target, base): 손잡이(f0_hz, f0_range, formant_scale, tilt, breath)를 좌표 탐색으로 맞춤
"""
import json
import sys
import wave

import numpy as np

from neural_toy import lpc
from voice_tts import speak

SR = 16000
PROBE = ["안녕하세요! 오늘은 소리를 숫자로 바꿔 볼 거예요.", "와, 정말요? 그럼 바로 시작해 볼까요?", "괜찮아요, 천천히 해도 돼요. 같이 들어 봐요."]


def load_wav(path, a=None, b=None):
    w = wave.open(str(path)); x = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(float) / 32768
    if w.getframerate() != SR:
        raise ValueError("16kHz wav가 필요합니다")
    return x[int((a or 0) * SR): int(b * SR) if b else None]


def yin(z, lo=120, hi=700, th=0.15):
    W = len(z) // 2
    d = np.array([np.sum((z[:W] - z[t:t + W]) ** 2) for t in range(int(SR / lo) + 1)])
    c = np.ones_like(d); cs = np.cumsum(d[1:]); c[1:] = d[1:] * np.arange(1, len(d)) / (cs + 1e-12)
    for t in range(int(SR / hi), len(c)):
        if c[t] < th:
            while t + 1 < len(c) and c[t + 1] < c[t]:
                t += 1
            return SR / t
    return None


def features(y, rms_min=0.01):
    f0, F, lo, hi, hnr = [], [], [], [], []
    for s in range(0, len(y) - 1280, 160):
        z = y[s:s + 1280]
        if np.sqrt(np.mean(z ** 2)) < rms_min:
            continue
        f = yin(z)
        if not f:
            continue
        f0.append(f)
        seg = z[:480]; seg = np.append(seg[0], seg[1:] - 0.97 * seg[:-1]) * np.hamming(480)
        A = lpc(seg + 1e-6 * np.random.default_rng(s).standard_normal(len(seg)), 16)
        if not np.all(np.isfinite(A)):
            continue
        r = np.roots(np.r_[1, -A[1:]]); r = r[np.imag(r) > 0]
        ff = np.angle(r) * SR / 2 / np.pi; bw = -np.log(np.abs(r)) * SR / np.pi
        ff = sorted(q for q, bb in zip(ff, bw) if 250 < q < 5500 and bb < 500)
        if len(ff) >= 3:
            F.append(ff[:3])
        m = np.abs(np.fft.rfft(z * np.hanning(len(z)))) ** 2; fr = np.fft.rfftfreq(len(z), 1 / SR)
        lo.append(m[(fr > 80) & (fr < 1000)].sum()); hi.append(m[(fr >= 1000) & (fr < 4000)].sum())
        L = int(round(SR / f)); zz = z - z.mean(); rr = np.dot(zz[:-L], zz[L:]) / (np.sqrt(np.dot(zz[:-L], zz[:-L]) * np.dot(zz[L:], zz[L:])) + 1e-12)
        rr = min(max(rr, 0.01), 0.999); hnr.append(10 * np.log10(rr / (1 - rr)))
    f0 = np.array(f0); F = np.array(F)
    return {"voiced_s": round(len(f0) * 0.01, 2), "f0_med": float(np.median(f0)), "f0_p10": float(np.percentile(f0, 10)), "f0_p90": float(np.percentile(f0, 90)),
            "st_range": float(12 * np.log2(np.percentile(f0, 90) / np.percentile(f0, 10))),
            "F1": float(np.median(F[:, 0])), "F2": float(np.median(F[:, 1])), "F3": float(np.median(F[:, 2])),
            "tilt_db": float(10 * np.log10(np.sum(lo) / np.sum(hi))), "hnr_db": float(np.median(hnr))}


def synth_features(v, seeds=(1,)):
    ys = [speak(t, v, sr=SR, seed=s + j)[0] for j, t in enumerate(PROBE) for s in seeds]
    return features(np.concatenate(ys))


KNOBS = {"f0_hz": (150, 380), "f0_range": (0.05, 0.6), "formant_scale": (0.85, 1.35), "tilt": (0.5, 1.6), "breath": (0.0, 0.3)}


def loss(fv, tg):
    return ((12 * np.log2(fv["f0_med"] / tg["f0_med"])) ** 2 + (fv["st_range"] - tg["st_range"]) ** 2
            + (12 * np.log2(fv["F3"] / tg["F3"])) ** 2      # F1·F2는 말(언어)의 모음 구성에 따라 크게 달라 F3만 씀
            + ((fv["tilt_db"] - tg["tilt_db"]) / 2) ** 2 + ((fv["hnr_db"] - tg["hnr_db"]) / 3) ** 2)


def fit(tg, base, rounds=3, log=print):
    v = dict(base); best = loss(synth_features(v), tg)
    steps = {"f0_hz": 0.08, "f0_range": 0.3, "formant_scale": 0.05, "tilt": 0.15, "breath": 0.05}
    for r in range(rounds):
        for k, (lo, hi) in KNOBS.items():
            for sgn in (+1, -1):
                while True:
                    cand = dict(v); st = steps[k]
                    cand[k] = cand[k] * (1 + sgn * st) if k in ("f0_hz", "f0_range") else cand[k] + sgn * st
                    cand[k] = float(np.clip(cand[k], lo, hi))
                    if cand[k] == v[k]:
                        break
                    l = loss(synth_features(cand), tg)
                    if l < best - 1e-3:
                        v, best = cand, l
                    else:
                        break
        steps = {k: s / 2 for k, s in steps.items()}
        log(f"round {r + 1}: loss {best:.3f} " + ", ".join(f"{k}={v[k]:.3f}" for k in KNOBS))
    return v, best


if __name__ == "__main__":
    a = float(sys.argv[2]) if len(sys.argv) > 2 else None; b = float(sys.argv[3]) if len(sys.argv) > 3 else None
    print(json.dumps(features(load_wav(sys.argv[1], a, b)), ensure_ascii=False, indent=1))
