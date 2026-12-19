"""영어 말하기 (규칙 기반): 글 → CMU 발음 사전의 음소(ARPAbet) → 합성 단위 → 강세 억양 → 소스-필터 합성.

assets/js/voice-en.js 와 같은 표·규칙을 씁니다. 합성은 tools/voice_tts.py 의 synth_units를 그대로 씁니다.
발음 사전: CMU Pronouncing Dictionary (Carnegie Mellon University, BSD 2조항 형태의 허가 — assets/data/CMUDICT_LICENSE.txt).
모음 포먼트는 Hillenbrand 외(1995)의 미국 영어 남성 평균값에 가깝게 잡고, 캐릭터의 몸집(formant_scale)을 곱합니다.

    from voice_en import speak_en
    y, info = speak_en("Hello! I'm Haru.", load_voices()["haru"], sr=22050)
"""
import re
from pathlib import Path

import numpy as np

import voice_tts as T

ROOT = Path(__file__).resolve().parent.parent
DICT_PATH = ROOT / "assets" / "data" / "cmudict.txt"

# 영어 단위(이름 앞에 E). 형식은 voice_tts.PH와 같음: (종류, 포먼트 또는 (중심, 폭), 세기)
EN_PH = {
    "EIY": ("v", (342, 2322, 3000, 3700), 0.9), "EIH": ("v", (427, 2034, 2684, 3600), 0.9), "EEH": ("v", (580, 1799, 2605, 3500), 0.95),
    "EAE": ("v", (650, 1900, 2600, 3500), 1.0), "EAH": ("v", (623, 1200, 2550, 3400), 0.95), "EAA": ("v", (768, 1333, 2522, 3400), 1.0),
    "EAO": ("v", (652, 997, 2538, 3400), 0.95), "EUH": ("v", (469, 1122, 2434, 3300), 0.9), "EUW": ("v", (378, 997, 2343, 3300), 0.9),
    "EER": ("v", (474, 1379, 1710, 3300), 0.9), "ESW": ("v", (500, 1450, 2500, 3400), 0.7),  # 약한 모음(슈와)
    "EEI": ("v", (476, 2089, 2691, 3600), 0.95), "EOA": ("v", (497, 910, 2459, 3300), 0.95),
    "ER": ("v", (420, 1250, 1650, 3200), 0.5), "EL": ("v", (380, 1100, 2600, 3400), 0.5), "ELD": ("v", (450, 850, 2600, 3300), 0.5),
    "EW": ("v", (320, 750, 2300, 3300), 0.55), "EY": ("v", (300, 2300, 3000, 3700), 0.55),
    "EVB": ("n", (200, 1000, 2400, 3300), 0.12),  # 막힘 동안 울림(유성 막음소리)
    "EF": ("f", (4500, 4000), 0.16), "ETH": ("f", (5000, 4000), 0.12), "EZH": ("f", (3000, 2000), 0.2),
}
T.PH.update(EN_PH)

DIPH = {"AY": ("EAA", "EIH"), "AW": ("EAA", "EUH"), "OY": ("EAO", "EIY"), "EY": ("EEI", "EIY"), "OW": ("EOA", "EUH")}
MONO = {"IY": "EIY", "IH": "EIH", "EH": "EEH", "AE": "EAE", "AH": "EAH", "AA": "EAA", "AO": "EAO", "UH": "EUH", "UW": "EUW", "ER": "EER"}
FUNC = set("a an the to of in on at for and or but is am are was were be been i i'm you we he she it they my your our me us him her them this that with as from by do does did can will just so not no".split())
LEX = {"haru": "HH AA1 R UW0", "sia": "S IY1 AH0", "moa": "M OW1 AH0", "ahnboat": "AA1 N B OW2 T"}
_DICT = None


def load_dict():
    global _DICT
    if _DICT is None:
        _DICT = {}
        for line in DICT_PATH.read_text(encoding="utf-8").splitlines():
            w, _, ph = line.partition(" ")
            if w and w not in _DICT:
                _DICT[w] = ph
    return _DICT


