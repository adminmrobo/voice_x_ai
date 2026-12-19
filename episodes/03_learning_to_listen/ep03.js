/* 3회차 · 데이터로 듣기 — 실험 패널 스크립트 (voice-kit.js · voice-ml.js · voice-sounds.js 사용) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, fmt = K.fmt;
  var SR = 16000, WORDS = ["haru", "sia", "moa"], WHO = ["haru", "sia", "moa"];
  var PH = ["h", "a", "r", "u", "s", "i", "m", "o"], PHKO = { _: "빈칸", h: "ㅎ", a: "아", r: "ㄹ", u: "우", s: "ㅅ", i: "이", m: "ㅁ", o: "오" };
  var PHCOL = { h: "#868e96", a: "#e8590c", r: "#2f9e44", u: "#1971c2", s: "#adb5bd", i: "#d6336c", m: "#5f3dc4", o: "#0f8f84" };
  var CONS = ["h", "s", "m", "r"], VOW = ["a", "i", "u", "o"], DUR = { h: 0.08, s: 0.14, m: 0.09, r: 0.06, a: 0.18, i: 0.14, u: 0.18, o: 0.14 };
  function btnGroup(sel, cb) { $$(sel).forEach(function (b) { b.addEventListener("click", function () { $$(sel).forEach(function (x) { x.classList.toggle("on", x === b); }); cb(b); }); }); }
  function later(fn) { setTimeout(fn, 0); }

  /* MFCC 조각 + 남긴 조각 번호(파형과 맞추려고) — voice-kit 의 mfccSeq 와 같은 계산 */
  function mfccIdx(x) {
    var n = Math.round(SR * 0.025), hop = Math.round(SR * 0.01), nfft = K.pow2(n), bank = K.melBank(40, nfft, SR), win = K.window("hann", n), rows = [], es = [];
    for (var s = 0; s + n <= x.length; s += hop) { var m = K.magSpec(x, s, n, win, nfft), e = 0; for (var j = 0; j < m.length; j++) e += m[j] * m[j]; es.push(10 * Math.log10(e + 1e-10));
      rows.push(K.dct(K.applyMel(m, bank).map(function (p) { return 10 * Math.log10(p + 1e-10); }), 13).slice(1)); }
    var mx = Math.max.apply(null, es), keep = [], idx = [];
    rows.forEach(function (r, i) { if (es[i] > mx - 35) { keep.push(r); idx.push(i); } });
    var mean = new Array(12).fill(0); keep.forEach(function (r) { r.forEach(function (v, k) { mean[k] += v / keep.length; }); });
    return { rows: keep.map(function (r) { return r.map(function (v, k) { return (v - mean[k]) / 10; }); }), idx: idx, hop: hop };
  }
  function feat(y) { var m = mfccIdx(y); return { X: K.stack(m.rows, 3), idx: m.idx, hop: m.hop }; }
  function addNoise(x, snr, rnd) { var ps = 0, c = 0, i; for (i = 0; i < x.length; i++) if (Math.abs(x[i]) > 0.01) { ps += x[i] * x[i]; c++; } ps /= Math.max(1, c);
    var sd = Math.sqrt(ps / Math.pow(10, snr / 10)), y = new Float32Array(x.length); for (i = 0; i < x.length; i++) y[i] = x[i] + K.gauss(rnd) * sd; return y; }
  function randSeq(r, noVV) { var seq = [], n = 2 + Math.floor(r() * 2);
    for (var k = 0; k < n; k++) { var last = seq[seq.length - 1];
      if ((r() < 0.5 || (noVV && last && VOW.indexOf(last) >= 0)) && !(last && CONS.indexOf(last) >= 0)) seq.push(CONS[Math.floor(r() * 4)]);
      var v = VOW[Math.floor(r() * 4)]; if (seq.length && seq[seq.length - 1] === v) v = VOW[(VOW.indexOf(v) + 1) % 4]; seq.push(v); }
    if (seq[0] === "r") seq[0] = "m"; return seq; }
  function decode(net, X) { return K.ctcGreedy(net.forward(X).LP).map(function (i) { return PH[i - 1]; }).join(""); }

  /* ---------- 단계 1·2: 모음 지도 ---------- */
  var FMT = { a: [800, 1200], i: [300, 2300], u: [320, 800], o: [450, 800] }, SCALE = [1.08, 1.0, 0.95];
  function vowelPts(vs, nPer, seed, jit) { var r = K.mulberry(seed), pts = []; jit = jit || 0.07;
    vs.forEach(function (v, ci) { for (var k = 0; k < nPer; k++) { var s = SCALE[k % 3], f1 = FMT[v][0] * s * (1 + jit * K.gauss(r)), f2 = FMT[v][1] * s * (1 + jit * K.gauss(r));
      pts.push({ x: [(f1 - 550) / 250, (f2 - 1400) / 600], c: ci, f1: f1, f2: f2 }); } }); return pts; }
  function mapAxes(k) { var x0 = 60, y0 = 14, W = k.w - 80, H = k.h - 50;
    return { x0: x0, y0: y0, W: W, H: H, X: function (f1) { return x0 + W * (f1 - 200) / 800; }, Y: function (f2) { return y0 + H - H * (f2 - 500) / 2300; },
      inv: function (px, py) { return [200 + 800 * (px - x0) / W, 500 + 2300 * (y0 + H - py) / H]; } }; }
  function mapFrame(k, A) { K.txt(k, "첫째 포먼트 F1 (Hz) →", A.x0 + A.W, k.h - 8, C.muted, 12, "right"); K.txt(k, "F2 ↑", 6, A.y0 + 12, C.muted, 12);
    for (var f = 200; f <= 1000; f += 200) K.txt(k, f, A.X(f), A.y0 + A.H + 16, C.muted, 11, "center");
    for (var g = 500; g <= 2800; g += 500) K.txt(k, g, A.x0 - 6, A.Y(g) + 4, C.muted, 11, "right"); }

  function initLog() {
    var k = K.cv("logCv"); if (!k) return;
    var pts = vowelPts(["a", "i"], 30, 4), w, b, steps, A = mapAxes(k);
    pts.forEach(function (p) { p.y = p.c === 0 ? 1 : 0; });
    function reset() { w = [-1.2, 0.6]; b = 0.8; steps = 0; draw(); }
    function step() { var g0 = 0, g1 = 0, gb = 0; pts.forEach(function (p) { var q = 1 / (1 + Math.exp(-(w[0] * p.x[0] + w[1] * p.x[1] + b))), e = q - p.y; g0 += e * p.x[0]; g1 += e * p.x[1]; gb += e; });
      var lr = 1.5 / pts.length; w[0] -= lr * g0; w[1] -= lr * g1; b -= lr * gb; steps++; }
    function draw() {
      K.clear(k); var img = k.g.createImageData(k.w, k.h);
      for (var py = A.y0; py < A.y0 + A.H; py += 3) for (var px = A.x0; px < A.x0 + A.W; px += 3) { var f = A.inv(px, py), x1 = (f[0] - 550) / 250, x2 = (f[1] - 1400) / 600, q = 1 / (1 + Math.exp(-(w[0] * x1 + w[1] * x2 + b)));
        var tA = [252, 214, 190], tI = [247, 205, 220], m = Math.abs(q - 0.5) * 2, base = q > 0.5 ? tA : tI;
        var rr = Math.round(255 - (255 - base[0]) * m), gg = Math.round(255 - (255 - base[1]) * m), bb = Math.round(255 - (255 - base[2]) * m);
        for (var dy = 0; dy < 3; dy++) for (var dx = 0; dx < 3; dx++) { var o = ((py + dy) * k.w + px + dx) * 4; img.data[o] = rr; img.data[o + 1] = gg; img.data[o + 2] = bb; img.data[o + 3] = 255; } }
      k.g.putImageData(img, 0, 0); mapFrame(k, A);
      var wrong = 0, loss = 0;
      pts.forEach(function (p) { var q = 1 / (1 + Math.exp(-(w[0] * p.x[0] + w[1] * p.x[1] + b))); loss -= p.y ? Math.log(q + 1e-9) : Math.log(1 - q + 1e-9); if ((q > 0.5) !== (p.y === 1)) wrong++;
        K.dot(k, A.X(p.f1), A.Y(p.f2), 5, p.y ? C.amber : C.sia); });
      /* 경계선 z = 0 */
      var xs = [], ys = []; for (var f1 = 200; f1 <= 1000; f1 += 10) { var x1 = (f1 - 550) / 250, x2 = Math.abs(w[1]) < 1e-6 ? 0 : -(w[0] * x1 + b) / w[1], f2 = 1400 + 600 * x2; if (f2 > 500 && f2 < 2800) { xs.push(A.X(f1)); ys.push(A.Y(f2)); } }
      if (xs.length > 1) K.line(k, xs, ys, C.navy, 2.5);
      K.txt(k, "● 아", A.x0 + A.W - 90, A.y0 + 16, C.amber, 14); K.txt(k, "● 이", A.x0 + A.W - 40, A.y0 + 16, C.sia, 14);
      $("#logOut").innerHTML = "배운 걸음 <b>" + steps + "</b> · 틀린 점 <b>" + wrong + "</b> / " + pts.length + " · 평균 손실 " + fmt(loss / pts.length, 3) + " · 선: z = " + fmt(w[0], 2) + "·x₁ + " + fmt(w[1], 2) + "·x₂ + " + fmt(b, 2) + " = 0";
    }
    $("#logStep").addEventListener("click", function () { step(); draw(); });
    $("#logAuto").addEventListener("click", function () { var n = 0; (function tick() { for (var i = 0; i < 5; i++) step(); draw(); n += 5; if (n < 200) { if (K.REDUCED) { while (n < 200) { step(); n++; } draw(); } else requestAnimationFrame(tick); } })(); });
    $("#logReset").addEventListener("click", reset);
    reset();
  }

  function initMlp() {
    var k = K.cv("mlpCv"); if (!k) return;
    var V4 = ["a", "i", "u", "o"], COL = [C.amber, C.sia, C.c1, C.teal], RGB = [[232, 89, 12], [214, 51, 108], [25, 113, 194], [15, 143, 132]];
    var tr = vowelPts(V4, 12, 7, 0.16), te = vowelPts(V4, 40, 8, 0.16), hid = 8, net = null, A = mapAxes(k);
    function makeNet() { if (hid === 0) { var lin = K.MLP(2, 1, 4, 5); /* 은닉 0칸: 입력을 바로 출력으로 */
        var P = { W: new Float64Array(8), b: new Float64Array(4) }, M = { W: new Float64Array(8), b: new Float64Array(4) }, Vv = { W: new Float64Array(8), b: new Float64Array(4) }, st = 0;
        lin.forward = function (X) { var Z = X.map(function (x) { var z = new Float64Array(4); for (var c = 0; c < 4; c++) z[c] = P.b[c] + x[0] * P.W[c] + x[1] * P.W[4 + c]; return z; }); return { Z: Z, LP: Z.map(K.logSoftmax) }; };
        lin.backward = function (X, fw, gz, lr) { var G = { W: new Float64Array(8), b: new Float64Array(4) }; X.forEach(function (x, t) { for (var c = 0; c < 4; c++) { G.b[c] += gz[t][c]; G.W[c] += x[0] * gz[t][c]; G.W[4 + c] += x[1] * gz[t][c]; } });
          st++; ["W", "b"].forEach(function (n) { for (var i = 0; i < P[n].length; i++) { M[n][i] = 0.9 * M[n][i] + 0.1 * G[n][i]; Vv[n][i] = 0.999 * Vv[n][i] + 0.001 * G[n][i] * G[n][i]; P[n][i] -= lr * (M[n][i] / (1 - Math.pow(0.9, st))) / (Math.sqrt(Vv[n][i] / (1 - Math.pow(0.999, st))) + 1e-8); } }); };
        return lin; }
      return K.MLP(2, hid, 4, 5); }
    function acc(pts) { var X = pts.map(function (p) { return Float64Array.from(p.x); }), LP = net.forward(X).LP, ok = 0; LP.forEach(function (lp, i) { var b = 0; for (var c = 1; c < 4; c++) if (lp[c] > lp[b]) b = c; if (b === pts[i].c) ok++; }); return ok / pts.length; }
    function train() { net = makeNet(); var X = tr.map(function (p) { return Float64Array.from(p.x); });
      for (var it = 0; it < 1500; it++) { var fw = net.forward(X), gz = fw.LP.map(function (lp, i) { var g = new Float64Array(4); for (var c = 0; c < 4; c++) g[c] = (Math.exp(lp[c]) - (c === tr[i].c ? 1 : 0)) / X.length; return g; }); net.backward(X, fw, gz, 0.03); } }
    function draw() {
      K.clear(k);
      if (net) { var img = k.g.createImageData(k.w, k.h), grid = [];
        for (var py = A.y0; py < A.y0 + A.H; py += 4) for (var px = A.x0; px < A.x0 + A.W; px += 4) { var f = A.inv(px, py); grid.push([px, py, Float64Array.from([(f[0] - 550) / 250, (f[1] - 1400) / 600])]); }
        var LP = net.forward(grid.map(function (g) { return g[2]; })).LP;
        grid.forEach(function (g, i) { var lp = LP[i], b = 0; for (var c = 1; c < 4; c++) if (lp[c] > lp[b]) b = c; var conf = Math.exp(lp[b]), rgb = RGB[b];
          for (var dy = 0; dy < 4; dy++) for (var dx = 0; dx < 4; dx++) { var o = ((g[1] + dy) * k.w + g[0] + dx) * 4; for (var ch = 0; ch < 3; ch++) img.data[o + ch] = Math.round(255 - (255 - rgb[ch]) * 0.28 * conf); img.data[o + 3] = 255; } });
        k.g.putImageData(img, 0, 0); }
      mapFrame(k, A);
      tr.forEach(function (p) { K.dot(k, A.X(p.f1), A.Y(p.f2), 4.5, COL[p.c]); });
      te.forEach(function (p) { k.g.strokeStyle = COL[p.c]; k.g.lineWidth = 2; k.g.beginPath(); k.g.arc(A.X(p.f1), A.Y(p.f2), 5, 0, K.TAU); k.g.stroke(); });
      V4.forEach(function (v, i) { K.txt(k, "● " + { a: "아", i: "이", u: "우", o: "오" }[v], A.x0 + A.W - 200 + i * 50, A.y0 + 16, COL[i], 14); });
      $("#mlpOut").innerHTML = net ? "은닉 칸 <b>" + hid + "</b> · 배운 점(●) 정답률 <b>" + fmt(acc(tr) * 100, 0) + "%</b> · 새 점(○) 정답률 <b>" + fmt(acc(te) * 100, 0) + "%</b>" : "은닉 칸 수를 고르고 '배우기'를 누르세요.";
    }
    btnGroup("[data-hid]", function (b) { hid = +b.getAttribute("data-hid"); net = null; draw(); });
    $("#mlpTrain").addEventListener("click", function () { train(); draw(); });
    draw();
  }

  /* ---------- 단계 3·6: 음소 확률표 ---------- */
  var DEMO = null;
  function demo() { if (!DEMO) { var y = K.word("haru", SR, "sia", 1, 9); DEMO = { y: y, f: feat(y) }; } return DEMO; }
  function drawPost(id, net, title) {
    var k = K.cv(id); if (!k) return; var d = demo(), LP = net.forward(d.f.X).LP, T = LP.length;
    K.clear(k); var x0 = 50, W = k.w - 70, top = 10, wh = 80, y0 = top + wh + 20, H = k.h - y0 - 24;
    var s0 = d.f.idx[0] * d.f.hop, s1 = (d.f.idx[T - 1] + 1) * d.f.hop + Math.round(SR * 0.015);
    K.wave(k, d.y, x0, top, W, wh, C.navy, s0, s1);
    var rows = ["_"].concat(PH), cols = [];
    for (var t = 0; t < T; t++) cols.push(rows.map(function (r, i) { return Math.exp(LP[t][i]); }));
    K.heat(k, cols, x0, y0, W, H, 0, 1);
    rows.forEach(function (r, i) { K.txt(k, PHKO[r], x0 - 6, y0 + H - H * (i + 0.5) / rows.length + 4, i === 0 ? C.muted : C.ink, 12, "right"); });
    K.txt(k, "조각 → (" + T + "개)", x0 + W, k.h - 6, C.muted, 12, "right");
    return decode(net, d.f.X);
  }
  function initPost() {
    var net = K.MLP(84, 48, 9, 3), out = drawPost("postCv", net);
    $("#postOut").innerHTML = "배우기 전 탐욕 해독 결과: <b class=\"mono\">" + (out || "(빈 줄)") + "</b> · 정답은 <b class=\"mono\">haru</b>(ㅎ·아·ㄹ·우). 확률이 고르게 퍼져 있어 아무 뜻이 없습니다.";
  }

  /* ---------- 단계 4: 빈칸 규칙 ---------- */
  function initCollapse() {
    var inp = $("#ctcIn"); if (!inp) return;
    function upd() { $("#ctcCol").textContent = K.ctcCollapse(inp.value.replace(/\s/g, "")) || "(빈 줄)"; }
    inp.addEventListener("input", upd); upd();
    function show(lab, T) {
      var al = ["_"].concat(lab.split("").filter(function (c, i, a) { return a.indexOf(c) === i; })), all = [], n = Math.pow(al.length, T);
      for (var m = 0; m < n; m++) { var s = "", v = m; for (var t = 0; t < T; t++) { s = al[v % al.length] + s; v = Math.floor(v / al.length); } all.push(s); }
      var ok = all.filter(function (s) { return K.ctcCollapse(s) === lab; });
      var html = ok.map(function (s) { return '<span class="ok">' + s + "</span>"; }).join("");
      if (all.length <= 40) html += all.filter(function (s) { return ok.indexOf(s) < 0; }).map(function (s) { return '<span class="no">' + s + "</span>"; }).join("");
      $("#ctcPaths").innerHTML = html;
      $("#ctcOut").innerHTML = "글자 " + al.length + "가지(빈칸 포함) × 조각 " + T + "개 → 전체 길 " + al.length + "<sup>" + T + "</sup> = " + n + "개 중 \"" + lab + "\"로 접히는 길 <b>" + ok.length + "개</b>" + (all.length > 40 ? " (맞는 길만 보여 줍니다)" : " (초록: 맞는 길, 회색: 다른 줄로 접힘)") + ".";
    }
    btnGroup("[data-lab]", function (b) { var p = b.getAttribute("data-lab").split(","); show(p[0], +p[1]); });
    show("a", 3);
  }

  /* ---------- 단계 5: 조각 3개 CTC ---------- */
  function initCtc3() {
    var k = K.cv("ctc3Cv"); if (!k) return;
    var paths = ["aaa", "aa_", "a__", "_aa", "_a_", "__a"];
    function upd() {
      var p = [1, 2, 3].map(function (i) { var v = +$("#pA" + i).value; $("#pA" + i + "o").textContent = fmt(v, 2); return v; });
      var probs = paths.map(function (s) { var q = 1; for (var t = 0; t < 3; t++) q *= s[t] === "a" ? p[t] : 1 - p[t]; return q; }), sum = probs.reduce(function (a, b) { return a + b; }, 0);
      K.clear(k); var x0 = 80, W = k.w - 120, bw = W / paths.length, H = k.h - 60;
      K.hline(k, x0, 20 + H, x0 + W, 20 + H);
      probs.forEach(function (q, i) { var h = H * q; k.g.fillStyle = C.teal; k.g.fillRect(x0 + i * bw + 14, 20 + H - h, bw - 28, h); K.txt(k, paths[i], x0 + i * bw + bw / 2, k.h - 18, C.ink, 15, "center"); K.txt(k, fmt(q, 3), x0 + i * bw + bw / 2, 14 + H - h, C.muted, 12, "center"); });
      K.txt(k, "길 확률", 6, 28, C.muted, 12);
      /* Forward 표(확장 줄 _ a _) */
      var L = ["_", "a", "_"], al = [[1 - p[0], p[0], 0]];
      for (var t = 1; t < 3; t++) { var prev = al[t - 1], cur = [prev[0] * (1 - p[t]), (prev[0] + prev[1]) * p[t], (prev[1] + prev[2]) * (1 - p[t])]; al.push(cur); }
      var P = al[2][1] + al[2][2];
      $("#ctc3Out").innerHTML = "맞는 길 6개의 합 P(\"a\") = <b>" + fmt(sum, 4) + "</b> · 손실 −ln P = <b>" + (sum > 0 ? fmt(-Math.log(sum), 3) : "∞") + "</b><br>Forward 표로 계산(확장 줄 _ a _, 마지막 조각의 a와 _ 칸을 더함): " +
        al.map(function (r, t) { return "t" + (t + 1) + " [" + r.map(function (v) { return fmt(v, 3); }).join(", ") + "]"; }).join(" → ") + " → " + fmt(P, 4) + (Math.abs(P - sum) < 1e-9 ? " ✓ 같음" : "");
    }
    [1, 2, 3].forEach(function (i) { $("#pA" + i).addEventListener("input", upd); }); upd();
  }

  /* ---------- 단계 6: CTC 학습 ---------- */
  var NET = null, TESTS = null, BUSY = false;
  function tests() { if (!TESTS) { TESTS = []; WORDS.forEach(function (w) { WHO.forEach(function (who) { [0.8, 1, 1.25].forEach(function (sp) { var y = K.word(w, SR, who, sp, 9); TESTS.push({ w: w, who: who, sp: sp, y: y, X: feat(y).X }); }); }); }); } return TESTS; }
  function score(net, set) { var ok = 0, wrong = []; set.forEach(function (t) { var d = decode(net, t.X); if (d === t.w) ok++; else wrong.push(d || "(빈 줄)"); }); return { ok: ok, wrong: wrong }; }
  function makeData(n, noVV, seed, prog, done) {
    var r = K.mulberry(seed), data = [], k = 0;
    (function chunk() { for (var c = 0; c < 20 && k < n; c++, k++) { var seq = randSeq(r, noVV), who = WHO[k % 3], sp = 0.8 + r() * 0.45;
        var y = K.say(seq.map(function (p) { return [p, DUR[p] * (0.8 + r() * 0.4)]; }), SR, who, sp, 1 + Math.floor(r() * 1e6));
        data.push({ X: feat(y).X, lab: seq.map(function (p) { return PH.indexOf(p) + 1; }), seq: seq.join("") }); }
      prog(k, n); if (k < n) setTimeout(chunk, 0); else done(data); })();
  }
  function trainCtc(data, epochs, seed, onEpoch, done) {
    var net = K.MLP(84, 48, 9, seed), r = K.mulberry(seed + 100), ep = 0;
    (function epoch() { var tot = 0, ord = data.map(function (_, i) { return i; }); for (var i = ord.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), tmp = ord[i]; ord[i] = ord[j]; ord[j] = tmp; }
      ord.forEach(function (i) { var d = data[i], fw = net.forward(d.X), c = K.ctc(fw.LP, d.lab); tot += c.loss; net.backward(d.X, fw, c.grad, 0.003); });
      ep++; onEpoch(ep, tot / data.length, net); if (ep < epochs) setTimeout(epoch, 0); else done(net); })();
  }
  function initTrain() {
    var k = K.cv("trainCv"); if (!k) return; var hist = [];
    function draw() { K.clear(k); var x0 = 50, W = k.w - 100, H = k.h - 50, y0 = 14, E = 25, lmax = 30;
      K.hline(k, x0, y0 + H, x0 + W, y0 + H);
      for (var v = 0; v <= lmax; v += 10) K.txt(k, v, x0 - 6, y0 + H - H * v / lmax + 4, C.muted, 11, "right");
      [0, 9, 18, 27].forEach(function (v) { K.txt(k, v, x0 + W + 6, y0 + H - H * v / 27 + 4, C.muted, 11); });
      hist.forEach(function (h, i) { var bx = x0 + W * (i + 0.2) / E, bh = H * h.ok / 27; k.g.fillStyle = "rgba(232,89,12,.35)"; k.g.fillRect(bx, y0 + H - bh, W / E * 0.6, bh); });
      if (hist.length) K.line(k, hist.map(function (h, i) { return x0 + W * (i + 0.5) / E; }), hist.map(function (h) { return y0 + H - H * Math.min(lmax, h.loss) / lmax; }), C.navy, 2.5);
      K.txt(k, "바퀴 →", x0 + W, k.h - 8, C.muted, 12, "right"); }
    draw(); drawPost("postAfterCv", K.MLP(84, 48, 9, 3));
    $("#trainGo").addEventListener("click", function () {
      if (BUSY) return; BUSY = true; hist = []; draw(); var t0 = performance.now();
      makeData(240, false, 7, function (a, n) { $("#trainOut").innerHTML = "학습용 소리 만드는 중… " + a + " / " + n; }, function (data) {
        var ts = tests();
        trainCtc(data, 25, 3, function (ep, loss, net) { var s = score(net, ts); hist.push({ loss: loss, ok: s.ok }); draw(); $("#trainOut").innerHTML = ep + "바퀴 · 손실 " + fmt(loss, 2) + " · 세 이름 시험 " + s.ok + " / 27"; },
          function (net) { NET = net; BUSY = false; var s = score(net, ts), ex = data.slice(0, 3).map(function (d) { return d.seq; }).join(", ");
            var pe = 0, pn = 0; ts.forEach(function (t) { var e = K.editOps(t.w.split(""), decode(net, t.X).split("")); pe += e.dist; pn += t.w.length; });
            $("#trainOut").innerHTML = "학습 끝(" + fmt((performance.now() - t0) / 1000, 1) + "초). 학습 예시 보기: " + ex + " …<br>세 이름 시험: <b>" + s.ok + " / 27</b> 맞힘 · 음소 오류율 <b>" + fmt(pe / pn * 100, 1) + "%</b>" + (s.wrong.length ? " · 틀린 답 예: " + s.wrong.slice(0, 4).join(", ") : "");
            var d = drawPost("postAfterCv", net); $("#trainOut").innerHTML += "<br>아래 표의 해독 결과: <b class=\"mono\">" + (d || "(빈 줄)") + "</b>";
            document.dispatchEvent(new Event("ctc-trained")); });
      });
    });
    $("#trainPlay").addEventListener("click", function () { var ts = tests(), t = ts[Math.floor(Math.random() * ts.length)]; K.play(t.y, SR);
      $("#trainOut").innerHTML = K.VOICES[t.who].name + "가 \"" + K.WORD_KO[t.w] + "\" (빠르기 ×" + t.sp + ")" + (NET ? " → 받아 적기: <b class=\"mono\">" + (decode(NET, t.X) || "(빈 줄)") + "</b>" : " · 아직 배우기 전입니다."); });
  }

  /* ---------- 단계 7: 학습에 없던 조건 ---------- */
  function initGap() {
    var k = K.cv("gapCv"); if (!k) return; var R = { clean: null, noisy: null, novv: null };
    function draw() { K.clear(k); var groups = [["깨끗한 소리", 27, R.clean], ["10dB 잡음", 18, R.noisy], ["모음→모음 뺀 학습\n(깨끗한 소리)", null, R.novv]], x0 = 60, W = k.w - 80, H = k.h - 60, y0 = 14, gw = W / 3;
      K.hline(k, x0, y0 + H, x0 + W, y0 + H); [0, 9, 18, 27].forEach(function (v) { K.txt(k, v, x0 - 6, y0 + H - H * v / 27 + 4, C.muted, 11, "right"); });
      groups.forEach(function (g, i) { var bx = x0 + i * gw + gw * 0.2, bw = gw * 0.26;
        if (g[1] != null) { k.g.fillStyle = "#ced4da"; k.g.fillRect(bx, y0 + H - H * g[1] / 27, bw, H * g[1] / 27); K.txt(k, g[1], bx + bw / 2, y0 + H - H * g[1] / 27 - 4, C.muted, 12, "center"); }
        if (g[2] != null) { k.g.fillStyle = C.amber; k.g.fillRect(bx + bw + 6, y0 + H - H * g[2] / 27, bw, H * g[2] / 27); K.txt(k, g[2], bx + bw * 1.5 + 6, y0 + H - H * g[2] / 27 - 4, C.amber, 12, "center"); }
        g[0].split("\n").forEach(function (s, j) { K.txt(k, s, x0 + i * gw + gw / 2, y0 + H + 18 + j * 15, C.ink, 13, "center"); }); }); }
    draw();
    document.addEventListener("ctc-trained", function () { R.clean = score(NET, tests()).ok; R.noisy = null; draw(); $("#gapOut").innerHTML = "학습된 신경망 준비됨. 깨끗한 소리 " + R.clean + " / 27."; });
    $("#noiseGo").addEventListener("click", function () { if (!NET) return; var r = K.mulberry(5), ok = 0, wr = [];
      tests().forEach(function (t) { var d = decode(NET, feat(addNoise(t.y, 10, r)).X); if (d === t.w) ok++; else if (wr.length < 4) wr.push(d || "(빈 줄)"); });
      R.noisy = ok; draw(); $("#gapOut").innerHTML = "10dB 잡음: 신경망 <b>" + ok + " / 27</b> (2회차 DTW 18 / 27). 틀린 답 예: " + wr.join(", "); });
    $("#gapGo").addEventListener("click", function () { if (BUSY) return; BUSY = true;
      makeData(240, true, 7, function (a, n) { $("#gapOut").innerHTML = "모음→모음 없는 학습용 소리 만드는 중… " + a + " / " + n; }, function (data) {
        trainCtc(data, 25, 3, function (ep) { $("#gapOut").innerHTML = "모음→모음 없이 다시 배우는 중… " + ep + " / 25바퀴"; }, function (net) { BUSY = false; var s = score(net, tests()), bySia = 0, sw = [];
          tests().forEach(function (t) { if (t.w !== "haru") { var d = decode(net, t.X); if (d !== t.w) { bySia++; if (sw.length < 4) sw.push(d || "(빈 줄)"); } } });
          R.novv = s.ok; draw(); $("#gapOut").innerHTML = "모음→모음 없이 배운 신경망: <b>" + s.ok + " / 27</b>. \"시아\"·\"모아\" 18개 중 틀린 것 " + bySia + "개" + (sw.length ? " (예: " + sw.join(", ") + ")" : "") + "."; }); }); });
  }

  /* ---------- 단계 8: 소리 사건 분류 ---------- */
  function initSed() {
    var k = K.cv("sedCv"); if (!k) return;
    var N = K.sfx.names, pool = "max", net = null, mix = ["clap", "bell"], sig = function (z) { return 1 / (1 + Math.exp(-z)); };
    function clip(r, names) { if (!names) { names = []; var c = 1 + Math.floor(r() * 2); while (names.length < c) { var nm = N[Math.floor(r() * 5)]; if (names.indexOf(nm) < 0) names.push(nm); } }
      var parts = names.map(function (nm) { return { name: nm, start: r() * 0.5, len: nm === "rain" ? 0.4 + r() * 0.5 : 0.3 + r() * 0.4 }; }), y = K.sfxMix(parts, SR, 1.2, r);
      return { y: y, X: K.stack(K.logMelSeq(y, SR, 40), 1), lab: N.map(function (n) { return names.indexOf(n) >= 0 ? 1 : 0; }), parts: parts }; }
    function clipScore(fw) { var T = fw.Z.length, P = fw.Z.map(function (z) { return Array.prototype.map.call(z, sig); }), s = [], arg = [];
      for (var c = 0; c < 5; c++) { if (pool === "mean") { var m = 0; for (var t = 0; t < T; t++) m += P[t][c] / T; s.push(m); arg.push(-1); } else { var mx = -1, at = 0; for (t = 0; t < T; t++) if (P[t][c] > mx) { mx = P[t][c]; at = t; } s.push(mx); arg.push(at); } }
      return { s: s, P: P, arg: arg }; }
    var TEST = null; function testClip() { if (!TEST || TEST.key !== mix.join()) { TEST = clip(K.mulberry(3), mix.slice()); TEST.key = mix.join(); } return TEST; }
    function draw() { var ex = testClip(); K.clear(k); var x0 = 70, W = k.w - 116, wh = 90, top = 10, y0 = top + wh + 40, rh = (k.h - y0 - 24) / 5;
      K.wave(k, ex.y, x0, top, W, wh, C.navy);
      ex.parts.forEach(function (p, i) { var c = K.sfx.col[p.name]; k.g.fillStyle = c; k.g.fillRect(x0 + W * p.start / 1.2, top + wh + 6 + i * 13, W * (p.end - p.start) / 1.2, 7); K.txt(k, K.sfx.ko[p.name], x0 - 6, top + wh + 14 + i * 13, c, 11, "right"); });
      var sc = net ? clipScore(net.forward(ex.X)) : null, T = ex.X.length;
      N.forEach(function (n, c) { var y = y0 + c * rh; K.txt(k, K.sfx.ko[n], x0 - 6, y + rh / 2 + 4, K.sfx.col[n], 13, "right");
        if (sc) { for (var t = 0; t < T; t++) { var v = sc.P[t][c], rgb = K.colormap(v); k.g.fillStyle = "rgb(" + rgb.map(Math.round).join(",") + ")"; k.g.fillRect(x0 + W * t / T, y + 2, W / T + 1, rh - 4); }
          K.txt(k, fmt(sc.s[c], 2), x0 + W + 4, y + rh / 2 + 4, sc.s[c] > 0.5 ? C.amber : C.muted, 12); }
        else { k.g.fillStyle = C.soft; k.g.fillRect(x0, y + 2, W, rh - 4); } });
      K.txt(k, "시간 → (1.2초)", x0 + W, k.h - 6, C.muted, 12, "right");
      return sc; }
    function report(sc, extra) { var ex = testClip(); if (!sc) return;
      var said = N.filter(function (n, c) { return sc.s[c] > 0.5; }).map(function (n) { return K.sfx.ko[n]; }), truth = ex.parts.map(function (p) { return K.sfx.ko[p.name]; });
      $("#sedOut").innerHTML = (extra || "") + "이 클립의 정답: <b>" + truth.join(" + ") + "</b> · 분류기 답(클립 점수 0.5 넘음): <b>" + (said.join(" + ") || "없음") + "</b>"; }
    btnGroup("[data-pool]", function (b) { pool = b.getAttribute("data-pool"); net = null; draw(); $("#sedOut").innerHTML = (pool === "max" ? "최댓값" : "평균") + "으로 모으기를 골랐습니다. 학습을 눌러 주세요."; });
    btnGroup("[data-mix]", function (b) { mix = b.getAttribute("data-mix").split(","); var sc = draw(); if (sc) report(sc, LAST); });
    var LAST = "";
    $("#sedTrain").addEventListener("click", function () {
      if (BUSY) return; BUSY = true; var r = K.mulberry(11), data = [], i = 0, t0 = performance.now();
      (function mk() { for (var c = 0; c < 25 && i < 200; c++, i++) data.push(clip(r)); $("#sedOut").innerHTML = "학습용 클립 만드는 중… " + i + " / 200";
        if (i < 200) return setTimeout(mk, 0);
        var r2 = K.mulberry(99), test = []; for (var q = 0; q < 100; q++) test.push(clip(r2));
        var nn = K.MLP(120, 32, 5, 2), ep = 0;
        (function epoch() { var tot = 0;
          data.forEach(function (ex) { var fw = nn.forward(ex.X), cs = (function () { var keep = net; net = nn; var o = clipScore(fw); net = keep; return o; })(), T = ex.X.length, gz = fw.Z.map(function () { return new Float64Array(5); });
            for (var c = 0; c < 5; c++) { var p = Math.min(1 - 1e-6, Math.max(1e-6, cs.s[c])), y = ex.lab[c]; tot -= y * Math.log(p) + (1 - y) * Math.log(1 - p); var dp = (p - y) / (p * (1 - p));
              if (pool === "mean") for (var t = 0; t < T; t++) { var qq = cs.P[t][c]; gz[t][c] = dp * qq * (1 - qq) / T; } else { var at = cs.arg[c], q2 = cs.P[at][c]; gz[at][c] = dp * q2 * (1 - q2); } }
            nn.backward(ex.X, fw, gz, 0.003); });
          ep++; $("#sedOut").innerHTML = (pool === "max" ? "최댓값" : "평균") + "으로 모아 배우는 중… " + ep + " / 30바퀴 · 손실 " + fmt(tot / data.length, 3);
          if (ep < 30) return setTimeout(epoch, 0);
          net = nn; BUSY = false; var exact = 0, tp = 0, fp = 0, fn = 0;
          test.forEach(function (ex) { var cs = clipScore(net.forward(ex.X)), all = true; for (var c = 0; c < 5; c++) { var pr = cs.s[c] > 0.5 ? 1 : 0; if (pr !== ex.lab[c]) all = false; if (pr && ex.lab[c]) tp++; if (pr && !ex.lab[c]) fp++; if (!pr && ex.lab[c]) fn++; } if (all) exact++; });
          LAST = (pool === "max" ? "최댓값" : "평균") + " 모으기 학습 끝(" + fmt((performance.now() - t0) / 1000, 1) + "초). 새 클립 100개 중 이름을 모두 맞힌 클립 <b>" + exact + "개</b> · 맞게 찾은 소리 " + tp + " · 없는데 있다고 함 " + fp + " · 놓침 " + fn + "<br>";
          report(draw(), LAST); })();
      })();
    });
    $("#sedPlay").addEventListener("click", function () { K.play(testClip().y, SR); });
    draw();
  }

  /* ---------- 오늘의 목소리: 강제 정렬 ---------- */
  function initAlign() {
    var k = K.cv("alignCv"); if (!k) return; var who = "haru";
    function run() {
      if (!NET) { $("#alignOut").innerHTML = "단계 6에서 먼저 학습해 주세요."; return; }
      K.clear(k); var x0 = 60, W = k.w - 80, rh = (k.h - 20) / 3, rowsHtml = [];
      WORDS.forEach(function (w, wi) { var y = K.word(w, SR, who, 1, 21), f = feat(y), LP = NET.forward(f.X).LP, lab = K.WORDS[w].map(function (p) { return PH.indexOf(p[0]) + 1; }), al = K.ctcAlign(LP, lab), T = al.length;
        var seg = [], cur = 0; for (var t = 0; t < T; t++) { if (al[t] > 0 && (t === 0 || al[t] !== al[t - 1])) cur = seg.push({ p: PH[al[t] - 1], a: t, b: t }) ; if (seg.length) seg[seg.length - 1].b = t; }
        if (seg.length) seg[0].a = 0;
        var top = 10 + wi * rh, s0 = f.idx[0] * f.hop, s1 = (f.idx[T - 1] + 1) * f.hop;
        seg.forEach(function (s) { k.g.fillStyle = PHCOL[s.p] + "55"; k.g.fillRect(x0 + W * s.a / T, top, W * (s.b - s.a + 1) / T, rh - 26); K.txt(k, PHKO[s.p], x0 + W * (s.a + s.b + 1) / 2 / T, top + rh - 12, PHCOL[s.p], 14, "center"); });
        K.wave(k, y, x0, top, W, rh - 26, C.navy, s0, s1); K.txt(k, K.WORD_KO[w], x0 - 8, top + rh / 2, C.ink, 14, "right");
        rowsHtml.push("<tr><td>" + K.WORD_KO[w] + "</td><td>" + seg.map(function (s) { return PHKO[s.p] + " " + ((s.b - s.a + 1) * 10) + "ms"; }).join(" · ") + "</td><td>" + K.WORDS[w].map(function (p) { return PHKO[p[0]] + " " + Math.round(p[1] * 1000) + "ms"; }).join(" · ") + "</td></tr>"); });
      $("#alignOut").innerHTML = "<b>" + K.VOICES[who].name + "</b>의 목소리 · 정렬로 찾은 길이(10ms 조각 수 × 10)와 합성기에 넣은 길이" + '<div class="scroll"><table class="t"><tr><th>이름</th><th>정렬로 찾은 길이</th><th>넣은 길이</th></tr>' + rowsHtml.join("") + "</table></div>";
    }
    K.clear(k); K.txt(k, "단계 6에서 학습하면 여기에 정렬이 그려집니다.", k.w / 2, k.h / 2, C.muted, 15, "center");
    btnGroup("[data-aw]", function (b) { who = b.getAttribute("data-aw"); if (NET) run(); });
    $("#alignGo").addEventListener("click", run);
    document.addEventListener("ctc-trained", run);
  }

  function boot() {
    initLog(); initMlp(); initPost(); initCollapse(); initCtc3(); initTrain(); initGap(); initSed(); initAlign();
    K.initQuiz(); $$(".clip").forEach(K.initClip);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
