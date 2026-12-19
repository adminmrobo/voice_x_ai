/* 8회차 · 노이즈에서 목소리로 — 실험 패널 스크립트 (voice-kit.js · voice-ml.js · voice-tts.js 사용)
   확산 모델 무게와 재료 일부는 diff_model.json (tools/make_audio_ep08.py가 tools/diffusion_toy.py로 학습) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, fmt = K.fmt, SR = 16000;
  var V4 = K.VOICES4, V5 = K.VOICES5, CH = ["haru", "sia", "moa"], VW = ["a", "e", "i", "o", "u"], VKO = { a: "아", e: "에", i: "이", o: "오", u: "우" };
  var L = 48, T = 50, M = null, BETA = [], ALPHA = [], ABAR = [];
  function btnGroup(sel, cb) { $$(sel).forEach(function (b) { b.addEventListener("click", function () { $$(sel).forEach(function (x) { x.classList.toggle("on", x === b); }); cb(b); }); }); }
  function sched(hi) { var b = [], a = [], ab = [], p = 1; for (var i = 0; i < T; i++) { var bi = 1e-4 + (hi - 1e-4) * i / (T - 1); b.push(bi); a.push(1 - bi); p *= 1 - bi; ab.push(p); } return { beta: b, alpha: a, abar: ab }; }
  (function () { var s = sched(0.2); BETA = s.beta; ALPHA = s.alpha; ABAR = s.abar; })();
  var DW = sched(0.05);
  function cond(ci, vi) { var c = new Float64Array(8); if (ci >= 0) c[ci] = 1; if (vi >= 0) c[3 + vi] = 1; return c; }
  function temb(t) { var s = t / T, o = new Float64Array(8), fr = [1, 2, 4, 8]; for (var k = 0; k < 4; k++) { o[k] = Math.sin(s * fr[k] * Math.PI / 2); o[4 + k] = Math.cos(s * fr[k] * Math.PI / 2); } return o; }
  /* 미리 학습된 신경망: 입력 64 → tanh H → 48 */
  function eps(x, c, t, hbuf) { var H = M.H, W1 = M.W1, b1 = M.b1, W2 = M.W2, b2 = M.b2, te = temb(t), inp = new Float64Array(64), j, a, h = hbuf || new Float64Array(H), out = new Float64Array(L);
    inp.set(x, 0); inp.set(c, L); inp.set(te, L + 8);
    for (j = 0; j < H; j++) h[j] = b1[j]; for (a = 0; a < 64; a++) { var v = inp[a]; if (v === 0) continue; var r = a * H; for (j = 0; j < H; j++) h[j] += v * W1[r + j]; }
    for (j = 0; j < H; j++) h[j] = Math.tanh(h[j]);
    for (j = 0; j < L; j++) out[j] = b2[j]; for (a = 0; a < H; a++) { var hv = h[a], r2 = a * L; for (j = 0; j < L; j++) out[j] += hv * W2[r2 + j]; }
    return out; }
  function randn(rnd, n) { var o = new Float64Array(n); for (var i = 0; i < n; i++) o[i] = K.gauss(rnd); return o; }
  function stepList(steps) { var s = [], seen = {}; for (var i = 0; i < steps; i++) { var t = Math.round(T + (1 - T) * (steps === 1 ? 0 : i / (steps - 1))); if (!seen[t]) { seen[t] = 1; s.push(t); } } return s; }
  /* 거꾸로 돌리기. epsFn(x, c, t) — 기본은 미리 학습된 신경망 */
  function sample(c, n, opt) {
    opt = opt || {}; var rnd = K.mulberry(opt.seed || 1), steps = opt.steps || T, fn = opt.epsFn || function (x, cc, t) { return eps(x, cc, t); }, out = [], paths = [];
    var ts = stepList(steps);
    for (var s = 0; s < n; s++) { var x = randn(rnd, L), path = [Float64Array.from(x)];
      for (var i = 0; i < ts.length; i++) { var t = ts[i], e = fn(x, c, t), ab = ABAR[t - 1], j;
        if (steps === T && !opt.ddim) { var co = BETA[t - 1] / Math.sqrt(1 - ab), sa = Math.sqrt(ALPHA[t - 1]);
          for (j = 0; j < L; j++) x[j] = (x[j] - co * e[j]) / sa;
          if (t > 1) { var sg = Math.sqrt(BETA[t - 1] * (1 - ABAR[t - 2]) / (1 - ab)); for (j = 0; j < L; j++) x[j] += sg * K.gauss(rnd); } }
        else { var abp = i + 1 < ts.length ? ABAR[ts[i + 1] - 1] : 1; for (j = 0; j < L; j++) { var x0 = Math.max(-4, Math.min(4, (x[j] - Math.sqrt(1 - ab) * e[j]) / Math.sqrt(ab))); x[j] = Math.sqrt(abp) * x0 + Math.sqrt(1 - abp) * e[j]; } }
        if (opt.path) path.push(Float64Array.from(x)); }
      out.push(x); if (opt.path) paths.push(path); }
    return opt.path ? { out: out, paths: paths, ts: ts } : out; }
  function rmsd(a, b) { var s = 0; for (var j = 0; j < L; j++) { var d = a[j] - b[j]; s += d * d; } return Math.sqrt(s / L); }
  function nearest(x, set) { var best = 1e9, bi = -1; for (var i = 0; i < set.length; i++) { var d = rmsd(x, set[i]); if (d < best) { best = d; bi = i; } } return { d: best, i: bi }; }
  function unitRms(p) { var s = 0, j; for (j = 0; j < L; j++) s += p[j] * p[j]; s = Math.sqrt(s / L) || 1; return p.map(function (v) { return v / s; }); }
  function toWave(periods, f0, amp) { var out = [], i, q; for (i = 0; i < periods.length; i++) { var f = typeof f0 === "number" ? f0 : f0[i], n = Math.max(8, Math.round(SR / f)), p = periods[i], a = amp ? amp[i] : 1;
      for (q = 0; q < n; q++) { var u = q * L / n, k0 = Math.floor(u), fr = u - k0, v0 = p[k0], v1 = p[(k0 + 1) % L]; out.push((v0 + (v1 - v0) * fr) * a); } }
    var y = Float32Array.from(out); K.normalize(y, 0.9); return y; }
  function vowelWave(per, f0) { var n = per.length, f = [], amp = []; for (var i = 0; i < n; i++) { f.push(f0 * (1.03 - 0.08 * i / n)); amp.push(Math.min(1, i / 8, (n - i) / 12)); } return toWave(per, f, amp); }
  function drawPeriods(k, list, x0, y0, w, h, reps, amp) { reps = reps || 1; amp = amp || 3;
    K.hline(k, x0, y0 + h / 2, x0 + w, y0 + h / 2);
    list.forEach(function (it) { var xs = [], ys = [], N = L * reps; for (var q = 0; q <= N; q++) { xs.push(x0 + w * q / N); ys.push(y0 + h / 2 - h / 2 * Math.max(-amp, Math.min(amp, it.p[q % L])) / amp); } K.line(k, xs, ys, it.col, it.lw || 1.5); }); }
  function classMean(ci, vi) { var m = new Float64Array(L), n = 0; M.data.forEach(function (p, i) { if (M.lab[i][0] === ci && M.lab[i][1] === vi) { for (var j = 0; j < L; j++) m[j] += p[j]; n++; } }); return m.map(function (v) { return v / n; }); }
  function classSet(ci, vi) { return M.data.filter(function (p, i) { return M.lab[i][0] === ci && M.lab[i][1] === vi; }); }
  function need(el) { if (M) return true; if (el) el.textContent = "모델을 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요."; return false; }

  /* ---------- 단계 1: 앞 과정 복습과 일정 ---------- */
  function initFw() {
    var k = K.cv("fwCv"); if (!k) return; var ci = 1, sl = $("#fwT"), dw = false, rnd = K.mulberry(5), noise = randn(rnd, L);
    function x0() { return M ? classMean(ci, 0) : null; }
    function draw() { var t = +sl.value; $("#fwTo").textContent = t; K.clear(k); var ab = t === 0 ? 1 : (dw ? DW.abar : ABAR)[t - 1], abO = t === 0 ? 1 : ABAR[t - 1], abD = t === 0 ? 1 : DW.abar[t - 1];
      var a = x0(), W = k.w * 0.55 - 40, x1 = 30;
      if (a) { var xt = a.map(function (v, j) { return Math.sqrt(ab) * v + Math.sqrt(1 - ab) * noise[j]; }); drawPeriods(k, [{ p: a, col: "#ced4da", lw: 3 }, { p: xt, col: C[CH[ci]], lw: 1.6 }], x1, 30, W, k.h - 70, 2, 3.2); }
      K.txt(k, V4[CH[ci]].name + "의 '아' 한 주기 · 회색: 원래(x₀) · 색: t걸음 뒤(x_t), 두 주기 반복", x1, 18, C.muted, 12);
      var gx = k.w * 0.55 + 20, gw = k.w - gx - 20, gy = 30, gh = k.h - 70, px = function (s) { return gx + gw * s / T; }, py = function (v) { return gy + gh * (1 - v); };
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { K.hline(k, gx, py(v), gx + gw, py(v)); K.txt(k, fmt(v, 2), gx - 4, py(v) + 4, C.muted, 10, "right"); });
      [0, 10, 20, 30, 40, 50].forEach(function (s) { K.txt(k, s, px(s), gy + gh + 14, C.muted, 10, "center"); });
      var xs = [], y1 = [], y2 = []; for (var s = 0; s <= T; s++) { xs.push(px(s)); y1.push(py(s ? Math.sqrt(ABAR[s - 1]) : 1)); y2.push(py(s ? Math.sqrt(DW.abar[s - 1]) : 1)); }
      K.line(k, xs, y2, "#adb5bd", 2); K.line(k, xs, y1, C.teal, 2.2); K.dot(k, px(t), py(Math.sqrt(ab)), 5, C.amber);
      K.txt(k, "원래 신호가 남은 몫 √ᾱ · 초록: 이 페이지(β 끝 0.2) · 회색: DiffWave 기본(0.05)", gx, 18, C.muted, 12);
      K.txt(k, "걸음 t", gx + gw, gy + gh + 30, C.muted, 11, "right");
      var snr = function (v) { return v >= 1 ? "∞" : fmt(10 * Math.log10(v / (1 - v)), 1); };
      $("#fwOut").innerHTML = "t = " + t + " · " + (dw ? "DiffWave 일정" : "이 페이지 일정") + ": ᾱ = <b>" + fmt(ab, 4) + "</b> · 원래 몫 √ᾱ = " + fmt(Math.sqrt(ab), 3) + " · 잡음 몫 √(1−ᾱ) = " + fmt(Math.sqrt(1 - ab), 3) + " · SNR " + snr(ab) + "dB" +
        "<br>같은 t에서 두 일정의 SNR: 이 페이지 " + snr(abO) + "dB · DiffWave 기본 " + snr(abD) + "dB"; }
    btnGroup("[data-fwc]", function (b) { ci = +b.getAttribute("data-fwc"); draw(); });
    btnGroup("[data-fws]", function (b) { dw = b.getAttribute("data-fws") === "dw"; draw(); });
    sl.addEventListener("input", draw);
    $("#fwPlay").addEventListener("click", function () { if (!need($("#fwOut"))) return; var t = +sl.value, ab = t === 0 ? 1 : (dw ? DW.abar : ABAR)[t - 1], a = x0(), f = V4[CH[ci]].f0, n = Math.round(0.8 * f), r = K.mulberry(9), per = [];
      for (var i = 0; i < n; i++) per.push(a.map(function (v) { return Math.sqrt(ab) * v + Math.sqrt(1 - ab) * K.gauss(r); })); K.play(vowelWave(per, f), SR); });
    initFw.draw = draw; draw();
  }

  /* ---------- 단계 2: 잡음 맞히기 학습 ---------- */
  function initTr() {
    var k = K.cv("trCv"); if (!k) return; var mine = [], net = null, busy = false, sampleMine = null;
    function draw() { K.clear(k); var x0 = 60, W = k.w * 0.58 - 70, y0 = 24, H = k.h - 60, maxE = 250, lo = 0.05, hi = 0.7;
      var px = function (e) { return x0 + W * e / maxE; }, py = function (v) { return y0 + H * (Math.log(hi) - Math.log(Math.max(lo, v))) / (Math.log(hi) - Math.log(lo)); };
      [0.05, 0.1, 0.2, 0.4].forEach(function (v) { K.hline(k, x0, py(v), x0 + W, py(v)); K.txt(k, fmt(v, 2), x0 - 6, py(v) + 4, C.muted, 10, "right"); });
      [0, 50, 100, 150, 200, 250].forEach(function (e) { K.txt(k, e, px(e), y0 + H + 14, C.muted, 10, "center"); });
      K.txt(k, "바퀴(재료 전체를 한 번 보기)", x0 + W, y0 + H + 30, C.muted, 11, "right"); K.txt(k, "손실(잡음 맞히기 오차, 로그 눈금)", x0, 14, C.muted, 12);
      if (M) { var xs = [], ys = []; M.loss.forEach(function (v, i) { xs.push(px(i + 1)); ys.push(py(v)); }); K.line(k, xs, ys, "#adb5bd", 2.2); K.txt(k, "미리 학습(재료 3,282개, 250바퀴)", px(250), py(M.loss[249]) - 8, C.muted, 11, "right"); }
      if (mine.length) { var xs2 = [], ys2 = []; mine.forEach(function (v, i) { xs2.push(px(i + 1)); ys2.push(py(v)); }); K.line(k, xs2, ys2, C.amber, 2.2); K.txt(k, "직접 학습(재료 360개)", px(mine.length) + 6, py(mine[mine.length - 1]), C.amber, 11); }
      var gx = k.w * 0.58 + 10, gw = k.w - gx - 20; K.txt(k, "시아의 '아': 회색 재료 · 주황 직접 학습 · 초록 미리 학습", gx, 14, C.muted, 12);
      if (M) { var list = [{ p: classMean(1, 0), col: "#ced4da", lw: 4 }]; if (sampleMine) list.push({ p: sampleMine, col: C.amber, lw: 1.6 }); if (initTr.pre) list.push({ p: initTr.pre, col: C.teal, lw: 1.6 }); drawPeriods(k, list, gx, 30, gw, k.h - 70, 2, 3.2); } }
    function mineEps(x, c, t) { var inp = new Float64Array(64); inp.set(x, 0); inp.set(c, L); inp.set(temb(t), L + 8); return net.forward([inp]).Z[0]; }
    $("#trRun").addEventListener("click", function () { if (!need($("#trOut")) || busy) return; busy = true; mine = []; sampleMine = null; net = K.MLP(64, 64, L, 3); var rnd = K.mulberry(11), N = M.data.length, ep = 0, EP = 40, t0 = performance.now();
      function epoch() { var idx = []; for (var i = 0; i < N; i++) idx.push(i); for (i = N - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp; }
        var tot = 0; for (var s = 0; s < N; s += 24) { var X = [], E = []; for (var q = s; q < Math.min(N, s + 24); q++) { var d = idx[q], t = 1 + Math.floor(rnd() * T), ab = ABAR[t - 1], e = randn(rnd, L), inp = new Float64Array(64);
            for (var m = 0; m < L; m++) inp[m] = Math.sqrt(ab) * M.data[d][m] + Math.sqrt(1 - ab) * e[m]; inp.set(cond(M.lab[d][0], M.lab[d][1]), L); inp.set(temb(t), L + 8); X.push(inp); E.push(e); }
          var fw = net.forward(X), gz = fw.Z.map(function (z, r) { var g = new Float64Array(L); for (var m = 0; m < L; m++) { var df = z[m] - E[r][m]; g[m] = 2 * df / (L * X.length); tot += df * df / L; } return g; }); net.backward(X, fw, gz, 0.003); }
        mine.push(tot / N); ep++; $("#trOut").innerHTML = "바퀴 " + ep + " / " + EP + " · 손실 <b>" + fmt(tot / N, 3) + "</b>"; draw();
        if (ep < EP) setTimeout(epoch, 0); else { sampleMine = unitRms(sample(cond(1, 0), 1, { seed: 4, epsFn: mineEps })[0]); var sec = (performance.now() - t0) / 1000; busy = false; draw();
          $("#trOut").innerHTML = "직접 학습 끝: 재료 " + N + "개 × " + EP + "바퀴, " + fmt(sec, 1) + "초 · 손실 " + fmt(mine[0], 3) + " → <b>" + fmt(mine[EP - 1], 3) + "</b> · 미리 학습한 모델의 마지막 손실 " + fmt(M.loss[249], 3) +
            "<br>직접 학습한 모델이 만든 주기와 재료 평균의 거리 " + fmt(rmsd(sampleMine, classMean(1, 0)), 2) + " · 미리 학습한 모델 " + fmt(rmsd(initTr.pre, classMean(1, 0)), 2) + " (0이면 똑같음)"; } }
      setTimeout(epoch, 20); });
    initTr.draw = draw; draw();
  }

  /* ---------- 단계 3: 한 걸음씩 거꾸로 ---------- */
  function initRv() {
    var k = K.cv("rvCv"); if (!k) return; var ci = 1, vi = 0, res = null, cur = 0, timer = null;
    function draw() { K.clear(k); if (!res) { K.txt(k, "단추를 누르면 잡음에서 출발합니다.", 30, 40, C.muted, 14); return; }
      var path = res.paths[0], x = path[cur], t = cur === 0 ? T : res.ts[cur - 1] - 1, tgt = classMean(ci, vi);
      drawPeriods(k, [{ p: tgt, col: "#ced4da", lw: 4 }, { p: x, col: C[CH[ci]], lw: 1.8 }], 30, 30, k.w - 60, 190, 2, 3.5);
      K.txt(k, "지금 t = " + t + " · 회색: " + V4[CH[ci]].name + " '" + VKO[VW[vi]] + "' 재료 평균 · 색: 지금의 x_t", 30, 18, C.muted, 12);
      var sy = 250, sw = (k.w - 60) / 6; [50, 40, 30, 20, 10, 0].forEach(function (tt, q) { var idx = T - tt, show = idx <= cur; K.txt(k, "t = " + tt, 30 + sw * q + sw / 2, sy - 6, show ? C.ink : "#ced4da", 11, "center");
        if (show) drawPeriods(k, [{ p: path[idx], col: C[CH[ci]], lw: 1.2 }], 30 + sw * q + 6, sy, sw - 12, 60, 1, 3.5); else { k.g.strokeStyle = "#e9ecef"; k.g.strokeRect(30 + sw * q + 6, sy, sw - 12, 60); } });
      $("#rvOut").innerHTML = "걸음 " + cur + " / " + T + " (t = " + t + ") · 재료 평균과의 거리 <b>" + fmt(rmsd(unitRms(x), tgt), 2) + "</b>" + (cur === T ? " · 끝. 같은 단추를 다시 누르면 다른 잡음에서 출발합니다." : ""); }
    function run() { if (!need($("#rvOut"))) return; clearInterval(timer); res = sample(cond(ci, vi), 1, { seed: 1 + Math.floor(Math.random() * 1e6), path: true }); cur = 0;
      if (K.REDUCED) { cur = T; draw(); return; } timer = setInterval(function () { cur++; draw(); if (cur >= T) clearInterval(timer); }, 60); draw(); }
    btnGroup("[data-rvc]", function (b) { ci = +b.getAttribute("data-rvc"); });
    btnGroup("[data-rvv]", function (b) { vi = +b.getAttribute("data-rvv"); });
    $("#rvRun").addEventListener("click", run);
    $("#rvPlay").addEventListener("click", function () { if (!res) return; var p = unitRms(res.paths[0][cur]), f = V4[CH[ci]].f0, per = []; for (var i = 0; i < Math.round(0.7 * f); i++) per.push(p); K.play(vowelWave(per, f), SR); });
    draw();
  }

  /* ---------- 단계 4: 조건 붙이기 ---------- */
  function initCd() {
    var k = K.cv("cdCv"); if (!k) return; var ci = 0, vi = 0, gen = [];
    function spec(p) { var re, im, out = []; for (var h = 1; h <= 16; h++) { re = 0; im = 0; for (var j = 0; j < L; j++) { re += p[j] * Math.cos(2 * Math.PI * h * j / L); im -= p[j] * Math.sin(2 * Math.PI * h * j / L); } out.push(Math.sqrt(re * re + im * im)); } return out; }
    function draw() { K.clear(k); if (!M) return; var set = classSet(ci, vi), W1 = k.w * 0.56 - 40;
      drawPeriods(k, set.slice(0, 24).map(function (p) { return { p: p, col: "#dee2e6", lw: 1 }; }).concat(gen.map(function (p) { return { p: p, col: C[CH[ci]], lw: 1.4 }; })), 30, 30, W1, k.h - 70, 1, 3.5);
      K.txt(k, V4[CH[ci]].name + " '" + VKO[VW[vi]] + "' · 회색: 재료 24개 · 색: 만든 주기 " + gen.length + "개", 30, 18, C.muted, 12);
      var gx = k.w * 0.56 + 20, gw = k.w - gx - 20, gy = 30, gh = k.h - 70, f0 = V4[CH[ci]].f0, avg = function (list) { var s = new Array(16).fill(0); list.forEach(function (p) { spec(p).forEach(function (v, h) { s[h] += v / list.length; }); }); return s.map(function (v) { return 20 * Math.log10(v + 1e-3); }); };
      var a = avg(set), b = gen.length ? avg(gen) : null, mx = Math.max.apply(null, a), px = function (h) { return gx + gw * (h - 0.5) / 16; }, py = function (d) { return gy + gh * (mx + 2 - d) / 40; };
      [0, -10, -20, -30].forEach(function (d) { K.hline(k, gx, py(mx + d), gx + gw, py(mx + d)); K.txt(k, d + "dB", gx - 4, py(mx + d) + 4, C.muted, 10, "right"); });
      [1, 4, 8, 12, 16].forEach(function (h) { K.txt(k, Math.round(h * f0) + "", px(h), gy + gh + 14, C.muted, 10, "center"); });
      var xs = [], ya = [], yb = []; for (var h = 1; h <= 16; h++) { xs.push(px(h)); ya.push(py(a[h - 1])); if (b) yb.push(py(b[h - 1])); }
      K.line(k, xs, ya, "#adb5bd", 3); if (b) K.line(k, xs, yb, C[CH[ci]], 1.8);
      K.txt(k, "배음 세기(재료 평균 회색 · 만든 것 색), 가로: Hz", gx, 18, C.muted, 12); }
    function run() { if (!need($("#cdOut"))) return; var t0 = performance.now(); gen = sample(cond(ci, vi), 8, { seed: 1 + Math.floor(Math.random() * 1e6) }).map(unitRms); var sec = performance.now() - t0, okC = 0, okV = 0;
      gen.forEach(function (p) { var nn = nearest(p, M.data), lb = M.lab[nn.i]; if (lb[0] === ci) okC++; if (lb[1] === vi) okV++; });
      draw(); $("#cdOut").innerHTML = "8개 만듦(" + Math.round(sec) + "ms) · 가장 가까운 재료가 같은 캐릭터인 것 <b>" + okC + "/8</b> · 같은 모음인 것 <b>" + okV + "/8</b>" +
        "<br>미리 검사한 값(모둠마다 20개, 300개): 캐릭터 " + Math.round(M.stats.char_match * 100) + "% · 모음 " + Math.round(M.stats.vowel_match * 100) + "%"; }
    btnGroup("[data-cdc]", function (b) { ci = +b.getAttribute("data-cdc"); gen = []; draw(); });
    btnGroup("[data-cdv]", function (b) { vi = +b.getAttribute("data-cdv"); gen = []; draw(); });
    $("#cdRun").addEventListener("click", run);
    $("#cdPlay").addEventListener("click", function () { if (!need($("#cdOut"))) return; var f = V4[CH[ci]].f0, n = Math.round(0.9 * f); $("#cdOut").textContent = "주기 " + n + "개를 잡음에서 만드는 중…";
      setTimeout(function () { var per = sample(cond(ci, vi), n, { seed: 77 }).map(unitRms); K.play(vowelWave(per, f), SR); $("#cdOut").innerHTML = "주기 " + n + "개를 하나하나 따로 잡음에서 되찾아 이어 붙였습니다(" + V4[CH[ci]].name + "의 높이 " + f + "Hz)."; }, 30); });
    $("#cdRule").addEventListener("click", function () { var v = {}, b = V4[CH[ci]], kk; for (kk in b) v[kk] = b[kk]; v.speed = 1; var s = K.synthUnits([[VW[vi], 0.6, 0]], [[0, 1.03], [0.6, 0.95]], v, SR, { seed: 3 }); K.play(s.y, SR); });
    initCd.draw = draw; draw();
  }

  /* ---------- 단계 5: 걸음 수 줄이기 ---------- */
  function initSt() {
    var k = K.cv("stCv"); if (!k) return; var rows = {};
    function draw() { K.clear(k); var keys = [50, 25, 10, 5, 2], x0 = 70, W = k.w - 100, bw = W / keys.length, y0 = 30, H = k.h - 80;
      K.txt(k, "막대: 만든 주기 중 가장 가까운 재료가 요청한 캐릭터·모음과 같은 비율 · 점: 재료까지의 거리", x0, 16, C.muted, 12);
      [0, 0.25, 0.5, 0.75, 1].forEach(function (v) { K.hline(k, x0, y0 + H * (1 - v), x0 + W, y0 + H * (1 - v)); K.txt(k, Math.round(v * 100) + "%", x0 - 6, y0 + H * (1 - v) + 4, C.muted, 10, "right"); });
      keys.forEach(function (s, q) { var r = rows[s], cx = x0 + bw * q + bw / 2; K.txt(k, s + "걸음" + (s === 50 ? "(기본)" : ""), cx, y0 + H + 16, C.ink, 12, "center");
        if (!r) { K.txt(k, "아직", cx, y0 + H - 8, "#ced4da", 11, "center"); return; }
        k.g.fillStyle = s === 50 ? C.teal : C.c1; k.g.fillRect(cx - bw * 0.25, y0 + H * (1 - r.match), bw * 0.5, H * r.match);
        K.txt(k, Math.round(r.match * 100) + "%", cx, y0 + H * (1 - r.match) - 6, C.ink, 12, "center");
        var dy = y0 + H * (1 - Math.min(1, r.nn / 2)); K.dot(k, cx + bw * 0.32, dy, 5, C.amber); K.txt(k, fmt(r.nn, 2), cx + bw * 0.32 + 8, dy + 4, C.amber, 11);
        K.txt(k, Math.round(r.ms) + "ms", cx, y0 + H + 32, C.muted, 11, "center"); }); }
    function run(s) { if (!need($("#stOut"))) return; $("#stOut").textContent = s + "걸음으로 만드는 중…"; setTimeout(function () { var t0 = performance.now(), ok = 0, nd = 0, n = 0;
        for (var a = 0; a < 3; a++) for (var b = 0; b < 5; b++) { var g = sample(cond(a, b), 4, { seed: 300 + a * 5 + b, steps: s }); g.forEach(function (p) { var q = nearest(p, M.data), lb = M.lab[q.i]; if (lb[0] === a && lb[1] === b) ok++; nd += q.d; n++; }); }
        rows[s] = { match: ok / n, nn: nd / n, ms: performance.now() - t0 }; draw();
        $("#stOut").innerHTML = s + "걸음" + (s === 50 ? "(잡음을 더하며 한 걸음씩)" : "(건너뛰며, 잡음을 더하지 않는 갱신)") + " · 60개 중 요청과 같은 것 <b>" + Math.round(rows[s].match * 100) + "%</b> · 재료까지 평균 거리 " + fmt(rows[s].nn, 2) + " · " + Math.round(rows[s].ms) + "ms" +
          "<br>미리 검사한 값(300개): 50걸음 " + Math.round(M.stats.by_steps["50"].match * 100) + "% · 10걸음 " + Math.round(M.stats.by_steps["10"].match * 100) + "% · 5걸음 " + Math.round(M.stats.by_steps["5"].match * 100) + "% · 2걸음 " + Math.round(M.stats.by_steps["2"].match * 100) + "%"; }, 20); }
    $$("[data-st]").forEach(function (b) { b.addEventListener("click", function () { run(+b.getAttribute("data-st")); }); });
    draw();
  }

  /* ---------- 단계 6: 외워 버리기 ---------- */
  function idealEps(set) { return function (x, c, t) { var ab = ABAR[t - 1], sa = Math.sqrt(ab), n = set.length, d2 = new Float64Array(n), mn = Infinity, i, j;
      for (i = 0; i < n; i++) { var s = 0; for (j = 0; j < L; j++) { var d = x[j] - sa * set[i][j]; s += d * d; } d2[i] = s / (2 * (1 - ab)); if (d2[i] < mn) mn = d2[i]; }
      var w = new Float64Array(n), ws = 0; for (i = 0; i < n; i++) { w[i] = Math.exp(-(d2[i] - mn)); ws += w[i]; }
      var x0 = new Float64Array(L); for (i = 0; i < n; i++) if (w[i] > 1e-12) for (j = 0; j < L; j++) x0[j] += w[i] / ws * set[i][j];
      var e = new Float64Array(L); for (j = 0; j < L; j++) e[j] = (x[j] - sa * x0[j]) / Math.sqrt(1 - ab); return e; }; }
  function initMm() {
    var k = K.cv("mmCv"); if (!k) return; var res = {};
    function draw() { K.clear(k); var x0 = 60, W = k.w - 90, y0 = 30, rowH = (k.h - 70) / 3, maxD = 0.6, px = function (d) { return x0 + W * Math.min(d, maxD) / maxD; };
      K.txt(k, "만든 주기 30개 각각에서 '그 모델이 배운 재료' 중 가장 가까운 것까지의 거리(왼쪽 끝 0 = 재료를 그대로 복사)", x0, 16, C.muted, 12);
      [["i15", "완벽히 외운 모델 · 재료 15개"], ["i360", "완벽히 외운 모델 · 재료 360개"], ["net", "우리 신경망(재료 3,282개로 학습)"]].forEach(function (r, q) { var y = y0 + rowH * q, it = res[r[0]];
        K.txt(k, r[1], x0, y + 14, C.ink, 12); K.hline(k, x0, y + rowH - 16, x0 + W, y + rowH - 16);
        if (q === 2 || q === 1) { var bx = px(M ? M.stats.nn_subset_subset : 0.08); K.hline(k, bx, y + 20, bx, y + rowH - 16, C.amber, 1.5); K.txt(k, "재료끼리의 거리 " + fmt(M ? M.stats.nn_subset_subset : 0.08, 2), bx + 4, y + 30, C.amber, 10); }
        if (!it) { K.txt(k, "아직", x0 + 6, y + rowH - 22, "#ced4da", 11); return; }
        var bins = new Array(30).fill(0); it.d.forEach(function (d) { bins[Math.min(29, Math.floor(Math.min(d, maxD - 1e-9) / maxD * 30))]++; }); var bm = Math.max.apply(null, bins);
        bins.forEach(function (c, b) { if (!c) return; var h = (rowH - 44) * c / bm; k.g.fillStyle = q === 2 ? C.teal : C.c1; k.g.fillRect(x0 + W * b / 30 + 1, y + rowH - 16 - h, W / 30 - 2, h); }); });
      [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].forEach(function (d) { K.txt(k, fmt(d, 1) + (d === 0.6 ? "+" : ""), px(d), k.h - 24, C.muted, 10, "center"); }); }
    function run(key) { if (!need($("#mmOut"))) return; $("#mmOut").textContent = "만드는 중…"; setTimeout(function () { var set, fn, d = [], c = cond(1, 0);
        if (key === "i15") { set = []; for (var a = 0; a < 3; a++) for (var b = 0; b < 5; b++) set.push(classSet(a, b)[7]); fn = idealEps(set); }
        else if (key === "i360") { set = M.data; fn = idealEps(set); } else { set = M.data; fn = null; }
        var t0 = performance.now(), g = [];
        if (key === "net") { for (var q = 0; q < 15; q++) g = g.concat(sample(cond(Math.floor(q / 5), q % 5), 2, { seed: 900 + q })); } else g = sample(c, 30, { seed: 901, epsFn: fn });
        g.forEach(function (p) { d.push(nearest(p, set).d); }); var avg = d.reduce(function (u, v) { return u + v; }, 0) / d.length, copy = d.filter(function (v) { return v < 0.02; }).length;
        res[key] = { d: d }; draw();
        $("#mmOut").innerHTML = ({ i15: "재료 15개를 완벽히 외운 모델", i360: "재료 360개를 완벽히 외운 모델", net: "우리 신경망" })[key] + " · 30개의 평균 거리 <b>" + fmt(avg, 3) + "</b> · 거리 0.02 아래(사실상 복사) <b>" + copy + "/30</b> · " + Math.round(performance.now() - t0) + "ms"; }, 20); }
    $$("[data-mm]").forEach(function (b) { b.addEventListener("click", function () { run(b.getAttribute("data-mm")); }); });
    initMm.draw = draw; draw();
  }

  /* ---------- 단계 7: 최종 목소리 ---------- */
  function initFv() {
    var k = K.cv("fvCv"); if (!k) return; var who = "haru", last = null;
    function make(v5) { return K.speak($("#fvText").value || "안녕하세요.", (v5 ? V5 : V4)[who], { seed: 21 }); }
    function draw() { var a = make(false), b = make(true); last = { a: a, b: b }; K.clear(k); var x0 = 60, W = k.w - 80, y0 = 24, H = k.h - 60, f = V5[who].f0, lo = f * 0.7, hi = f * 1.35;
      var py = function (v) { return y0 + H * (hi - v) / (hi - lo); }; [0.8, 1, 1.2].forEach(function (m) { K.hline(k, x0, py(f * m), x0 + W, py(f * m)); K.txt(k, Math.round(f * m) + "Hz", x0 - 6, py(f * m) + 4, C.muted, 10, "right"); });
      function curve(s, col, lw) { var n = s.f0.length, xs = [], ys = [], step = Math.max(1, Math.floor(n / 600)); for (var i = 0; i < n; i += step) { xs.push(x0 + W * i / n); ys.push(py(s.f0[i])); } K.line(k, xs, ys, col, lw); }
      curve(a, "#adb5bd", 3); curve(b, C[who], 1.6);
      K.txt(k, "높이 줄: 회색 v4(규칙 그대로) · 색 v5(사람다움 손잡이: 느린 높이 흔들림 drift가 보임, 주기 흔들림은 너무 잘아서 소리로만)", x0, 14, C.muted, 12);
      var v = V5[who]; $("#fvOut").innerHTML = v.name + " v5 · 지터 " + fmt(v.jitter * 100, 1) + "% · 시머 " + fmt(v.shimmer * 100, 1) + "% · 느린 흔들림 " + fmt(v.drift * 100, 1) + "% (모두 표준편차 비율)" +
        "<br>예상 국소 지터 ≈ " + fmt(v.jitter * 112.8, 2) + "% · 국소 시머 ≈ " + fmt(v.shimmer * 112.8, 2) + "% (Praat가 병적 음성 기준으로 드는 1.04% · 3.81%보다 작음)"; }
    btnGroup("[data-fv]", function (b) { who = b.getAttribute("data-fv"); draw(); });
    $("#fvMake").addEventListener("click", draw);
    $("#fvA").addEventListener("click", function () { if (last) K.play(last.a.y, SR); });
    $("#fvB").addEventListener("click", function () { if (last) K.play(last.b.y, SR); });
    draw();
  }

  /* ---------- 단계 8: 검사표 ---------- */
  function autoF0(z, lo, hi) { var m = 0, i, Lg; for (i = 0; i < z.length; i++) m += z[i] / z.length; var e0 = 0; for (i = 0; i < z.length; i++) e0 += (z[i] - m) * (z[i] - m);
    var best = -1, bl = 0; for (Lg = Math.floor(SR / hi); Lg <= Math.ceil(SR / lo); Lg++) { var s = 0; for (i = 0; i + Lg < z.length; i++) s += (z[i] - m) * (z[i + Lg] - m); if (s / e0 > best) { best = s / e0; bl = Lg; } } return { f0: SR / bl, r: best }; }
  function f0Track(y) { var w = 640, hop = 160, es = [], out = [], s, i; for (s = 0; s + w < y.length; s += hop) { var e = 0; for (i = 0; i < w; i++) e += y[s + i] * y[s + i]; es.push(e); }
    var mx = Math.max.apply(null, es); es.forEach(function (e, q) { if (10 * Math.log10(e / mx + 1e-12) < -25) return; var a = autoF0(y.subarray(q * hop, q * hop + w), 120, 420); if (a.r > 0.5) out.push(a.f0); }); return out; }
  function quant(arr, p) { var s = arr.slice().sort(function (a, b) { return a - b; }), x = (s.length - 1) * p, i = Math.floor(x); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (x - i); }
  function initCk() {
    var k = K.cv("ckCv"); if (!k) return; var SENT = ["오늘은 날씨가 맑아요. 바람이 불어서 시원하네요.", "소리를 숫자로 바꿔 볼까요? 파형을 그리고 주파수를 봐요.", "모두 함께 노래해요. 높은 음도 낮은 음도 괜찮아요."], WORDS = ["하루", "시아", "모아", "소리", "노래", "바람", "하늘", "기계", "숫자", "파형"];
    function draw(box) { K.clear(k); var x0 = 70, W = k.w * 0.5 - 90, y0 = 30, H = k.h - 70, lo = 170, hi = 310, py = function (f) { return y0 + H * (hi - f) / (hi - lo); };
      K.txt(k, "높이 분포(상자: 가운데 절반, 선: 5~95%)", x0, 16, C.muted, 12);
      [180, 200, 220, 240, 260, 280, 300].forEach(function (f) { K.hline(k, x0, py(f), x0 + W, py(f)); K.txt(k, f + "Hz", x0 - 6, py(f) + 4, C.muted, 10, "right"); });
      CH.forEach(function (w, q) { var cx = x0 + W * (q + 0.5) / 3, b = box && box[w]; K.txt(k, V5[w].name, cx, y0 + H + 16, C[w], 13, "center"); if (!b) return;
        K.hline(k, cx, py(b[0]), cx, py(b[4]), C[w], 1.5); k.g.fillStyle = C[w] + "33"; k.g.fillRect(cx - 26, py(b[3]), 52, py(b[1]) - py(b[3])); k.g.strokeStyle = C[w]; k.g.strokeRect(cx - 26, py(b[3]), 52, py(b[1]) - py(b[3])); K.hline(k, cx - 26, py(b[2]), cx + 26, py(b[2]), C[w], 2.5);
        K.txt(k, Math.round(b[2]) + "Hz", cx + 32, py(b[2]) + 4, C[w], 11); });
      initCk.right && initCk.right(); }
    function run() { $("#ckOut").textContent = "문장 9개와 낱말 30개를 합성하고 검사하는 중… (몇 초)"; setTimeout(function () {
        var box = {}, emb = [];
        CH.forEach(function (w) { var all = []; SENT.forEach(function (t, j) { var y = K.speak(t, w === "x" ? null : V5[w], { seed: 60 + j }).y; all = all.concat(f0Track(y)); emb.push({ who: w, y: y }); }); box[w] = [0.05, 0.25, 0.5, 0.75, 0.95].map(function (p) { return quant(all, p); }); });
        var seq = {}; CH.forEach(function (w) { seq[w] = {}; WORDS.forEach(function (x, q) { seq[w][x] = K.mfccSeq(K.speak(x, V5[w], { seed: 80 + q }).y, SR); }); });
        var ok = {}, miss = []; CH.forEach(function (w) { ok[w] = 0; WORDS.forEach(function (x) { var best = 1e9, bw = null; WORDS.forEach(function (u) { CH.forEach(function (o) { if (o === w) return; var d = K.dtw(seq[w][x], seq[o][u]).dist; if (d < best) { best = d; bw = u; } }); }); if (bw === x) ok[w]++; else miss.push(V5[w].name + " '" + x + "' → '" + bw + "'"); }); });
        initCk.right = function () { var gx = k.w * 0.5 + 10, gy = 30; K.txt(k, "낱말 알아듣기(다른 두 캐릭터의 본보기와 DTW 비교)", gx, 16, C.muted, 12);
          CH.forEach(function (w, q) { var y = gy + 20 + q * 60, r = ok[w] / WORDS.length; K.txt(k, V5[w].name, gx, y + 16, C[w], 13); k.g.fillStyle = "#e9ecef"; k.g.fillRect(gx + 50, y, k.w - gx - 120, 22); k.g.fillStyle = C[w]; k.g.fillRect(gx + 50, y, (k.w - gx - 120) * r, 22); K.txt(k, ok[w] + "/" + WORDS.length, k.w - 60, y + 16, C.ink, 12); });
          K.txt(k, "낱말: " + WORDS.join(" · "), gx, gy + 210, C.muted, 11); };
        draw(box);
        $("#ckOut").innerHTML = "높이 가운데값: 하루 <b>" + Math.round(box.haru[2]) + "Hz</b> · 시아 <b>" + Math.round(box.sia[2]) + "Hz</b> · 모아 <b>" + Math.round(box.moa[2]) + "Hz</b> · 가운데 절반 폭: " + CH.map(function (w) { return V5[w].name + " " + Math.round(box[w][3] - box[w][1]) + "Hz"; }).join(", ") +
          "<br>낱말 알아듣기: " + CH.map(function (w) { return V5[w].name + " " + ok[w] + "/10"; }).join(" · ") + (miss.length ? " · 틀린 것: " + miss.join(", ") : " · 틀린 것 없음") +
          "<br>저장소의 검사표(voices/final_check.json, 문장 5개씩): 가운데값 254 · 232 · 200Hz, 낱말 30/30, 화자 유사도 같은 캐릭터 평균 0.74 · 다른 캐릭터 평균 −0.37"; }, 30); }
    $("#ckRun").addEventListener("click", run);
    draw(null); K.txt(k, "단추를 누르면 검사합니다.", k.w * 0.5 + 10, 60, C.muted, 13);
  }


  /* ---------- 맨 위: 목소리 공개 ---------- */
  function initReveal() {
    var EMO = [["기본", "neutral"], ["기쁨", "joy"], ["놀람", "surprise"], ["슬픔", "sad"], ["화남", "angry"], ["속삭임", "whisper"]];
    $$(".emo").forEach(function (box) { var who = box.getAttribute("data-who"), lg = box.getAttribute("data-lang") || "en"; EMO.forEach(function (e) { var b = document.createElement("button"); b.type = "button"; b.className = "pl"; b.textContent = e[0]; b.setAttribute("data-src", "../../audio/v7/" + who + "_" + e[1] + "_" + lg + ".wav"); box.appendChild(b); }); });
    $$("#reveal .pl").forEach(function (b) { var label = b.textContent, au = null;
      b.addEventListener("click", function () {
        if (au && K.audioEl === au && !au.paused) { K.stop(); return; }
        K.stop(); if (!au) { au = new Audio(b.getAttribute("data-src")); au.setAttribute("playsinline", ""); au.addEventListener("ended", function () { b.classList.remove("on"); if (K.audioEl === au) K.audioEl = null; }); au.addEventListener("pause", function () { b.classList.remove("on"); }); }
        $$("#reveal .pl.on").forEach(function (x) { x.classList.remove("on"); });
        K.audioEl = au; try { au.currentTime = 0; } catch (e) {} var pr = au.play(); if (pr && pr.catch) pr.catch(function () { b.classList.remove("on"); }); b.classList.add("on"); }); });
    var who = "haru", emo = "기본", lang = "en", mouth = K.mouth && $("#sayMouth") ? K.mouth($("#sayMouth"), { max: 300 }) : null;
    btnGroup("[data-sw]", function (b) { who = b.getAttribute("data-sw"); });
    btnGroup("[data-se]", function (b) { emo = b.getAttribute("data-se"); });
    btnGroup("[data-sl]", function (b) { lang = b.getAttribute("data-sl"); var box = $("#sayText"); if (lang === "ko" && /^[\x00-\x7F]*$/.test(box.value)) box.value = "안녕하세요! 오늘도 같이 소리를 만들어 봐요."; if (lang === "en" && /[가-힣]/.test(box.value)) box.value = "Hello! Let's make some sounds together."; });
    $("#sayGo").addEventListener("click", function () { var v = K.withEmotion(K.VOICES7[who], emo), txt = $("#sayText").value || "Hello!", opt = { seed: 1 + Math.floor(Math.random() * 1000) }, btn = $("#sayGo");
      K.ctx();
      var say = function (s) { if (mouth) mouth.play(s, SR); else K.play(s.y, SR); };
      if (lang === "ko") { say(K.speak(txt, v, opt)); return; }
      btn.textContent = "사전 내려받는 중…"; K.speakEn(txt, v, opt).then(function (s) { btn.textContent = "▶ 말하기"; say(s); }).catch(function () { btn.textContent = "▶ 말하기"; }); });
  }

  function boot() {
    initReveal(); initFw(); initTr(); initRv(); initCd(); initSt(); initMm(); initFv(); initCk(); K.initQuiz(); $$(".clip").forEach(K.initClip);
    fetch("diff_model.json").then(function (r) { return r.json(); }).then(function (j) {
      var H = j.hidden, i; M = { H: H, W1: Float64Array.from(j.W1), b1: Float64Array.from(j.b1), W2: Float64Array.from(j.W2), b2: Float64Array.from(j.b2), loss: j.loss, stats: j.stats, data: [], lab: [] };
      for (i = 0; i < j.label.length / 2; i++) { M.data.push(Float64Array.from(j.data.slice(i * L, (i + 1) * L))); M.lab.push([j.label[2 * i], j.label[2 * i + 1]]); }
      initTr.pre = unitRms(sample(cond(1, 0), 1, { seed: 4 })[0]);
      initFw.draw(); initTr.draw(); initCd.draw(); initMm.draw();
    }).catch(function () { $$(".out").forEach(function (o) { if (!o.textContent) o.textContent = "모델 파일(diff_model.json)을 불러오지 못했습니다. 웹 서버로 열어 주세요."; }); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
