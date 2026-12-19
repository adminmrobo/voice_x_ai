/* 4회차 · 어떤 소리도 알아듣는 기계 — 실험 패널 스크립트 (voice-kit.js · voice-ml.js 사용) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, fmt = K.fmt, SR = 16000;
  function btnGroup(sel, cb) { $$(sel).forEach(function (b) { b.addEventListener("click", function () { $$(sel).forEach(function (x) { x.classList.toggle("on", x === b); }); cb(b); }); }); }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }

  /* 세 이름을 이어 말한 소리(하루 → 시아 → 모아, 각자 자기 목소리) */
  var UTT = null;
  function utt() {
    if (UTT) return UTT;
    var parts = [["haru", "haru"], ["sia", "sia"], ["moa", "moa"]], gap = Math.round(SR * 0.15), segs = [], chunks = [], pos = 0;
    parts.forEach(function (p, i) { var x = K.word(p[0], SR, p[1], 1, 3 + i), s0 = Math.round(SR * 0.15), body = x.subarray(s0, x.length - s0);
      chunks.push(new Float32Array(gap)); pos += gap; segs.push({ w: p[0], a: pos / SR, b: (pos + body.length) / SR }); chunks.push(body); pos += body.length; });
    chunks.push(new Float32Array(gap)); pos += gap;
    var y = new Float32Array(pos), o = 0; chunks.forEach(function (c) { y.set(c, o); o += c.length; });
    UTT = { y: y, segs: segs, dur: pos / SR }; return UTT;
  }

  /* ---------- 단계 1: 데이터 크기 ---------- */
  function initScale() {
    var k = K.cv("scaleCv"); if (!k) return;
    var D = [["TIMIT (1993, 영어 낭독)", 5.4, C.muted], ["LibriSpeech (2015, 영어 오디오북)", 960, C.c1], ["Whisper 중 영어 외 96개 언어", 117000, C.teal], ["Whisper 전체 (2022)", 680000, C.amber]], mode = "lin";
    function draw() { K.clear(k); var x0 = 250, W = k.w - x0 - 90, bh = 40, y0 = 30;
      if (mode === "log") { for (var e = 0; e <= 6; e++) { var gx = x0 + W * e / 6; K.hline(k, gx, 16, gx, k.h - 26); K.txt(k, "10" + "⁰¹²³⁴⁵⁶"[e], gx, k.h - 8, C.muted, 12, "center"); } }
      else { [0, 200000, 400000, 600000].forEach(function (v) { var gx = x0 + W * v / 700000; K.hline(k, gx, 16, gx, k.h - 26); K.txt(k, (v / 10000) + "만", gx, k.h - 8, C.muted, 12, "center"); }); }
      D.forEach(function (d, i) { var y = y0 + i * (bh + 18), w = mode === "log" ? W * Math.log10(d[1]) / 6 : W * d[1] / 700000;
        k.g.fillStyle = d[2]; k.g.fillRect(x0, y, Math.max(1, w), bh); K.txt(k, d[0], x0 - 10, y + bh / 2 + 5, C.ink, 13, "right"); K.txt(k, d[1].toLocaleString() + "시간", x0 + Math.max(1, w) + 6, y + bh / 2 + 5, C.muted, 12); });
      $("#scaleOut").innerHTML = mode === "log" ? "로그 눈금: 한 칸이 10배. TIMIT에서 Whisper까지 약 " + fmt(Math.log10(680000 / 5.4), 1) + "칸(약 " + Math.round(680000 / 5.4).toLocaleString() + "배)." : "보통 눈금: Whisper 막대가 너무 길어 TIMIT 막대는 폭이 " + fmt(W * 5.4 / 700000, 3) + "픽셀, 보이지 않습니다."; }
    btnGroup("[data-scale]", function (b) { mode = b.getAttribute("data-scale"); draw(); }); draw();
  }

  /* ---------- 단계 2: 30초 로그 멜 ---------- */
  function initMel() {
    var k = K.cv("melCv"); if (!k) return; var pad = 0, u = utt(), M = K.logMelSeq(u.y, SR, 80);
    function draw() { K.clear(k); var x0 = 50, W = k.w - 70, y0 = 10, H = k.h - 50, T = pad ? 3000 : M.length, cols = [];
      for (var t = 0; t < T; t++) cols.push(t < M.length ? M[t] : new Float64Array(80));
      K.heat(k, cols, x0, y0, W, H, 0.15, 1);
      if (pad) { var xe = x0 + W * M.length / 3000; k.g.strokeStyle = C.amber; k.g.lineWidth = 2; k.g.strokeRect(x0, y0, xe - x0, H); K.txt(k, "소리 " + fmt(u.dur, 2) + "초", xe + 6, y0 + 18, C.amber, 13); K.txt(k, "채운 여백(0) — Whisper 정규화 뒤에는 가장 낮은 값", x0 + W * 0.55, y0 + H / 2, "#adb5bd", 14, "center"); }
      else u.segs.forEach(function (s) { var a = x0 + W * s.a / u.dur, b = x0 + W * s.b / u.dur; K.txt(k, K.WORD_KO[s.w], (a + b) / 2, y0 + 16, "#fff", 13, "center"); });
      K.txt(k, "멜 80칸 ↑", 4, y0 + 12, C.muted, 11); K.txt(k, pad ? "0 ~ 30초 (3,000조각) →" : "0 ~ " + fmt(u.dur, 2) + "초 (" + M.length + "조각) →", x0 + W, k.h - 12, C.muted, 12, "right");
      $("#melOut").innerHTML = "소리 길이 <b>" + fmt(u.dur, 2) + "초</b> = 조각 " + M.length + "개 · " + (pad ? "30초 액자 3,000조각 중 소리가 차지한 비율 <b>" + fmt(M.length / 3000 * 100, 1) + "%</b>, 여백 " + fmt(100 - M.length / 30, 1) + "% · 그림 크기 80 × 3,000 = 240,000칸" : "그림 크기 80 × " + M.length + " = " + (80 * M.length).toLocaleString() + "칸"); }
    btnGroup("[data-pad]", function (b) { pad = +b.getAttribute("data-pad"); draw(); });
    $("#melPlay").addEventListener("click", function () { K.play(u.y, SR); }); draw();
  }

  /* ---------- 단계 3: 특수 토큰 ---------- */
  function initTok() {
    var svg = $("#encSvg"); if (!svg) return; var u = utt();
    svg.innerHTML = '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="#5c6b7a"/></marker></defs>' +
      '<rect x="10" y="40" width="150" height="70" rx="10" fill="#f4f6f9" stroke="#dfe4ea"/><text x="85" y="72" text-anchor="middle" font-size="14" fill="#1b2330">로그 멜 80×3000</text><text x="85" y="92" text-anchor="middle" font-size="12" fill="#5c6b7a">(단계 2)</text>' +
      '<line x1="160" y1="75" x2="215" y2="75" stroke="#5c6b7a" stroke-width="2" marker-end="url(#ar)"/>' +
      '<rect x="220" y="30" width="200" height="90" rx="10" fill="#e7f5ff" stroke="#a5d8ff"/><text x="320" y="68" text-anchor="middle" font-size="15" fill="#1864ab">인코더</text><text x="320" y="90" text-anchor="middle" font-size="12" fill="#1864ab">소리를 1,500조각으로 요약</text>' +
      '<line x1="420" y1="75" x2="505" y2="75" stroke="#5c6b7a" stroke-width="2" marker-end="url(#ar)"/><text x="462" y="66" text-anchor="middle" font-size="11" fill="#5c6b7a">어텐션</text>' +
      '<rect x="510" y="30" width="200" height="90" rx="10" fill="#e6fcf5" stroke="#96f2d7"/><text x="610" y="68" text-anchor="middle" font-size="15" fill="#087f5b">디코더</text><text x="610" y="90" text-anchor="middle" font-size="12" fill="#087f5b">토큰을 하나씩 씀</text>' +
      '<line x1="710" y1="75" x2="765" y2="75" stroke="#5c6b7a" stroke-width="2" marker-end="url(#ar)"/><text x="830" y="80" text-anchor="middle" font-size="14" fill="#1b2330">아래 토큰 줄</text>' +
      '<path d="M690,120 C690,145 560,145 560,122" fill="none" stroke="#5c6b7a" stroke-dasharray="4 3" marker-end="url(#ar)"/><text x="625" y="160" text-anchor="middle" font-size="11" fill="#5c6b7a">쓴 토큰을 다시 입력</text>';
    function ts(t) { return "<|" + (Math.round(t / 0.02) * 0.02).toFixed(2) + "|>"; }
    var S = u.segs, ko = K.WORD_KO, TASK = {
      tr: [["sp", "<|startoftranscript|>"], ["sp", "<|ko|>"], ["sp", "<|transcribe|>"], ["sp", "<|notimestamps|>"], ["tx", "하루"], ["tx", ","], ["tx", " 시아"], ["tx", ","], ["tx", " 모아"], ["sp", "<|endoftext|>"]],
      ts: [["sp", "<|startoftranscript|>"], ["sp", "<|ko|>"], ["sp", "<|transcribe|>"]].concat([].concat.apply([], S.map(function (s, i) { return [["ts", ts(s.a)], ["tx", (i ? " " : "") + ko[s.w]], ["ts", ts(s.b)]]; }))).concat([["sp", "<|endoftext|>"]]),
      en: [["sp", "<|startoftranscript|>"], ["sp", "<|ko|>"], ["sp", "<|translate|>"], ["sp", "<|notimestamps|>"], ["tx", "Haru"], ["tx", ","], ["tx", " Sia"], ["tx", ","], ["tx", " Moa"], ["sp", "<|endoftext|>"]],
      lid: [["sp", "<|startoftranscript|>"], ["sp", "<|ko|>"]] };
    var NOTE = { tr: "지시 4개 + 내용 5개 + 끝 1개. 쉼표와 띄어쓰기도 토큰입니다.", ts: "시각 토큰은 20ms 단위로 반올림한 값입니다. 여기서는 합성기가 실제로 넣은 낱말 구간(" + S.map(function (s) { return ko[s.w] + " " + fmt(s.a, 2) + "~" + fmt(s.b, 2) + "초"; }).join(", ") + ")으로 적었습니다.",
      en: "언어 토큰은 여전히 <|ko|>(들은 소리의 언어)이고, 할 일 토큰만 <|translate|>로 바뀌었습니다. 이름처럼 옮길 수 없는 낱말은 소리 나는 대로 적습니다.",
      lid: "<|startoftranscript|> 다음 칸에서 언어 토큰 약 100가지의 확률을 보고 가장 높은 것을 고른 뒤 멈춥니다. 예: ko 0.93, ja 0.03, en 0.02 … (설명용 숫자)" };
    function show(t) { $("#tokRow").innerHTML = TASK[t].map(function (p) { return '<span class="' + p[0] + '">' + esc(p[1]) + "</span>"; }).join(""); $("#tokOut").innerHTML = "토큰 " + TASK[t].length + "개 · " + esc(NOTE[t]).replace(/&lt;\|/g, "&lt;|"); }
    btnGroup("[data-task]", function (b) { show(b.getAttribute("data-task")); }); show("tr");
  }

  /* ---------- 단계 4: 어텐션 ---------- */
  function mfccIdx(x) {
    var n = 400, hop = 160, nfft = 512, bank = K.melBank(40, nfft, SR), win = K.window("hann", n), rows = [], es = [];
    for (var s = 0; s + n <= x.length; s += hop) { var m = K.magSpec(x, s, n, win, nfft), e = 0; for (var j = 0; j < m.length; j++) e += m[j] * m[j]; es.push(10 * Math.log10(e + 1e-10));
      rows.push(K.dct(K.applyMel(m, bank).map(function (p) { return 10 * Math.log10(p + 1e-10); }), 13).slice(1)); }
    var mx = Math.max.apply(null, es), keep = [], idx = []; rows.forEach(function (r, i) { if (es[i] > mx - 35) { keep.push(r); idx.push(i); } });
    var mean = new Array(12).fill(0); keep.forEach(function (r) { r.forEach(function (v, k) { mean[k] += v / keep.length; }); });
    return { rows: keep.map(function (r) { return r.map(function (v, k) { return v - mean[k]; }); }), idx: idx };
  }
  function initAtt() {
    var k = K.cv("attCv"); if (!k) return;
    var PH = ["h", "a", "r", "u"], KO = { h: "ㅎ", a: "아", r: "ㄹ", u: "우" };
    /* 질문: 모아 목소리의 "하루"에서 음소 구간별 평균 MFCC (합성기에 넣은 길이로 구간을 앎) */
    function phoneFrames(x, f) { var sil = 0.15, t = sil, bounds = K.WORDS.haru.map(function (p) { var a = t; t += p[1]; return [p[0], a, t]; });
      return f.idx.map(function (i) { var tm = (i * 160 + 200) / SR; for (var b = 0; b < bounds.length; b++) if (tm < bounds[b][2]) return bounds[b][0]; return "u"; }); }
    var xq = K.word("haru", SR, "moa", 1, 4), fq = mfccIdx(xq), lab = phoneFrames(xq, fq), Q = PH.map(function (p) { var s = new Array(12).fill(0), c = 0; fq.rows.forEach(function (r, i) { if (lab[i] === p) { r.forEach(function (v, j) { s[j] += v; }); c++; } }); return s.map(function (v) { return v / Math.max(1, c); }); });
    var xk = K.word("haru", SR, "haru", 1, 8), fk = mfccIdx(xk), KK = fk.rows, labK = phoneFrames(xk, fk), T = KK.length;
    function draw() { var tau = +$("#attT").value; $("#attTo").textContent = fmt(tau, 1);
      var Wt = Q.map(function (q) { var sc = KK.map(function (r) { var d = 0; for (var j = 0; j < 12; j++) d += (r[j] - q[j]) * (r[j] - q[j]); return -Math.sqrt(d) * tau * 0.25; }), m = Math.max.apply(null, sc), e = sc.map(function (v) { return Math.exp(v - m); }), s = e.reduce(function (a, b) { return a + b; }, 0); return e.map(function (v) { return v / s; }); });
      K.clear(k); var x0 = 50, W = k.w - 70, top = 8, wh = 70, y0 = top + wh + 14, H = k.h - y0 - 40, rh = H / 4;
      var s0 = fk.idx[0] * 160, s1 = (fk.idx[T - 1] + 1) * 160 + 240; K.wave(k, xk, x0, top, W, wh, C.navy, s0, s1);
      var hit = 0, peakTxt = [];
      PH.forEach(function (p, i) { var y = y0 + i * rh, mx = Math.max.apply(null, Wt[i]), arg = Wt[i].indexOf(mx);
        for (var t = 0; t < T; t++) { var rgb = K.colormap(Math.min(1, Wt[i][t] * T / 12)); k.g.fillStyle = "rgb(" + rgb.map(Math.round).join(",") + ")"; k.g.fillRect(x0 + W * t / T, y + 1, W / T + 1, rh - 2); }
        K.txt(k, KO[p], x0 - 8, y + rh / 2 + 5, C.ink, 14, "right"); if (labK[arg] === p) hit++; peakTxt.push(KO[p] + " → " + KO[labK[arg]] + " 자리(무게 " + fmt(mx, 2) + ")"); });
      var bx = 0; for (var t2 = 0; t2 < T; t2++) if (t2 === 0 || labK[t2] !== labK[t2 - 1]) { var xx = x0 + W * t2 / T; K.hline(k, xx, y0 + H, xx, y0 + H + 8, C.muted, 1); K.txt(k, KO[labK[t2]], xx + 3, y0 + H + 22, C.muted, 12); }
      K.txt(k, "실제 음소 구간(합성기에 넣은 길이)", x0 + W, y0 + H + 22, C.muted, 11, "right");
      $("#attOut").innerHTML = "선명도 " + fmt(tau, 1) + " · 줄마다 무게가 가장 큰 조각: " + peakTxt.join(" · ") + "<br>제 자리를 가장 세게 본 음소 <b>" + hit + " / 4</b> (질문은 모아 목소리, 열쇠는 하루 목소리)"; }
    $("#attT").addEventListener("input", draw); draw();
  }

  /* ---------- 단계 5: 바이트 BPE ---------- */
  function initBpe() {
    var inp = $("#bpeIn"), k = K.cv("bpeCv"); if (!inp || !k) return;
    var enc = new TextEncoder(), dec = new TextDecoder("utf-8", { fatal: true }), seq, merges, hist, chars;
    function show(tk) { try { return dec.decode(Uint8Array.from(tk)).replace(/ /g, "␣"); } catch (e) { return "⟨" + tk.map(function (b) { return b.toString(16); }).join(" ") + "⟩"; } }
    function reset() { var s = inp.value.trim(); chars = Array.from(s).length; seq = Array.from(enc.encode(s)).map(function (b) { return [b]; }); merges = []; hist = [seq.length]; draw(); }
    function step() { var cnt = {}, best = null, bc = 1; for (var i = 0; i + 1 < seq.length; i++) { var key = seq[i].join(",") + "|" + seq[i + 1].join(","); cnt[key] = (cnt[key] || 0) + 1; if (cnt[key] > bc) { bc = cnt[key]; best = key; } }
      if (!best) return false; var out = []; for (var j = 0; j < seq.length; j++) { if (j + 1 < seq.length && seq[j].join(",") + "|" + seq[j + 1].join(",") === best) { out.push(seq[j].concat(seq[j + 1])); j++; } else out.push(seq[j]); }
      var pr = best.split("|").map(function (s) { return s.split(",").map(Number); }); merges.push({ a: pr[0], b: pr[1], n: bc }); seq = out; hist.push(seq.length); return true; }
    function draw() { K.clear(k); var x0 = 50, W = k.w - 70, H = k.h - 40, y0 = 10, mx = hist[0], N = Math.max(10, hist.length - 1);
      K.hline(k, x0, y0 + H, x0 + W, y0 + H); K.txt(k, mx, x0 - 6, y0 + 10, C.muted, 11, "right"); K.txt(k, "0", x0 - 6, y0 + H, C.muted, 11, "right");
      var cy = y0 + H - H * chars / mx; k.g.setLineDash([5, 4]); K.hline(k, x0, cy, x0 + W, cy, C.amber, 1.5); k.g.setLineDash([]); K.txt(k, "글자 수 " + chars, x0 + W - 4, cy - 5, C.amber, 12, "right");
      K.line(k, hist.map(function (v, i) { return x0 + W * i / N; }), hist.map(function (v) { return y0 + H - H * v / mx; }), C.teal, 2.5);
      hist.forEach(function (v, i) { K.dot(k, x0 + W * i / N, y0 + H - H * v / mx, 3, C.teal); });
      K.txt(k, "합치기 횟수 →", x0 + W, k.h - 6, C.muted, 12, "right");
      $("#bpeTok").innerHTML = seq.slice(0, 80).map(function (t) { return "<span" + (t.length > 1 ? ' class="tx"' : "") + ">" + esc(show(t)) + "</span>"; }).join("") + (seq.length > 80 ? "<span>…</span>" : "");
      var last = merges.slice(-3).map(function (m) { return esc(show(m.a)) + " + " + esc(show(m.b)) + " → " + esc(show(m.a.concat(m.b))) + " (" + m.n + "번)"; });
      $("#bpeOut").innerHTML = "합치기 <b>" + merges.length + "번</b> · 토큰 <b>" + seq.length + "개</b> (글자 " + chars + "개, 바이트 " + hist[0] + "개 · 토큰 수 / 글자 수 = " + fmt(seq.length / chars, 2) + ")" + (last.length ? "<br>최근 합치기: " + last.join(" · ") : "") + "<br><span class=\"note\">⟨eb b8⟩처럼 보이는 것은 한 글자를 이루다 만 바이트 조각입니다.</span>"; }
    $("#bpeStep").addEventListener("click", function () { step(); draw(); });
    $("#bpe10").addEventListener("click", function () { for (var i = 0; i < 10; i++) if (!step()) break; draw(); });
    $("#bpeReset").addEventListener("click", reset);
    $("#bpeEn").addEventListener("click", function () { inp.value = "haru sia moa haru met sia and moa day by day they make sound sia hears sound and moa makes sound"; reset(); });
    inp.addEventListener("change", reset); reset();
  }

  /* ---------- 단계 6: 빔 탐색 ---------- */
  function initBeam() {
    var svg = $("#beamSvg"); if (!svg) return;
    var T1 = [["아", 0.5], ["하", 0.4], ["가", 0.1]], T2 = { "아": [["르", 0.4], ["루", 0.35], ["로", 0.25]], "하": [["루", 0.9], ["로", 0.1]], "가": [["루", 0.6], ["로", 0.4]] };
    function run(B) {
      var beam1 = T1.slice().sort(function (a, b) { return b[1] - a[1]; }).slice(0, B).map(function (x) { return x[0]; });
      var cand = []; beam1.forEach(function (f) { T2[f].forEach(function (s) { cand.push([f + s[0], T1.filter(function (x) { return x[0] === f; })[0][1] * s[1], f, s[0]]); }); });
      cand.sort(function (a, b) { return b[1] - a[1]; }); var keep = cand.slice(0, B), best = keep[0];
      var h = "", x1 = 140, x2 = 470, x3 = 760, Y1 = { "아": 60, "하": 160, "가": 250 }, y2 = {};
      h += '<text x="40" y="160" font-size="15" fill="#1b2330">시작</text>';
      T1.forEach(function (t) { var on = beam1.indexOf(t[0]) >= 0; h += '<line x1="80" y1="155" x2="' + (x1 - 18) + '" y2="' + Y1[t[0]] + '" stroke="' + (on ? "#1f3a5f" : "#ced4da") + '" stroke-width="' + (on ? 3 : 1.5) + '"/>';
        h += '<circle cx="' + x1 + '" cy="' + Y1[t[0]] + '" r="18" fill="' + (on ? "#e7f5ff" : "#f8f9fa") + '" stroke="' + (on ? "#1f3a5f" : "#ced4da") + '"/><text x="' + x1 + '" y="' + (Y1[t[0]] + 5) + '" text-anchor="middle" font-size="15">' + t[0] + '</text><text x="' + (x1 - 60) + '" y="' + (Y1[t[0]] - 6) + '" font-size="12" fill="#5c6b7a">' + t[1] + "</text>"; });
      var yy = 22; T1.forEach(function (t) { T2[t[0]].forEach(function (s) { var key = t[0] + s[0], p = t[1] * s[1], expanded = beam1.indexOf(t[0]) >= 0, kept = keep.some(function (c) { return c[0] === key; }), isBest = best[0] === key;
        y2[key] = yy; h += '<line x1="' + (x1 + 18) + '" y1="' + Y1[t[0]] + '" x2="' + (x2 - 26) + '" y2="' + yy + '" stroke="' + (kept ? "#1f3a5f" : expanded ? "#adb5bd" : "#e9ecef") + '" stroke-width="' + (kept ? 3 : 1.2) + '"' + (expanded ? "" : ' stroke-dasharray="3 3"') + "/>";
        h += '<rect x="' + (x2 - 26) + '" y="' + (yy - 13) + '" width="52" height="26" rx="6" fill="' + (kept ? "#e6fcf5" : "#fff") + '" stroke="' + (isBest ? "#c92a2a" : kept ? "#087f5b" : "#dee2e6") + '" stroke-width="' + (isBest ? 3 : 1) + '"/><text x="' + x2 + '" y="' + (yy + 5) + '" text-anchor="middle" font-size="14" fill="' + (expanded ? "#1b2330" : "#adb5bd") + '">' + key + "</text>";
        h += '<text x="' + (x2 + 36) + '" y="' + (yy + 5) + '" font-size="12" fill="' + (expanded ? "#5c6b7a" : "#ced4da") + '">' + t[1] + " × " + s[1] + " = " + fmt(p, 3) + (expanded ? "" : " (계산 안 함)") + "</text>"; yy += 34; }); });
      svg.innerHTML = h;
      $("#beamOut").innerHTML = "빔 폭 <b>" + B + "</b> · 첫 단계에 남긴 토큰: " + beam1.join(", ") + " · 계산한 후보 " + cand.length + "개 → 최종 <b>\"" + best[0] + "\" (" + fmt(best[1], 3) + ")</b>" + (best[0] === "하루" ? " ✓ 문장 전체로 가장 높은 후보" : " — 문장 전체로는 \"하루\"(0.360)가 더 높습니다");
    }
    btnGroup("[data-beam]", function (b) { run(+b.getAttribute("data-beam")); }); run(1);
  }

  /* ---------- 단계 7: WER · CER ---------- */
  function initWer() {
    var r = $("#werRef"), h = $("#werHyp"); if (!r) return;
    function opsHtml(ops) { return '<span class="ops">' + ops.map(function (o) { var c = { "=": "eq", S: "S", D: "D", I: "I" }[o[0]], t = o[0] === "D" ? o[1] : o[0] === "S" ? o[1] + "→" + o[2] : o[0] === "I" ? "+" + o[2] : o[1]; return '<span class="' + c + '">' + esc(t) + "</span>"; }).join("") + "</span>"; }
    function cnt(ops) { var c = { S: 0, D: 0, I: 0 }; ops.forEach(function (o) { if (c[o[0]] != null) c[o[0]]++; }); return c; }
    function upd() { var rw = r.value.trim().split(/\s+/).filter(Boolean), hw = h.value.trim().split(/\s+/).filter(Boolean), rc = Array.from(r.value.replace(/\s/g, "")), hc = Array.from(h.value.replace(/\s/g, ""));
      var w = K.editOps(rw, hw), c = K.editOps(rc, hc), wc = cnt(w.ops), cc = cnt(c.ops);
      $("#werOut").innerHTML = "<b>WER</b> = (바꾸기 " + wc.S + " + 지우기 " + wc.D + " + 넣기 " + wc.I + ") / 정답 " + rw.length + "낱말 = <b>" + fmt(w.dist / Math.max(1, rw.length) * 100, 1) + "%</b><br>" + opsHtml(w.ops) +
        "<br><b>CER</b>(공백 빼고) = (" + cc.S + " + " + cc.D + " + " + cc.I + ") / 정답 " + rc.length + "글자 = <b>" + fmt(c.dist / Math.max(1, rc.length) * 100, 1) + "%</b><br>" + opsHtml(c.ops) +
        '<br><span class="note">노랑: 바꾸기 · 빨강 취소선: 지우기 · 파랑 +: 넣기</span>'; }
    [r, h].forEach(function (e) { e.addEventListener("input", upd); });
    $$("[data-wex]").forEach(function (b) { b.addEventListener("click", function () { h.value = b.getAttribute("data-wex"); upd(); }); }); upd();
  }

  /* ---------- 단계 8: 환각 점검 ---------- */
  function zlibLen(bytes) {
    if (!window.CompressionStream) return Promise.resolve(null);
    var cs = new CompressionStream("deflate"), w = cs.writable.getWriter(); w.write(bytes); w.close();
    return new Response(cs.readable).arrayBuffer().then(function (ab) { return ab.byteLength; });
  }
  function initHal() {
    var t = $("#halTxt"), k = K.cv("halCv"); if (!t || !k) return;
    function upd() { var lp = +$("#halLp").value, ns = +$("#halNs").value; $("#halLpo").textContent = fmt(lp, 2).replace("-", "−"); $("#halNso").textContent = fmt(ns, 2);
      var bytes = new TextEncoder().encode(t.value);
      zlibLen(bytes).then(function (zl) { var ratio = zl ? bytes.length / zl : null;
        var silence = ns > 0.6 && lp < -1, retry = !silence && ((ratio != null && ratio > 2.4) || lp < -1), verdict = silence ? "무음으로 처리 (글을 버림)" : retry ? "온도를 올려 다시 시도" : "글을 남김";
        K.clear(k); var rows = [["압축률", ratio == null ? 0 : ratio, 2.4, 6, "높으면 되풀이"], ["평균 로그 확률", lp, -1, -3, "낮으면 자신 없음"], ["무음 확률", ns, 0.6, 1, "높으면 무음 의심"]], x0 = 140, W = k.w - 300;
        rows.forEach(function (r, i) { var y = 14 + i * 44, lo = r[0] === "평균 로그 확률" ? -3 : 0, hi = r[0] === "평균 로그 확률" ? 0 : r[3], X = function (v) { return x0 + W * (v - lo) / (hi - lo); };
          k.g.fillStyle = C.soft; k.g.fillRect(x0, y, W, 24); var bad = r[0] === "평균 로그 확률" ? r[1] < r[2] : r[1] > r[2];
          k.g.fillStyle = bad ? C.amber : C.teal; if (r[0] === "평균 로그 확률") k.g.fillRect(X(r[1]), y, X(0) - X(r[1]), 24); else k.g.fillRect(x0, y, X(Math.min(hi, r[1])) - x0, 24);
          K.hline(k, X(r[2]), y - 4, X(r[2]), y + 28, C.red, 2); K.txt(k, r[0], x0 - 10, y + 17, C.ink, 13, "right"); K.txt(k, (r[1] < 0 ? "−" + fmt(-r[1], 2) : fmt(r[1], 2)) + " (기준 " + r[2] + ", " + r[4] + ")", x0 + W + 10, y + 17, bad ? C.amber : C.muted, 12); });
        $("#halOut").innerHTML = "바이트 " + bytes.length + " → 압축 " + (zl == null ? "?" : zl) + "바이트, 압축률 <b>" + (ratio == null ? "이 브라우저는 압축 계산을 지원하지 않음" : fmt(ratio, 2)) + "</b> · 판정: <b>" + verdict + "</b>"; }); }
    [t, $("#halLp"), $("#halNs")].forEach(function (e) { e.addEventListener("input", upd); });
    $$("[data-hal]").forEach(function (b) { b.addEventListener("click", function () { t.value = b.getAttribute("data-hal"); upd(); }); }); upd();
  }

  /* ---------- 오늘의 목소리: 사전 검사 ---------- */
  function initPre() {
    var btn = $("#preRun"); if (!btn) return;
    btn.addEventListener("click", function () {
      var files = []; ["haru", "sia", "moa"].forEach(function (p) { ["haru", "sia", "moa"].forEach(function (w) { files.push([p, w]); }); });
      $("#preOut").innerHTML = "불러오는 중…";
      Promise.all(files.map(function (f) { return fetch("../../audio/ep02/" + f[0] + "_says_" + f[1] + ".wav").then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return K.parseWav(ab); }); })).then(function (wavs) {
        var rows = wavs.map(function (wv, i) { var x = wv.data, sr = wv.sr, n = Math.round(sr * 0.02), es = [], peak = 0, clip = 0;
          for (var s = 0; s + n <= x.length; s += n) { var e = 0; for (var j = 0; j < n; j++) e += x[s + j] * x[s + j]; es.push(10 * Math.log10(e / n + 1e-12)); }
          for (var q = 0; q < x.length; q++) { peak = Math.max(peak, Math.abs(x[q])); if (Math.abs(x[q]) >= 0.999) clip++; }
          var mx = Math.max.apply(null, es), on = es.map(function (v) { return v > mx - 40; }), first = on.indexOf(true), last = on.lastIndexOf(true), dur = x.length / sr;
          var lead = first * 0.02, tail = dur - (last + 1) * 0.02, ok = lead <= 0.5 && tail <= 0.5 && clip === 0;
          return "<tr><td>" + K.VOICES[files[i][0]].name + " · \"" + K.WORD_KO[files[i][1]] + "\"</td><td>" + fmt(dur, 2) + "초</td><td>" + fmt(lead, 2) + " / " + fmt(tail, 2) + "초</td><td>" + fmt(20 * Math.log10(peak + 1e-12), 1) + " dBFS</td><td>" + clip + "</td><td>" + (ok ? "✓ 통과" : "✗ 확인") + "</td></tr>"; });
        $("#preOut").innerHTML = '<div class="scroll"><table class="t"><tr><th>소리</th><th>길이</th><th>앞 / 뒤 무음</th><th>최대 크기</th><th>잘린 표본</th><th>사전 검사</th></tr>' + rows.join("") + "</table></div>무음 판정: 20ms 창 에너지가 가장 큰 창보다 40dB 넘게 작으면 무음. 9개 모두 통과하면 8회차에서 Whisper 채점으로 넘어갑니다.";
      }).catch(function () { $("#preOut").innerHTML = "소리를 불러오지 못했습니다(파일을 직접 열었다면 웹 서버로 열어 주세요)."; });
    });
  }

  function boot() { initScale(); initMel(); initTok(); initAtt(); initBpe(); initBeam(); initWer(); initHal(); initPre(); K.initQuiz(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