# 사전에 없는 낱말: 아주 단순한 글자 → 소리 규칙(대충이라도 읽게)
L2S = [("tion", "SH AH0 N"), ("ch", "CH"), ("sh", "SH"), ("th", "TH"), ("ph", "F"), ("ck", "K"), ("ng", "NG"), ("ee", "IY1"), ("oo", "UW1"), ("ou", "AW1"), ("ai", "EY1"), ("ay", "EY1"),
       ("a", "AE1"), ("e", "EH1"), ("i", "IH1"), ("o", "AA1"), ("u", "AH1"), ("y", "IY0"), ("b", "B"), ("c", "K"), ("d", "D"), ("f", "F"), ("g", "G"), ("h", "HH"), ("j", "JH"), ("k", "K"),
       ("l", "L"), ("m", "M"), ("n", "N"), ("p", "P"), ("q", "K"), ("r", "R"), ("s", "S"), ("t", "T"), ("v", "V"), ("w", "W"), ("x", "K S"), ("z", "Z")]


def guess(word):
    out, i = [], 0
    while i < len(word):
        for g, p in L2S:
            if word.startswith(g, i):
                out.append(p); i += len(g); break
        else:
            i += 1
    ph = " ".join(out).split()
    seen = False
    for k, p in enumerate(ph):  # 첫 모음만 강세
        if p[-1].isdigit():
            ph[k] = p[:-1] + ("0" if seen else "1"); seen = True
    return " ".join(ph)


NUM = "zero one two three four five six seven eight nine ten".split()


def tokenize(text):
    toks = re.findall(r"[A-Za-z']+|\d+|[.,!?;:…]", text.replace("—", ","))
    words = []
    for t in toks:
        if t.isdigit():
            words += [NUM[int(c)] for c in t]
        elif re.match(r"[.,!?;:…]", t):
            if words:
                words.append(t)
        else:
            words.append(t.lower())
    return words


def g2p(text):
    """→ [(낱말, [음소...], 끊음)] 끊음: '' · ',' · '.' · '?' · '!'"""
    D = load_dict(); out = []
    for t in tokenize(text):
        if t in ".,!?;:…":
            b = {";": ",", ":": ",", "…": ","}.get(t, t)
            if out:
                out[-1] = (out[-1][0], out[-1][1], b)
            continue
        ph = LEX.get(t) or D.get(t) or D.get(t.strip("'")) or guess(t)
        ph = ph.split()
        if t in FUNC:
            ph = [p[:-1] + "0" if p[-1] == "1" else p for p in ph]
        out.append((t, ph, ""))
    if out and out[-1][2] == "":
        out[-1] = (out[-1][0], out[-1][1], ".")
    return out


