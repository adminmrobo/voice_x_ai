"""6회차부터: 규칙 기반 한국어 말하기 (글자 → 음소 → 길이·높낮이 → 소스-필터 합성).

assets/js/voice-tts.js 와 같은 표·규칙을 씁니다. 외부 녹음·데이터 없이 코드만으로 소리를 만듭니다(CC0).

    from voice_tts import speak, VOICES4
    y, info = speak("안녕하세요. 저는 하루예요.", VOICES4["haru"], sr=22050)
"""
import json
from pathlib import Path

import numpy as np

from voice_synth import kasdin, one_pole, resonator, _tv_resonator, envelope

FA, FI, FU = (800, 1200, 2500, 3500), (300, 2300, 3000, 3700), (320, 800, 2300, 3300)
PH = {
    "a": ("v", FA, 1.0), "e": ("v", (500, 1900, 2600, 3500), 0.95), "i": ("v", FI, 0.9),
    "o": ("v", (450, 800, 2600, 3400), 0.95), "u": ("v", FU, 0.9),
    "eo": ("v", (600, 1000, 2500, 3400), 0.95), "eu": ("v", (350, 1300, 2400, 3400), 0.9),
    "y": ("v", FI, 0.6), "w": ("v", FU, 0.6),
    "r": ("v", (350, 1300, 2600, 3500), 0.45), "l": ("v", (380, 1250, 2700, 3500), 0.5),
    "m": ("n", (250, 1100, 2300, 3300), 0.3), "n": ("n", (250, 1500, 2600, 3400), 0.3), "ng": ("n", (250, 1000, 2400, 3300), 0.3),
    "h": ("h", None, 0.3),
    "s": ("f", (5500, 2500), 0.35), "ss": ("f", (5800, 2200), 0.5), "sh": ("f", (3200, 2000), 0.35),
    "bp": ("b", (1000, 1500), 0.5), "bt": ("b", (4000, 2500), 0.5), "bk": ("b", (2000, 1500), 0.5),
    "_": ("q", None, 0.0),
}
LJ = list("ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ")
VJ = list("ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ")
TJ = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"]
ONSET = dict(zip(LJ, ["k", "kk", "n", "t", "tt", "r", "m", "p", "pp", "s", "ss", "", "c", "cc", "ch", "kh", "th", "ph", "h"]))
NUC = {"ㅏ": ["a"], "ㅐ": ["e"], "ㅑ": ["y", "a"], "ㅒ": ["y", "e"], "ㅓ": ["eo"], "ㅔ": ["e"], "ㅕ": ["y", "eo"], "ㅖ": ["y", "e"], "ㅗ": ["o"], "ㅘ": ["w", "a"],
       "ㅙ": ["w", "e"], "ㅚ": ["w", "e"], "ㅛ": ["y", "o"], "ㅜ": ["u"], "ㅝ": ["w", "eo"], "ㅞ": ["w", "e"], "ㅟ": ["w", "i"], "ㅠ": ["y", "u"], "ㅡ": ["eu"], "ㅢ": ["eu", "i"], "ㅣ": ["i"]}
CODA = {"": (None,), "ㄱ": ("K", "k"), "ㄲ": ("K", "kk"), "ㄳ": ("K", "ss", "K"), "ㄴ": ("N", "n"), "ㄵ": ("N", "c", "N"), "ㄶ": ("N", "n"), "ㄷ": ("T", "t"),
        "ㄹ": ("L", "r"), "ㄺ": ("K", "k", "L"), "ㄻ": ("M", "m", "L"), "ㄼ": ("L", "p", "L"), "ㄽ": ("L", "ss", "L"), "ㄾ": ("L", "th", "L"), "ㄿ": ("P", "ph", "L"), "ㅀ": ("L", "r"),
        "ㅁ": ("M", "m"), "ㅂ": ("P", "p"), "ㅄ": ("P", "ss", "P"), "ㅅ": ("T", "s"), "ㅆ": ("T", "ss"), "ㅇ": ("NG", None), "ㅈ": ("T", "c"), "ㅊ": ("T", "ch"), "ㅋ": ("K", "kh"),
        "ㅌ": ("T", "th"), "ㅍ": ("P", "ph"), "ㅎ": ("H", "")}
ASP = {"k": "kh", "t": "th", "p": "ph", "c": "ch"}
TENSE = {"k": "kk", "t": "tt", "p": "pp", "s": "ss", "c": "cc"}
NASAL = {"K": "NG", "T": "N", "P": "M"}


def decompose(ch):
    c = ord(ch) - 0xAC00
    if c < 0 or c > 11171:
        return None
    return c // 588, (c % 588) // 28, c % 28


