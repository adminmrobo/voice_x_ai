"""8회차 듣기 자료·모델·검사표를 코드로 만든다 (외부 녹음·데이터 없음, CC0).

1. 확산 모델(tools/diffusion_toy.py): 세 캐릭터 × 모음 다섯의 "한 주기" 파형을 배운다.
   → episodes/08_diffusion_voices/diff_model.json (무게 + 재료 일부, 페이지가 불러 씀)
   → audio/ep08/{haru,sia,moa}_diff_aa.wav (잡음에서 되찾은 주기를 이어 붙인 "아")
   → audio/ep08/sia_reverse.wav (같은 잡음에서 t = 50, 40, …, 0으로 가는 소리)
2. 최종 목소리(voice_design.json v5 = 규칙 TTS + 사람다움 손잡이)
   → audio/ep08/{haru,sia,moa}_final.wav, trio_hello.wav, {cid}_v4_vs_v5.wav
3. 검사표 → voices/final_check.json

    python tools/make_audio_ep08.py
"""
import json
import sys
import time
import wave
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import diffusion_toy as D  # noqa: E402
from neural_toy import cosine, speaker_vec  # noqa: E402
from voice_check import f0_track, mfcc_seq, recognize  # noqa: E402
from voice_tts import load_voices, speak  # noqa: E402

SR = 22050
OUT = ROOT / "audio" / "ep08"
CH = ("haru", "sia", "moa")
FINAL = {
    "haru": "안녕하세요! 저는 연구실 조수 하루예요. 오늘도 신나게 실험해 볼까요?",
    "sia": "안녕하세요. 저는 인턴 시아입니다. 소리를 숫자로 읽는 일을 좋아해요.",
    "moa": "안녕하세요… 저는 인턴 모아예요. 우리 목소리로 인사하니까 조금 떨려요.",
}
TRIO = [("haru", "드디어 우리 목소리가 생겼어요!"), ("sia", "잡음에서 출발해서 여기까지 왔네요."),
        ("moa", "처음 오신 분들, 반가워요."), ("haru", "다음에 또 만나요!")]
CHECK_SENT = ["오늘은 날씨가 맑아요. 바람이 불어서 시원하네요.", "소리를 숫자로 바꿔 볼까요? 파형을 그리고 주파수를 봐요.",
              "모두 함께 노래해요. 높은 음도 낮은 음도 괜찮아요.", "연구실 창문을 열면 새소리가 들려요.", "커피 한 잔 마시고 다시 시작할까요?"]
WORDS = ["하루", "시아", "모아", "소리", "노래", "바람", "하늘", "기계", "숫자", "파형"]


def save(name, x, sr=SR):
    OUT.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT / name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    print("wrote", name, f"{len(x) / sr:.2f}s")


def fade(y, sr, ms=10):
    n = int(sr * ms / 1000); e = np.ones(len(y)); e[:n] = np.linspace(0, 1, n); e[-n:] = np.linspace(1, 0, n)
    return y * e


