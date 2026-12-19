/* 6회차부터: 규칙 기반 한국어 말하기 (글자 → 음소 → 길이·높낮이 → 소스-필터 합성)
   tools/voice_tts.py 와 같은 표·규칙을 씁니다. voice-kit.js 다음에 불러옵니다. */
(function (W) {
  "use strict";
  var K = W.VK, TAU = Math.PI * 2;

  /* ---------- 합성 단위(음소) 표 ---------- */
  var FA = [800, 1200, 2500, 3500], FI = [300, 2300, 3000, 3700], FU = [320, 800, 2300, 3300];
  var PH = {
    a: { k: "v", F: FA, A: 1.0 }, e: { k: "v", F: [500, 1900, 2600, 3500], A: 0.95 }, i: { k: "v", F: FI, A: 0.9 },
    o: { k: "v", F: [450, 800, 2600, 3400], A: 0.95 }, u: { k: "v", F: FU, A: 0.9 },
    eo: { k: "v", F: [600, 1000, 2500, 3400], A: 0.95 }, eu: { k: "v", F: [350, 1300, 2400, 3400], A: 0.9 },
    y: { k: "v", F: FI, A: 0.6 }, w: { k: "v", F: FU, A: 0.6 },
    r: { k: "v", F: [350, 1300, 2600, 3500], A: 0.45 }, l: { k: "v", F: [380, 1250, 2700, 3500], A: 0.5 },
    m: { k: "n", F: [250, 1100, 2300, 3300], A: 0.3 }, n: { k: "n", F: [250, 1500, 2600, 3400], A: 0.3 }, ng: { k: "n", F: [250, 1000, 2400, 3300], A: 0.3 },
    h: { k: "h", A: 0.3 },
    s: { k: "f", fc: 5500, bw: 2500, A: 0.35 }, ss: { k: "f", fc: 5800, bw: 2200, A: 0.5 }, sh: { k: "f", fc: 3200, bw: 2000, A: 0.35 },
    bp: { k: "b", fc: 1000, bw: 1500, A: 0.5 }, bt: { k: "b", fc: 4000, bw: 2500, A: 0.5 }, bk: { k: "b", fc: 2000, bw: 1500, A: 0.5 },
    _: { k: "q", A: 0 }
  };
  K.TTS_PH = PH;
  K.TTS_VOWELS = { a: "ㅏ", e: "ㅔ·ㅐ", i: "ㅣ", o: "ㅗ", u: "ㅜ", eo: "ㅓ", eu: "ㅡ" };

  /* ---------- 한글 → 음소 ---------- */
  var LJ = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".split(""), VJ = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ".split(""),
    TJ = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
  K.JAMO = { L: LJ, V: VJ, T: TJ };
  var ONSET = { "ㄱ": "k", "ㄲ": "kk", "ㄴ": "n", "ㄷ": "t", "ㄸ": "tt", "ㄹ": "r", "ㅁ": "m", "ㅂ": "p", "ㅃ": "pp", "ㅅ": "s", "ㅆ": "ss", "ㅇ": "", "ㅈ": "c", "ㅉ": "cc", "ㅊ": "ch", "ㅋ": "kh", "ㅌ": "th", "ㅍ": "ph", "ㅎ": "h" };
  var NUC = { "ㅏ": ["a"], "ㅐ": ["e"], "ㅑ": ["y", "a"], "ㅒ": ["y", "e"], "ㅓ": ["eo"], "ㅔ": ["e"], "ㅕ": ["y", "eo"], "ㅖ": ["y", "e"], "ㅗ": ["o"], "ㅘ": ["w", "a"], "ㅙ": ["w", "e"], "ㅚ": ["w", "e"],
    "ㅛ": ["y", "o"], "ㅜ": ["u"], "ㅝ": ["w", "eo"], "ㅞ": ["w", "e"], "ㅟ": ["w", "i"], "ㅠ": ["y", "u"], "ㅡ": ["eu"], "ㅢ": ["eu", "i"], "ㅣ": ["i"] };
  /* 받침: [대표음(끝소리), 뒤 음절이 ㅇ으로 시작할 때 넘어가는 소리, 남는 받침] */
  var CODA = { "": [null], "ㄱ": ["K", "k"], "ㄲ": ["K", "kk"], "ㄳ": ["K", "ss", "K"], "ㄴ": ["N", "n"], "ㄵ": ["N", "c", "N"], "ㄶ": ["N", "n"], "ㄷ": ["T", "t"],
    "ㄹ": ["L", "r"], "ㄺ": ["K", "k", "L"], "ㄻ": ["M", "m", "L"], "ㄼ": ["L", "p", "L"], "ㄽ": ["L", "ss", "L"], "ㄾ": ["L", "th", "L"], "ㄿ": ["P", "ph", "L"], "ㅀ": ["L", "r"],
    "ㅁ": ["M", "m"], "ㅂ": ["P", "p"], "ㅄ": ["P", "ss", "P"], "ㅅ": ["T", "s"], "ㅆ": ["T", "ss"], "ㅇ": ["NG", null], "ㅈ": ["T", "c"], "ㅊ": ["T", "ch"], "ㅋ": ["K", "kh"], "ㅌ": ["T", "th"], "ㅍ": ["P", "ph"], "ㅎ": ["H", ""] };
  var ASP = { k: "kh", t: "th", p: "ph", c: "ch" }, TENSE = { k: "kk", t: "tt", p: "pp", s: "ss", c: "cc" }, NASAL = { K: "NG", T: "N", P: "M" };
  K.decompose = function (ch) { var c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) return null; return { L: Math.floor(c / 588), V: Math.floor((c % 588) / 28), T: c % 28, code: c + 0xAC00 }; };

  /* 글 → 음절 목록(규칙 적용) */
  K.g2p = function (text) {
    var syl = [], rules = [], word = 0, i;
    for (i = 0; i < text.length; i++) { var ch = text[i], d = K.decompose(ch);
      if (d) { syl.push({ ch: ch, d: d, on: ONSET[LJ[d.L]], nuc: NUC[VJ[d.V]].slice(), coda: TJ[d.T], word: word, brk: "" }); }
      else if (/\s/.test(ch)) { if (syl.length) { syl[syl.length - 1].brk = syl[syl.length - 1].brk || " "; word++; } }
      else if (/[.,?!…~]/.test(ch)) { if (syl.length) { syl[syl.length - 1].brk = ch === "…" ? "," : ch === "~" ? "." : ch; word++; } } }
    syl.forEach(function (s) { var c = CODA[s.coda] || [null]; s.cs = c[0]; });
    for (i = 0; i < syl.length; i++) { var s = syl[i], nx = syl[i + 1], same = nx && !s.brk;
      if (!nx || !same) continue;
      var c = CODA[s.coda] || [null];
      if (s.coda && nx.on === "" && c[1] !== null && c[1] !== undefined) { // 연음
        if (c[1] === "") { rules.push(s.ch + nx.ch + ": ㅎ 받침이 소리 나지 않음"); } else rules.push(s.ch + nx.ch + ": 받침이 뒤로 넘어감(연음)");
        nx.on = c[1]; s.cs = c[2] || null; continue; }
      if (s.cs === "H" && ASP[nx.on]) { rules.push(s.ch + nx.ch + ": ㅎ + " + nx.on + " → 거센소리"); nx.on = ASP[nx.on]; s.cs = null; continue; }
      if ((s.cs === "K" || s.cs === "T" || s.cs === "P") && nx.on === "h") { var m = { K: "kh", T: "th", P: "ph" }[s.cs]; rules.push(s.ch + nx.ch + ": 받침 + ㅎ → 거센소리"); nx.on = m; s.cs = null; continue; }
      if (NASAL[s.cs] && (nx.on === "n" || nx.on === "m")) { rules.push(s.ch + nx.ch + ": 받침이 콧소리로(비음화)"); s.cs = NASAL[s.cs]; continue; }
      if ((s.cs === "N" && nx.on === "r") || (s.cs === "L" && nx.on === "n")) { rules.push(s.ch + nx.ch + ": ㄴ과 ㄹ이 만나 ㄹㄹ(유음화)"); s.cs = "L"; nx.on = "r"; continue; }
      if ((s.cs === "K" || s.cs === "T" || s.cs === "P") && TENSE[nx.on]) { rules.push(s.ch + nx.ch + ": 받침 뒤 된소리(경음화)"); nx.on = TENSE[nx.on]; continue; }
      if (s.cs === "H") s.cs = null;
    }
    syl.forEach(function (s) { if (s.cs === "H") s.cs = null; });
    return { syl: syl, rules: rules };
  };

  /* 음절 → 합성 단위 [이름, 길이(초), 음절 번호] */
  K.units = function (g) {
    var out = [], syl = g.syl;
    function push(p, d, si) { out.push([p, d, si]); }
    function prevVoiced() { var l = out[out.length - 1]; return l && (PH[l[0]].k === "v" || PH[l[0]].k === "n"); }
    syl.forEach(function (s, si) {
      var last = !syl[si + 1] || s.brk === "." || s.brk === "?" || s.brk === "!", fin = s.brk && s.brk !== " ", lenV = fin || last ? 1.6 : s.brk === " " ? 1.15 : 1;
      var on = s.on, mid = prevVoiced();
      if (on) {
        if (on === "k" || on === "t" || on === "p") { push("_", mid ? 0.03 : 0.04, si); push("b" + on, 0.008, si); push("h", mid ? 0.012 : 0.03, si); }
        else if (on === "kh" || on === "th" || on === "ph") { push("_", 0.05, si); push("b" + on[0], 0.01, si); push("h", 0.07, si); }
        else if (on === "kk" || on === "tt" || on === "pp") { push("_", 0.07, si); push("b" + on[0], 0.008, si); push("h", 0.01, si); }
        else if (on === "c") { push("_", mid ? 0.03 : 0.04, si); push("bt", 0.008, si); push("sh", 0.04, si); push("h", mid ? 0.01 : 0.02, si); }
        else if (on === "ch") { push("_", 0.05, si); push("bt", 0.008, si); push("sh", 0.05, si); push("h", 0.06, si); }
        else if (on === "cc") { push("_", 0.07, si); push("bt", 0.008, si); push("sh", 0.03, si); push("h", 0.008, si); }
        else if (on === "s") push("s", 0.1, si);
        else if (on === "ss") push("ss", 0.13, si);
        else if (on === "h") push("h", 0.06, si);
        else if (on === "r") push("r", 0.03, si);
        else push(on, 0.06, si); // m, n
      }
      s.nuc.forEach(function (p) { push(p, p === "y" || p === "w" ? 0.04 : 0.11 * lenV, si); });
      var c = s.cs;
      if (c === "N") push("n", 0.07, si); else if (c === "M") push("m", 0.07, si); else if (c === "NG") push("ng", 0.07, si); else if (c === "L") push("l", 0.07, si);
      else if (c === "K" || c === "T" || c === "P") push("_", 0.06, si);
      if (s.brk === ",") push("_", 0.18, si); else if ((s.brk === "." || s.brk === "?" || s.brk === "!") && syl[si + 1]) push("_", 0.3, si);
    });
    return out;
  };

  /* ---------- 운율: 음절마다 높이 배율 ---------- */
  /* 어절(띄어 쓴 덩어리)마다 낮게 시작해 둘째 음절에서 오르고, 문장 끝은 . 이면 내리고 ? 이면 올림 */
  K.prosody = function (g, units, opts) {
    opts = opts || {}; var syl = g.syl, t = 0, mid = [], st = [], en = [], i;
    units.forEach(function (u) { var si = u[2], k = PH[u[0]].k; if (st[si] == null) st[si] = t; if ((k === "v") && u[0] !== "y" && u[0] !== "w") mid[si] = t + u[1] / 2; t += u[1]; en[si] = t; });
    var total = t, keys = [], words = {};
    syl.forEach(function (s, si) { (words[s.word] = words[s.word] || []).push(si); });
    syl.forEach(function (s, si) { var w = words[s.word], pos = w.indexOf(si), n = w.length, m;
      m = pos === 0 ? 0.94 : pos === 1 ? 1.1 : 1.1 - 0.06 * (pos - 1) / Math.max(1, n - 2);
      var endS = s.brk === "." || s.brk === "?" || s.brk === "!" || !syl[si + 1];
      var dec = 1.04 - 0.12 * (mid[si] != null ? mid[si] : st[si]) / total;
      keys.push([mid[si] != null ? mid[si] : (st[si] + en[si]) / 2, m * dec]);
      if (endS) { var tone = s.brk === "?" ? 1.3 : s.brk === "!" ? 0.92 : 0.8; if (opts.ending === "soft" && s.brk !== "?") tone = 0.86; keys.push([en[si] - 0.01, tone * dec]); } });
    if (keys.length) { keys.unshift([0, keys[0][1]]); keys.push([total, keys[keys.length - 1][1]]); }
    return { keys: keys, total: total };
  };

  /* ---------- 합성: 단위 + 높이 키 → 소리 ---------- */
  function smooth(a, w) { var n = a.length, out = new Float32Array(n), s = 0, i; var get = function (j) { return a[Math.max(0, Math.min(n - 1, j))]; };
    for (i = -w; i < w; i++) s += get(i); for (i = 0; i < n; i++) { out[i] = s / (2 * w); s += get(i + w) - get(i - w); } return out; }
  K.synthUnits = function (units, keys, v, sr, opt) {
    opt = opt || {}; sr = sr || 16000; var speed = opt.speed || v.speed || 1, rnd = K.mulberry(opt.seed || 1), g = function () { return K.gauss(rnd); }, i, k;
    var lens = units.map(function (u) { return Math.max(1, Math.round(sr * u[1] / speed)); }), n = lens.reduce(function (a, b) { return a + b; }, 0);
    var F = [0, 1, 2, 3].map(function () { return new Float32Array(n); }), amp = new Float32Array(n), gv = new Float32Array(n), ga = new Float32Array(n), kinds = [], pos = 0, starts = [];
    var nextF = function (j) { for (var q = j; q < units.length; q++) if (PH[units[q][0]].F) return PH[units[q][0]].F; for (q = j; q >= 0; q--) if (PH[units[q][0]].F) return PH[units[q][0]].F; return FA; };
    units.forEach(function (u, j) { var p = PH[u[0]], f = p.F || nextF(j); starts.push(pos);
      for (var q = 0; q < lens[j]; q++) { var x = pos + q; for (k = 0; k < 4; k++) F[k][x] = f[k] * v.scale; amp[x] = p.k === "v" || p.k === "n" || p.k === "h" ? p.A : 0; gv[x] = p.k === "v" || p.k === "n" ? 1 : 0; ga[x] = p.k === "h" ? 1 : 0; }
      kinds.push(p.k); pos += lens[j]; });
    var wF = Math.max(1, Math.round(sr * 0.0125)), wA = Math.max(1, Math.round(sr * 0.004));
    F = F.map(function (a) { return smooth(a, wF); }); amp = smooth(amp, wA); gv = smooth(gv, wA); ga = smooth(ga, wA);
    /* 높이: 키를 시간(속도 반영)으로 잇기 */
    var kt = keys.map(function (q) { return [q[0] / speed * sr, q[1]]; }), f0 = new Float32Array(n), ki = 0;
    for (i = 0; i < n; i++) { while (ki < kt.length - 2 && kt[ki + 1][0] < i) ki++; var a0 = kt[ki], a1 = kt[Math.min(ki + 1, kt.length - 1)], r = a1[0] > a0[0] ? Math.max(0, Math.min(1, (i - a0[0]) / (a1[0] - a0[0]))) : 0;
      var mult = a0[1] + (a1[1] - a0[1]) * r; f0[i] = v.f0 * Math.max(0.72, Math.min(1.45, 1 + (mult - 1) * (v.range / 0.2))); }
    f0 = smooth(f0, Math.round(sr * 0.02));
    /* 8회차 사람다움 손잡이(v5): drift 느린 높이 흔들림(흰 잡음을 0.2초 폭으로 두 번 고르게 한 것), jitter 주기마다 길이 흔들림, shimmer 주기마다 세기 흔들림. 없으면 예전과 같은 소리 */
    var jit = v.jitter || 0, shim = v.shimmer || 0, drift = v.drift || 0, r2 = K.mulberry((opt.seed || 1) + 31337), g2 = function () { return K.gauss(r2); };
    if (drift > 0) { var rd = K.mulberry((opt.seed || 1) + 4241), dw = new Float32Array(n), dm = 0, ds = 0; for (i = 0; i < n; i++) dw[i] = K.gauss(rd); dw = smooth(smooth(dw, Math.round(sr * 0.1)), Math.round(sr * 0.1)); for (i = 0; i < n; i++) dm += dw[i] / n; for (i = 0; i < n; i++) ds += (dw[i] - dm) * (dw[i] - dm) / n; ds = Math.sqrt(ds) || 1;
      for (i = 0; i < n; i++) f0[i] *= 1 + drift * (dw[i] - dm) / ds; }
    var pul = new Float32Array(n), ph0 = 0, jf = 1;
    for (i = 0; i < n; i++) { var p1 = ph0 + f0[i] * jf * (1 + 0.003 * g()) / sr; if (Math.floor(p1) > Math.floor(ph0)) { pul[i] = shim > 0 ? Math.max(0.2, 1 + shim * g2()) : 1; if (jit > 0) jf = 1 / Math.max(0.8, 1 + jit * g2()); } ph0 = p1; }
    var at = Math.min(0.985, Math.max(0.85, 0.95 + (v.tilt - 1) * 0.05)), sm = K.onePole(K.onePole(pul, at), at), src = new Float32Array(n), prev = 0, mx = 0;
    for (i = 0; i < n; i++) { src[i] = sm[i] - prev; prev = sm[i]; mx = Math.max(mx, Math.abs(src[i])); }
    var bn = v.breath > 0 ? (v.breathAlpha != null ? K.kasdin(n, v.breathAlpha, K.mulberry((opt.seed || 1) + 7919)) : null) : null, y = new Float32Array(n);
    for (i = 0; i < n; i++) { var nz = g(); y[i] = gv[i] * (src[i] / mx + v.breath * 0.3 * (bn ? bn[i] : nz)) + ga[i] * nz * 0.25; }
    var BW = [80, 90, 120, 200];
    for (k = 0; k < 4; k++) { var rr = Math.exp(-Math.PI * BW[k] / sr), y1 = 0, y2 = 0, out = new Float32Array(n);
      for (i = 0; i < n; i++) { var c1 = 2 * rr * Math.cos(TAU * F[k][i] / sr), val = (1 - rr) * y[i] + c1 * y1 - rr * rr * y2; out[i] = val; y2 = y1; y1 = val; } y = out; }
    for (i = 0; i < n; i++) y[i] *= amp[i];
    var lp = K.onePole(y, 0.7), gn = new Float32Array(n); units.forEach(function (u, j) { if (kinds[j] === "n") for (var q = starts[j]; q < starts[j] + lens[j]; q++) gn[q] = 1; });
    gn = smooth(gn, Math.max(1, Math.round(sr * 0.008))); for (i = 0; i < n; i++) y[i] = y[i] * (1 - gn[i]) + lp[i] * 1.6 * gn[i];
    var peak = 0; for (i = 0; i < n; i++) peak = Math.max(peak, Math.abs(y[i]));
    units.forEach(function (u, j) { var p = PH[u[0]]; if (p.k !== "f" && p.k !== "b") return;
      var m = lens[j], wn = new Float32Array(m); for (var q = 0; q < m; q++) wn[q] = g();
      var fr = K.resonator(wn, Math.min(p.fc, sr * 0.45), p.bw, sr), fm = 0;
      for (q = 0; q < m; q++) { var e = p.k === "b" ? Math.exp(-q / (m * 0.35)) : Math.min(1, q / (m * 0.25), (m - q) / (m * 0.2)); fr[q] *= e; fm = Math.max(fm, Math.abs(fr[q])); }
      for (q = 0; q < m; q++) y[starts[j] + q] += fr[q] / (fm || 1) * p.A * peak; });
    K.normalize(y, 0.95); var ev = K.env(n, sr, 0.01, 0.03); for (i = 0; i < n; i++) y[i] *= ev[i];
    var sil = Math.round(sr * 0.12), res = new Float32Array(n + 2 * sil); res.set(y, sil);
    return { y: res, sr: sr, starts: starts.map(function (s) { return s + sil; }), lens: lens, f0: f0, off: sil };
  };

  /* 글 → 소리 한 번에 */
  K.speak = function (text, v, opt) {
    opt = opt || {}; if (typeof v === "string") v = (K.VOICES4 || K.VOICES3)[v];
    var g = K.g2p(text), u = K.units(g), pr = K.prosody(g, u, { ending: opt.ending || v.ending }), s = K.synthUnits(u, opt.flat ? [[0, 1], [pr.total, 1]] : pr.keys, v, opt.sr || 16000, opt);
    s.g = g; s.units = u; s.keys = pr.keys; return s;
  };

  /* 6회차 목소리(v4): v3 숨 + 말 빠르기·끝맺음 */
  K.VOICES4 = {};
  [["haru", 1.12, "bright"], ["sia", 1.0, "clear"], ["moa", 0.88, "soft"]].forEach(function (r) { var o = {}, b = K.VOICES3[r[0]]; for (var key in b) o[key] = b[key]; o.speed = r[1]; o.ending = r[2]; K.VOICES4[r[0]] = o; });
})(window);
/* 8회차 최종 목소리(v5): v4 + 사람다움 손잡이(jitter·shimmer·drift). voices/voice_design.json v5와 같은 값 */
(function (W) {
  var K = W.VK; K.VOICES5 = {};
  [["haru", 0.006, 0.028, 0.015], ["sia", 0.004, 0.022, 0.010], ["moa", 0.007, 0.032, 0.012]].forEach(function (r) { var o = {}, b = K.VOICES4[r[0]]; for (var key in b) o[key] = b[key]; o.jitter = r[1]; o.shimmer = r[2]; o.drift = r[3]; K.VOICES5[r[0]] = o; });
})(window);
/* v6 (2026-12-19): 하루를 사용자가 준 하루 영상의 측정값에 맞추고(voices/haru_reference.json), 시아·모아는 하루 값에서 옮김. voices/voice_design.json v6와 같은 값 */
(function (W) {
  var K = W.VK; K.VOICES6 = {};
  [["haru", 284, 0.6, 1.29, 0.61, 0.105], ["sia", 261, 0.24, 1.194, 0.81, 0.063], ["moa", 227, 0.288, 1.135, 1.01, 0.28]].forEach(function (r) { var o = {}, b = K.VOICES5[r[0]]; for (var key in b) o[key] = b[key]; o.f0 = r[1]; o.range = r[2]; o.scale = r[3]; o.tilt = r[4]; o.breath = r[5]; K.VOICES6[r[0]] = o; });
  /* 감정 배율 가안: 높이·폭·빠르기는 곱하고 밝기·숨은 더함 */
  K.EMOTIONS = { "기본": [1, 1, 1, 0, 0], "기쁨": [1.1, 1.35, 1.08, -0.1, 0], "놀람": [1.25, 1.6, 1.12, -0.15, 0.03], "슬픔": [0.9, 0.55, 0.82, 0.25, 0.12], "화남": [1.05, 1.2, 1.1, -0.3, 0], "속삭임": [0.95, 0.7, 0.9, 0.2, 0.4] };
  K.withEmotion = function (v, name) { var e = K.EMOTIONS[name] || K.EMOTIONS["기본"], o = {}, key; for (key in v) o[key] = v[key];
    o.f0 = v.f0 * e[0]; o.range = v.range * e[1]; o.speed = (v.speed || 1) * e[2]; o.tilt = v.tilt + e[3]; o.breath = Math.min(0.6, (v.breath || 0) + e[4]); return o; };
})(window);
/* v7 (2026-12-19): 새 기준 영상(사용자 직접 생성)의 목소리를 모아에 맞추고(voices/v7_reference.json), 하루는 그보다 나이 든 톤, 시아는 가장 어른스러운 톤. voices/voice_design.json v7와 같은 값 */
(function (W) {
  var K = W.VK; K.VOICES7 = {};
  [["haru", 277, 0.45, 1.39, 0.3, 0.08], ["sia", 233, 0.4, 1.29, 0.55, 0.06], ["moa", 329, 0.78, 1.49, 0.0, 0.055]].forEach(function (r) { var o = {}, b = K.VOICES6[r[0]]; for (var key in b) o[key] = b[key]; o.f0 = r[1]; o.range = r[2]; o.scale = r[3]; o.tilt = r[4]; o.breath = r[5]; K.VOICES7[r[0]] = o; });
  /* 작화선생(어른 선생님, v7에서 더함): 시아 값을 바탕으로 높이·몸집·밝기·빠르기를 바꿈 */
  var t = {}, sb = K.VOICES7.sia; for (var key in sb) t[key] = sb[key];
  t.f0 = 200; t.range = 0.3; t.scale = 1.18; t.tilt = 0.75; t.breath = 0.07; t.speed = 0.95; t.ending = "clear"; K.VOICES7.teacher = t;
})(window);