def g2p(text):
    """글 → 음절 목록과 적용한 발음 규칙."""
    syl, rules, word = [], [], 0
    for ch in text:
        d = decompose(ch)
        if d:
            syl.append(dict(ch=ch, on=ONSET[LJ[d[0]]], nuc=list(NUC[VJ[d[1]]]), coda=TJ[d[2]], word=word, brk=""))
        elif ch.isspace():
            if syl:
                syl[-1]["brk"] = syl[-1]["brk"] or " "; word += 1
        elif ch in ".,?!…~":
            if syl:
                syl[-1]["brk"] = {"…": ",", "~": "."}.get(ch, ch); word += 1
    for s in syl:
        s["cs"] = CODA.get(s["coda"], (None,))[0]
    for i, s in enumerate(syl[:-1]):
        nx = syl[i + 1]
        if s["brk"]:
            continue
        c = CODA.get(s["coda"], (None,))
        if s["coda"] and nx["on"] == "" and len(c) > 1 and c[1] is not None:
            rules.append(s["ch"] + nx["ch"] + (": ㅎ 받침이 소리 나지 않음" if c[1] == "" else ": 받침이 뒤로 넘어감(연음)"))
            nx["on"] = c[1]; s["cs"] = c[2] if len(c) > 2 else None; continue
        if s["cs"] == "H" and nx["on"] in ASP:
            rules.append(s["ch"] + nx["ch"] + ": ㅎ + " + nx["on"] + " → 거센소리"); nx["on"] = ASP[nx["on"]]; s["cs"] = None; continue
        if s["cs"] in ("K", "T", "P") and nx["on"] == "h":
            rules.append(s["ch"] + nx["ch"] + ": 받침 + ㅎ → 거센소리"); nx["on"] = {"K": "kh", "T": "th", "P": "ph"}[s["cs"]]; s["cs"] = None; continue
        if s["cs"] in NASAL and nx["on"] in ("n", "m"):
            rules.append(s["ch"] + nx["ch"] + ": 받침이 콧소리로(비음화)"); s["cs"] = NASAL[s["cs"]]; continue
        if (s["cs"] == "N" and nx["on"] == "r") or (s["cs"] == "L" and nx["on"] == "n"):
            rules.append(s["ch"] + nx["ch"] + ": ㄴ과 ㄹ이 만나 ㄹㄹ(유음화)"); s["cs"] = "L"; nx["on"] = "r"; continue
        if s["cs"] in ("K", "T", "P") and nx["on"] in TENSE:
            rules.append(s["ch"] + nx["ch"] + ": 받침 뒤 된소리(경음화)"); nx["on"] = TENSE[nx["on"]]; continue
    for s in syl:
        if s["cs"] == "H":
            s["cs"] = None
    return syl, rules


def units(syl):
    """음절 → 합성 단위 [(이름, 길이 초, 음절 번호)]."""
    out = []

    def voiced_before():
        return bool(out) and PH[out[-1][0]][0] in ("v", "n")

    for si, s in enumerate(syl):
        last = si + 1 == len(syl) or s["brk"] in (".", "?", "!")
        fin = s["brk"] not in ("", " ")
        lenv = 1.6 if (fin or last) else 1.15 if s["brk"] == " " else 1.0
        on, mid = s["on"], voiced_before()
        if on in ("k", "t", "p"):
            out += [("_", 0.03 if mid else 0.04, si), ("b" + on, 0.008, si), ("h", 0.012 if mid else 0.03, si)]
        elif on in ("kh", "th", "ph"):
            out += [("_", 0.05, si), ("b" + on[0], 0.01, si), ("h", 0.07, si)]
        elif on in ("kk", "tt", "pp"):
            out += [("_", 0.07, si), ("b" + on[0], 0.008, si), ("h", 0.01, si)]
        elif on == "c":
            out += [("_", 0.03 if mid else 0.04, si), ("bt", 0.008, si), ("sh", 0.04, si), ("h", 0.01 if mid else 0.02, si)]
        elif on == "ch":
            out += [("_", 0.05, si), ("bt", 0.008, si), ("sh", 0.05, si), ("h", 0.06, si)]
        elif on == "cc":
            out += [("_", 0.07, si), ("bt", 0.008, si), ("sh", 0.03, si), ("h", 0.008, si)]
        elif on == "s":
            out.append(("s", 0.1, si))
        elif on == "ss":
            out.append(("ss", 0.13, si))
        elif on == "h":
            out.append(("h", 0.06, si))
        elif on == "r":
            out.append(("r", 0.03, si))
        elif on:
            out.append((on, 0.06, si))
        for p in s["nuc"]:
            out.append((p, 0.04 if p in ("y", "w") else 0.11 * lenv, si))
        c = s["cs"]
        if c in ("N", "M", "NG", "L"):
            out.append(({"N": "n", "M": "m", "NG": "ng", "L": "l"}[c], 0.07, si))
        elif c in ("K", "T", "P"):
            out.append(("_", 0.06, si))
        if s["brk"] == ",":
            out.append(("_", 0.18, si))
        elif s["brk"] in (".", "?", "!") and si + 1 < len(syl):
            out.append(("_", 0.3, si))
    return out