def diffusion_part(V, report):
    t0 = time.time()
    X, C, lab = D.make_periods(V)
    P, hist = D.train(X, C, h=256, epochs=250)
    print(f"diffusion: {len(X)} periods, train {time.time() - t0:.1f}s, loss {hist[0]:.3f} -> {hist[-1]:.3f}")
    # 재료 일부(페이지용): 모둠마다 24개를 고르게
    sub = []
    for a in range(3):
        for b in range(5):
            idx = np.flatnonzero((lab[:, 0] == a) & (lab[:, 1] == b))
            sub += list(idx[np.linspace(0, len(idx) - 1, 24).astype(int)])
    sub = np.array(sub)
    Xs = X[sub]
    dtt = ((Xs[:, None] - Xs[None]) ** 2).mean(2); np.fill_diagonal(dtt, 1e9)
    # 맞춤 검사
    ca = va = 0; nds = []
    for a in range(3):
        for b in range(5):
            s = D.sample(P, D.cond_vec(a, b), n=20, seed=100 + a * 5 + b)
            cl = D.class_of(s, X, lab); ca += (cl[:, 0] == a).sum(); va += (cl[:, 1] == b).sum()
            nds += list(D.nn_dist(s, Xs)[0])
    steps = {}
    for st in (50, 25, 10, 5, 2):
        acc = 0; nd = []
        for a in range(3):
            for b in range(5):
                s = D.sample(P, D.cond_vec(a, b), n=20, steps=st, seed=300 + a * 5 + b)
                cl = D.class_of(s, X, lab); acc += ((cl[:, 0] == a) & (cl[:, 1] == b)).sum(); nd += list(D.nn_dist(s, Xs)[0])
        steps[st] = {"match": round(acc / 300, 3), "nn": round(float(np.mean(nd)), 3)}
    # 외움: 재료 15개(모둠마다 1개)를 완벽히 외운 잡음 맞히기 vs 신경망
    one = np.array([np.flatnonzero((lab[:, 0] == a) & (lab[:, 1] == b))[40] for a in range(3) for b in range(5)])
    ideal = D.sample_ideal(X[one], n=30, seed=7)
    report["diffusion"] = {
        "periods": int(len(X)), "length": D.L, "steps": D.T, "beta": [1e-4, 0.2], "abar_T": round(float(D.schedule()[2][-1]), 4),
        "hidden": 256, "epochs": 250, "loss_first": round(hist[0], 3), "loss_last": round(hist[-1], 3),
        "char_match": round(ca / 300, 3), "vowel_match": round(va / 300, 3), "nn_generated_to_subset": round(float(np.mean(nds)), 3),
        "nn_subset_subset": round(float(np.sqrt(dtt.min(1)).mean()), 3), "by_steps": steps,
        "ideal_nn_to_15": round(float(D.nn_dist(ideal, X[one])[0].mean()), 4),
    }
    print(json.dumps(report["diffusion"], ensure_ascii=False))
    model = {"note": "8회차 확산 모델. tools/make_audio_ep08.py가 tools/diffusion_toy.py로 학습. 입력 = 주기 48점 + 조건 8칸(캐릭터 3 + 모음 5) + 걸음 8칸(사인·코사인), 은닉 tanh 256, 출력 = 잡음 48점.",
             "L": D.L, "T": D.T, "beta": [1e-4, 0.2], "chars": list(CH), "vowels": D.VOWELS, "hidden": 256,
             "loss": [round(h, 4) for h in hist],
             "W1": np.round(P["W1"], 4).ravel().tolist(), "b1": np.round(P["b1"], 4).tolist(),
             "W2": np.round(P["W2"], 4).ravel().tolist(), "b2": np.round(P["b2"], 4).tolist(),
             "data": np.round(Xs, 3).ravel().tolist(), "label": lab[sub].ravel().tolist(),
             "stats": report["diffusion"]}
    p = ROOT / "episodes" / "08_diffusion_voices" / "diff_model.json"; p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(model, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("wrote", p.relative_to(ROOT), f"{p.stat().st_size // 1024}KB")
    # 소리: 잡음에서 되찾은 "아"
    sr = 16000
    for a, cid in enumerate(CH):
        f = V[cid]["f0_hz"]; n = int(0.9 * f)
        per = D.sample(P, D.cond_vec(a, 0), n=n, seed=500 + a)
        f0 = f * (1.03 - 0.08 * np.arange(n) / n)
        amp = np.minimum(1, np.minimum(np.arange(n) / 8, (n - np.arange(n)) / 12))
        save(f"{cid}_diff_aa.wav", fade(D.periods_to_wave(per, f0, sr, amp), sr), sr)
    # 같은 잡음에서 거꾸로: t = 50, 40, 30, 20, 10, 0 마다 0.35초
    x, path = D.sample(P, D.cond_vec(1, 0), n=1, seed=9, keep_path=True)
    f = V["sia"]["f0_hz"]; seg = []
    for k in (0, 10, 20, 30, 40, 50):
        p_ = path[k][0]; p_ = p_ / (np.sqrt(np.mean(p_ ** 2)) + 1e-9)
        w = D.periods_to_wave(np.repeat(p_[None], int(0.35 * f), 0), f, sr)
        seg += [fade(w, sr, 15), np.zeros(int(0.12 * sr))]
    save("sia_reverse.wav", np.concatenate(seg) * 0.8, sr)


def final_part(V, report):
    v4 = {c: {k: x for k, x in V[c].items() if k not in ("jitter", "shimmer", "drift")} for c in CH}
    for cid in CH:
        y, _ = speak(FINAL[cid], V[cid], sr=SR, seed=21)
        save(f"{cid}_final.wav", y * 0.9)
        a, _ = speak("소리를 듣는 기계, 소리를 만드는 기계.", v4[cid], sr=SR, seed=12)
        b, _ = speak("소리를 듣는 기계, 소리를 만드는 기계.", V[cid], sr=SR, seed=12)
        save(f"{cid}_v4_vs_v5.wav", np.concatenate([a, np.zeros(int(0.3 * SR)), b]) * 0.9)
    parts = []
    for i, (cid, t) in enumerate(TRIO):
        y, _ = speak(t, V[cid], sr=SR, seed=40 + i); parts += [y, np.zeros(int(0.15 * SR))]
    save("trio_hello.wav", np.concatenate(parts) * 0.9)
    # 검사 1: 높이 분포
    sr = 16000; f0s = {}; utt = []
    for cid in CH:
        allf = []
        for j, t in enumerate(CHECK_SENT):
            y, _ = speak(t, V[cid], sr=sr, seed=60 + j)
            allf += list(f0_track(y, sr)); utt.append((cid, j, y))
        q = np.percentile(allf, [5, 25, 50, 75, 95])
        f0s[cid] = {"p5": round(q[0], 1), "q1": round(q[1], 1), "median": round(q[2], 1), "q3": round(q[3], 1), "p95": round(q[4], 1), "frames": len(allf)}
    # 검사 2: 화자 유사도(7회차 방법, 15발화)
    E = np.array([speaker_vec(y, sr) for _, _, y in utt]); Z = (E - E.mean(0)) / (E.std(0) + 1e-9)
    S = np.array([[cosine(a, b) for b in Z] for a in Z]); same, diff = [], []
    for i in range(len(utt)):
        for j in range(i + 1, len(utt)):
            (same if utt[i][0] == utt[j][0] else diff).append(S[i, j])
    # 검사 3: 낱말 알아듣기 — 다른 두 캐릭터의 본보기와 DTW 비교
    seqs = {cid: {w: mfcc_seq(speak(w, V[cid], sr=sr, seed=80 + k)[0], sr) for k, w in enumerate(WORDS)} for cid in CH}
    rec = {}; conf = []
    for cid in CH:
        ok = 0
        for w in WORDS:
            tmpl = {u: [seqs[o][u] for o in CH if o != cid] for u in WORDS}
            got, _ = recognize(seqs[cid][w], tmpl); ok += got == w
            if got != w:
                conf.append(f"{cid}:{w}->{got}")
        rec[cid] = ok / len(WORDS)
    report["final"] = {
        "voices": {c: {k: V[c][k] for k in ("f0_hz", "f0_range", "formant_scale", "tilt", "breath", "breath_alpha", "speed", "ending", "jitter", "shimmer", "drift")} for c in CH},
        "local_jitter_pct_expected": {c: round(V[c]["jitter"] * 112.8, 2) for c in CH},
        "local_shimmer_pct_expected": {c: round(V[c]["shimmer"] * 112.8, 2) for c in CH},
        "f0": f0s,
        "speaker_similarity": {"same_mean": round(float(np.mean(same)), 3), "same_min": round(float(np.min(same)), 3),
                               "diff_mean": round(float(np.mean(diff)), 3), "diff_max": round(float(np.max(diff)), 3), "utterances": len(utt)},
        "word_recognition": {"words": WORDS, "accuracy": rec, "mistakes": conf, "method": "MFCC + DTW, 본보기는 다른 두 캐릭터가 말한 같은 낱말"},
        "check_sentences": CHECK_SENT,
    }
    print(json.dumps(report["final"], ensure_ascii=False))


def main():
    V = load_voices(version="v5")
    report = {"note": "8회차 최종 목소리 검사표(tools/make_audio_ep08.py). 모든 소리는 코드로 만듦. 실존 인물 목소리와의 비교는 하지 않았다(비교할 녹음을 쓰지 않는다는 원칙). 대신 만든 과정 전체가 이 저장소의 코드와 voice_design.json에 기록되어 있다."}
    diffusion_part(V, report)
    final_part(V, report)
    (ROOT / "voices" / "final_check.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote voices/final_check.json")


if __name__ == "__main__":
    main()