def units(words):
    """음소 → 합성 단위 [(이름, 초, 낱말 번호)] + 강세 모음 목록 [(단위 번호, 강세, 낱말 번호)]"""
    us, acc = [], []

    def add(p, d, wi):
        us.append((p, d, wi))

    for wi, (w, ph, brk) in enumerate(words):
        fin = brk in (".", "?", "!"); n = len(ph)
        for k, p in enumerate(ph):
            base, st = (p[:-1], int(p[-1])) if p[-1].isdigit() else (p, None)
            nxt = ph[k + 1] if k + 1 < n else None
            last_v = st is not None and not any(q[-1].isdigit() for q in ph[k + 1:])
            stretch = (1.5 if fin else 1.2 if brk == "," else 1.0) if last_v else 1.0
            prev_voiced = bool(us) and T.PH[us[-1][0]][0] in ("v", "n")
            if st is not None:  # 모음
                dur = (0.14 if st == 1 else 0.11 if st == 2 else 0.065) * stretch
                if nxt in ("B", "D", "G", "V", "Z", "DH", "M", "N", "NG", "L") and st:
                    dur *= 1.15
                if base == "AH" and st == 0:
                    acc.append((len(us), 0, wi)); add("ESW", dur, wi)
                elif base in DIPH:
                    a, b = DIPH[base]; acc.append((len(us), st, wi)); add(a, dur * 0.55, wi); add(b, dur * 0.45, wi)
                else:
                    acc.append((len(us), st, wi)); add(MONO[base], dur, wi)
                continue
            stressed_next = nxt is not None and nxt[-1] in "12"
            if base in ("P", "T", "K"):
                b = {"P": "bp", "T": "bt", "K": "bk"}[base]
                after_s = k > 0 and ph[k - 1] == "S"
                if nxt is None or not nxt[-1].isdigit():  # 낱말 끝이나 자음 앞: 짧게 막고 약하게 터뜨림
                    add("_", 0.05, wi); add(b, 0.006, wi)
                elif stressed_next and not after_s:
                    add("_", 0.05, wi); add(b, 0.01, wi); add("h", 0.06, wi)
                else:
                    add("_", 0.035, wi); add(b, 0.008, wi); add("h", 0.015, wi)
            elif base in ("B", "D", "G"):
                b = {"B": "bp", "D": "bt", "G": "bk"}[base]
                add("EVB", 0.04 if prev_voiced else 0.03, wi); add(b, 0.007, wi)
            elif base == "CH":
                add("_", 0.045, wi); add("bt", 0.008, wi); add("sh", 0.06, wi)
            elif base == "JH":
                add("EVB", 0.035, wi); add("bt", 0.007, wi); add("EZH", 0.04, wi)
            elif base == "S":
                add("s", 0.09, wi)
            elif base == "Z":
                add("EVB", 0.02, wi); add("s", 0.06, wi)
            elif base == "SH":
                add("sh", 0.09, wi)
            elif base == "ZH":
                add("EVB", 0.02, wi); add("EZH", 0.06, wi)
            elif base == "F":
                add("EF", 0.08, wi)
            elif base == "V":
                add("EVB", 0.03, wi); add("EF", 0.035, wi)
            elif base == "TH":
                add("ETH", 0.07, wi)
            elif base == "DH":
                add("EVB", 0.035, wi); add("ETH", 0.02, wi)
            elif base == "HH":
                add("h", 0.06, wi)
            elif base in ("M", "N", "NG"):
                add({"M": "m", "N": "n", "NG": "ng"}[base], 0.065 if nxt and nxt[-1].isdigit() else 0.08, wi)
            elif base == "L":
                add("ELD" if (nxt is None or not nxt[-1].isdigit()) else "EL", 0.06, wi)
            elif base == "R":
                add("ER", 0.05, wi)
            elif base == "W":
                add("EW", 0.05, wi)
            elif base == "Y":
                add("EY", 0.045, wi)
        if brk == ",":
            add("_", 0.16, wi)
        elif brk in (".", "?", "!") and wi + 1 < len(words):
            add("_", 0.3, wi)
    return us, acc


def prosody(words, us, acc, ending=None):
    """강세 모음에 높이 봉우리(첫 강세는 더 높게), 문장 안에서 서서히 내려감, 끝은 . 내림 ? 올림 ! 높게 내림."""
    t, start = 0.0, []
    for p, d, _ in us:
        start.append(t); t += d
    total = t; keys = []
    sent_first = True
    for j, (ui, st, wi) in enumerate(acc):
        mid = start[ui] + us[ui][1] / 2
        dec = 1.04 - 0.12 * mid / total
        brk = words[wi][2]
        if st == 1:
            m = 1.16 if sent_first else 1.1; sent_first = False
        elif st == 2:
            m = 1.04
        else:
            m = 0.95
        last_in_sent = brk in (".", "?", "!") and all(a[2] != wi or a[0] <= ui for a in acc[j + 1:])
        keys.append((mid, m * dec))
        if last_in_sent:
            tone = 1.3 if brk == "?" else 0.86 if brk == "!" else 0.8
            if ending == "soft" and brk != "?":
                tone = 0.86
            end = start[ui] + us[ui][1]
            keys.append((end - 0.01, tone * dec)); sent_first = True
    if keys:
        keys = [(0.0, keys[0][1])] + keys + [(total, keys[-1][1])]
    else:
        keys = [(0.0, 1.0), (total, 1.0)]
    return keys, total


def speak_en(text, v, sr=22050, seed=1, flat=False):
    words = g2p(text)
    us, acc = units(words)
    keys, total = prosody(words, us, acc, v.get("ending"))
    if flat:
        keys = [(0.0, 1.0), (total, 1.0)]
    y, info = T.synth_units(us, keys, v, sr, seed)
    info.update(words=words, units=us, keys=keys)
    return y, info