def prosody(syl, us, ending=None):
    """음절마다 높이 배율 키 [(초, 배율)]."""
    t, st, en, mid = 0.0, {}, {}, {}
    for p, d, si in us:
        st.setdefault(si, t)
        if PH[p][0] == "v" and p not in ("y", "w"):
            mid[si] = t + d / 2
        t += d; en[si] = t
    total, keys, words = t, [], {}
    for si, s in enumerate(syl):
        words.setdefault(s["word"], []).append(si)
    for si, s in enumerate(syl):
        w = words[s["word"]]; pos, n = w.index(si), len(w)
        m = 0.94 if pos == 0 else 1.1 if pos == 1 else 1.1 - 0.06 * (pos - 1) / max(1, n - 2)
        tm = mid.get(si, (st[si] + en[si]) / 2)
        dec = 1.04 - 0.12 * tm / total
        keys.append((tm, m * dec))
        if s["brk"] in (".", "?", "!") or si + 1 == len(syl):
            tone = 1.3 if s["brk"] == "?" else 0.92 if s["brk"] == "!" else 0.8
            if ending == "soft" and s["brk"] != "?":
                tone = 0.86
            keys.append((en[si] - 0.01, tone * dec))
    if keys:
        keys = [(0.0, keys[0][1])] + keys + [(total, keys[-1][1])]
    return keys, total


def _smooth(a, w):
    k = np.ones(2 * w) / (2 * w)
    return np.convolve(np.pad(a, (w, w), mode="edge"), k, "same")[w:-w]


def synth_units(us, keys, v, sr=22050, seed=1, speed=None):
    rng = np.random.default_rng(seed)
    speed = speed or v.get("speed", 1.0)
    lens = [max(1, round(sr * d / speed)) for _, d, _ in us]
    n = sum(lens)
    F = np.zeros((4, n)); amp = np.zeros(n); gv = np.zeros(n); ga = np.zeros(n); starts = []

    def target(j):
        for q in list(range(j, len(us))) + list(range(j, -1, -1)):
            if PH[us[q][0]][0] in ("v", "n"):
                return PH[us[q][0]][1]
        return FA
    pos = 0
    for j, (p, _, _) in enumerate(us):
        k, f, A = PH[p]
        f = f if k in ("v", "n") else target(j)
        F[:, pos:pos + lens[j]] = np.array(f)[:, None] * v["formant_scale"]
        amp[pos:pos + lens[j]] = A if k in ("v", "n", "h") else 0
        gv[pos:pos + lens[j]] = 1 if k in ("v", "n") else 0
        ga[pos:pos + lens[j]] = 1 if k == "h" else 0
        starts.append(pos); pos += lens[j]
    wF, wA = max(1, round(sr * 0.0125)), max(1, round(sr * 0.004))
    F = np.array([_smooth(F[k], wF) for k in range(4)]); amp, gv, ga = _smooth(amp, wA), _smooth(gv, wA), _smooth(ga, wA)
    kt = np.array([(t / speed * sr, m) for t, m in keys])
    mult = np.interp(np.arange(n), kt[:, 0], kt[:, 1])
    f0 = v["f0_hz"] * np.clip(1 + (mult - 1) * (v["f0_range"] / 0.2), 0.72, 1.45)
    f0 = _smooth(f0, round(sr * 0.02))
    # 8회차 사람다움 손잡이(v5): drift 느린 높이 흔들림(흰 잡음을 0.2초 폭으로 두 번 고르게 한 것), jitter 주기 길이 흔들림, shimmer 주기 세기 흔들림. 없으면 예전과 같은 소리
    jit, shim, drift = v.get("jitter", 0.0), v.get("shimmer", 0.0), v.get("drift", 0.0)
    if drift > 0:
        w = round(sr * 0.1)
        dw = _smooth(_smooth(np.random.default_rng(seed + 4241).standard_normal(n), w), w)
        f0 = f0 * (1 + drift * (dw - dw.mean()) / (dw.std() + 1e-12))
    if jit > 0 or shim > 0:
        r2 = np.random.default_rng(seed + 31337)
        jn = rng.standard_normal(n)
        pul = np.zeros(n); ph0 = 0.0; jf = 1.0
        for i in range(n):
            p1 = ph0 + f0[i] * jf * (1 + 0.003 * jn[i]) / sr
            if np.floor(p1) > np.floor(ph0):
                pul[i] = max(0.2, 1 + shim * r2.standard_normal()) if shim > 0 else 1.0
                if jit > 0:
                    jf = 1 / max(0.8, 1 + jit * r2.standard_normal())
            ph0 = p1
    else:
        ph = np.cumsum(f0 * (1 + 0.003 * rng.standard_normal(n)) / sr)
        pul = np.zeros(n); pul[np.flatnonzero(np.diff(np.floor(ph), prepend=0) > 0)] = 1
    a = min(0.985, max(0.85, 0.95 + (v["tilt"] - 1) * 0.05))
    src = np.diff(one_pole(one_pole(pul, a), a), prepend=0.0); src /= np.max(np.abs(src)) + 1e-9
    noise = rng.standard_normal(n)
    br = v.get("breath", 0.0)
    bn = kasdin(n, v["breath_alpha"], np.random.default_rng(seed + 7919)) if br > 0 and v.get("breath_alpha") is not None else noise
    y = gv * (src + br * 0.3 * bn) + ga * noise * 0.25
    for k, B in enumerate((80, 90, 120, 200)):
        y = _tv_resonator(y, F[k], B, sr)
    y = y * amp
    gn = np.zeros(n)
    for j, (p, _, _) in enumerate(us):
        if PH[p][0] == "n":
            gn[starts[j]:starts[j] + lens[j]] = 1
    gn = _smooth(gn, max(1, round(sr * 0.008)))
    y = y * (1 - gn) + one_pole(y, 0.7) * 1.6 * gn      # 코 울림은 고음이 약하다(경계는 부드럽게 섞음)
    peak = np.max(np.abs(y)) + 1e-9
    for j, (p, _, _) in enumerate(us):
        k, fb, A = PH[p]
        if k not in ("f", "b"):
            continue
        m = lens[j]
        fr = resonator(rng.standard_normal(m), min(fb[0], sr * 0.45), fb[1], sr)
        q = np.arange(m)
        e = np.exp(-q / (m * 0.35)) if k == "b" else np.minimum(1, np.minimum(q / (m * 0.25), (m - q) / (m * 0.2)))
        fr = fr * e
        y[starts[j]:starts[j] + m] += fr / (np.max(np.abs(fr)) + 1e-9) * A * peak
    y = y / (np.max(np.abs(y)) + 1e-9) * 0.95 * envelope(n, sr, 0.01, 0.03)
    sil = np.zeros(round(sr * 0.12))
    return np.concatenate([sil, y, sil]), dict(starts=[s + len(sil) for s in starts], lens=lens, f0=f0)


def speak(text, v, sr=22050, seed=1, flat=False):
    syl, rules = g2p(text)
    us = units(syl)
    keys, total = prosody(syl, us, v.get("ending"))
    if flat:
        keys = [(0.0, 1.0), (total, 1.0)]
    y, info = synth_units(us, keys, v, sr, seed)
    info.update(syl=syl, rules=rules, units=us, keys=keys)
    return y, info


def load_voices(path=None, v4=False, version=None):
    """voices/voice_design.json 의 캐릭터 값을 이름별 사전으로.
    version=None: 지금 값(v7, 새 기준 영상 측정: 모아=영상 톤, 하루·시아는 나이 든 톤). version="v6": 8회차 목소리 공개 첫 값(하루 측정 기준). version="v5": 8회차 값. v4=True: 6·7회차 값(v5에서 사람다움 손잡이를 뺌)."""
    path = Path(path) if path else Path(__file__).resolve().parent.parent / "voices" / "voice_design.json"
    d = json.loads(path.read_text(encoding="utf-8"))
    out = {c["id"]: dict(c) for c in d["characters"]}
    if v4 or version in ("v4", "v5", "v6"):
        h = next(x for x in d.get("history", []) if x["version"] == ("v6" if version == "v6" else "v5"))
        out = {cid: c for cid, c in out.items() if cid in h["values"]}   # 예전 값에는 v7에서 더한 작화선생이 없음
        for cid, vals in h["values"].items():
            out[cid].update(vals)
    if v4 or version == "v4":
        for c in out.values():
            for k in ("jitter", "shimmer", "drift"):
                c.pop(k, None)
    return out


def with_emotion(v, name, path=None):
    """감정 배율(voice_design.json emotions)을 적용한 새 목소리 사전."""
    path = Path(path) if path else Path(__file__).resolve().parent.parent / "voices" / "voice_design.json"
    e = json.loads(path.read_text(encoding="utf-8"))["emotions"][name]
    o = dict(v)
    o["f0_hz"] = v["f0_hz"] * e["f0"]; o["f0_range"] = v["f0_range"] * e["range"]; o["speed"] = v.get("speed", 1.0) * e["speed"]
    o["tilt"] = v["tilt"] + e["tilt"]; o["breath"] = min(0.6, v.get("breath", 0.0) + e["breath"])
    return o
