/* 7회차 · 신경망으로 말하기 — 실험 패널 스크립트 (voice-kit.js · voice-ml.js · voice-tts.js 사용) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, fmt = K.fmt, SR = 16000, TAU = Math.PI * 2;
  function btnGroup(sel, cb) { $$(sel).forEach(function (b) { b.addEventListener("click", function () { $$(sel).forEach(function (x) { x.classList.toggle("on", x === b); }); cb(b); }); }); }
  var V4 = K.VOICES4;
  function clone(v, extra) { var o = {}, k; for (k in v) o[k] = v[k]; for (k in (extra || {})) o[k] = extra[k]; return o; }
  function vowel(v, dur, sr, seed, f0keys) { var u = [["a", dur, 0]]; return K.synthUnits(u, f0keys || [[0, 1], [dur, 1]], clone(v, { speed: 1 }), sr || SR, { seed: seed || 3 }); }
  function body(s) { return s.y.subarray(s.off, s.y.length - s.off); }
  function snr(x, q) { var a = 0, b = 0; for (var i = 0; i < x.length; i++) { a += x[i] * x[i]; b += (x[i] - q[i]) * (x[i] - q[i]); } return 10 * Math.log10(a / Math.max(b, 1e-12)); }
  function autoF0(z, sr, lo, hi) { var m = 0, i, L; for (i = 0; i < z.length; i++) m += z[i] / z.length; var e0 = 0; for (i = 0; i < z.length; i++) e0 += (z[i] - m) * (z[i] - m);
    var best = -1, bl = 0; for (L = Math.floor(sr / hi); L <= Math.ceil(sr / lo); L++) { var s = 0; for (i = 0; i + L < z.length; i++) s += (z[i] - m) * (z[i + L] - m); if (s / e0 > best) { best = s / e0; bl = L; } }
    return { f0: sr / bl, r: best, lag: bl }; }

  /* ---------- 단계 1: μ-law ---------- */
  var MU = 255;
  function muEnc(x) { return Math.sign(x) * Math.log(1 + MU * Math.abs(x)) / Math.log(1 + MU); }
  function muDec(y) { return Math.sign(y) * (Math.pow(1 + MU, Math.abs(y)) - 1) / MU; }
  function quantU(x, b) { var L = Math.pow(2, b), st = 2 / L, c = Math.min(L - 1, Math.max(0, Math.floor((x + 1) / st))); return (c + 0.5) * st - 1; }
  function quantM(x, b) { return muDec(quantU(muEnc(x), b)); }
  function initMu() {
    var k = K.cv("muCv"); if (!k) return; var s = K.speak("소리를 듣는 기계, 소리를 만드는 기계.", "sia", { seed: 3 }), x = Float32Array.from(s.y), sl = $("#muB"), qU, qM;
    K.normalize(x, 0.9);
    function draw() { var b = +sl.value; $("#muBo").textContent = b + "비트"; qU = x.map(function (v) { return quantU(v, b); }); qM = x.map(function (v) { return quantM(v, b); });
      K.clear(k); var x0 = 90, W = k.w - 110, zmax = 0.1, px = function (v) { return x0 + W * v / zmax; };
      K.txt(k, "고른 눈금", x0 - 8, 30, C.amber, 12, "right"); K.txt(k, "μ-law", x0 - 8, 70, C.teal, 12, "right"); K.hline(k, x0, 26, x0 + W, 26); K.hline(k, x0, 66, x0 + W, 66);
      var L = Math.pow(2, b), cu = 0, cm = 0;
      for (var c = 0; c < L; c++) { var vu = (c + 0.5) * 2 / L - 1, vm = muDec(vu); if (vu >= 0 && vu <= zmax) { K.hline(k, px(vu), 18, px(vu), 34, C.amber, 1.5); cu++; } if (vm >= 0 && vm <= zmax) { K.hline(k, px(vm), 58, px(vm), 74, C.teal, 1); cm++; } }
      [0, 0.02, 0.04, 0.06, 0.08, 0.1].forEach(function (v) { K.txt(k, fmt(v, 2), px(v), 92, C.muted, 10, "center"); });
      K.txt(k, "0 ~ 0.1 사이의 칸: 고른 눈금 " + cu + "개 · μ-law " + cm + "개", x0 + W, 108, C.muted, 12, "right");
      /* 조용한 부분 확대 */
      var w = 480, st = 0, best = 1e9, i, j; for (i = s.off; i + w < x.length - s.off; i += 160) { var e = 0, mx = 0; for (j = 0; j < w; j++) { e += x[i + j] * x[i + j]; mx = Math.max(mx, Math.abs(x[i + j])); } if (mx > 0.03 && e < best) { best = e; st = i; } }
      var y0 = 130, H = k.h - y0 - 14, amp = 0; for (j = 0; j < w; j++) amp = Math.max(amp, Math.abs(x[st + j])); amp = amp || 1;
      var py = function (v) { return y0 + H / 2 - H / 2 * v / amp; }, xs = [], a = [], bq = [], mq = []; for (j = 0; j < w; j++) { xs.push(x0 + W * j / w); a.push(py(x[st + j])); bq.push(py(qU[st + j])); mq.push(py(qM[st + j])); }
      K.hline(k, x0, py(0), x0 + W, py(0)); K.line(k, xs, a, "#adb5bd", 3); K.line(k, xs, bq, C.amber, 1.5); K.line(k, xs, mq, C.teal, 1.5);
      K.txt(k, "조용한 30ms 확대 · 회색: 원래 · 주황: 고른 눈금 · 초록: μ-law", x0, y0 + 2, C.muted, 12);
      $("#muOut").innerHTML = b + "비트(" + L + "칸) · SNR: 고른 눈금 <b>" + fmt(snr(x, qU), 1) + "dB</b> · μ-law <b>" + fmt(snr(x, qM), 1) + "dB</b> · 조용한 구간만: 고른 " + fmt(snr(x.subarray(st, st + w), qU.subarray(st, st + w)), 1) + "dB, μ-law " + fmt(snr(x.subarray(st, st + w), qM.subarray(st, st + w)), 1) + "dB" +
        "<br>손계산 확인: F(0.01) = " + fmt(muEnc(0.01), 3); }
    sl.addEventListener("input", draw);
    $("#muOrig").addEventListener("click", function () { K.play(x, SR); }); $("#muLin").addEventListener("click", function () { K.play(qU, SR); }); $("#muMu").addEventListener("click", function () { K.play(qM, SR); });
    draw();
  }

  /* ---------- 단계 2: 선형 예측 ---------- */
  function lpc(x, p) { var n = x.length, r = new Float64Array(p + 1), i, j; for (j = 0; j <= p; j++) { var s = 0; for (i = j; i < n; i++) s += x[i] * x[i - j]; r[j] = s; }
    var a = new Float64Array(p + 1), e = r[0], tmp; a[0] = 1;
    for (i = 1; i <= p; i++) { var acc = r[i]; for (j = 1; j < i; j++) acc -= a[j] * r[i - j]; var kk = acc / e; tmp = Float64Array.from(a); a[i] = kk; for (j = 1; j < i; j++) a[j] = tmp[j] - kk * tmp[i - j]; e *= 1 - kk * kk; }
    return a; /* 예측 = Σ a[j] x[n−j] (j ≥ 1) */ }
  function initLp() {
    var k = K.cv("lpCv"); if (!k) return; var s = vowel(V4.sia, 0.6, SR, 3, [[0, 1.02], [0.6, 0.95]]), x = Float64Array.from(body(s)), sl = $("#lpP"), res = null;
    function draw() { var p = +sl.value; $("#lpPo").textContent = p; var mid = Math.floor(x.length / 2), win = K.window("hann", 1024), seg = new Float64Array(1024), i, j;
      for (i = 0; i < 1024; i++) seg[i] = x[mid - 512 + i] * win[i]; var a = lpc(seg, p);
      var pred = new Float64Array(x.length); res = new Float32Array(x.length); for (i = 0; i < x.length; i++) { var s2 = 0; for (j = 1; j <= p; j++) if (i - j >= 0) s2 += a[j] * x[i - j]; pred[i] = s2; res[i] = x[i] - s2; }
      var w = 480, st = mid - 240, ex = 0, ee = 0; for (i = st; i < st + w; i++) { ex += x[i] * x[i]; ee += res[i] * res[i]; }
      K.clear(k); var x0 = 40, W = k.w - 60, h1 = 120, y1 = 20, y2 = 165, amp = 0; for (i = st; i < st + w; i++) amp = Math.max(amp, Math.abs(x[i]));
      var xs = []; for (i = 0; i < w; i++) xs.push(x0 + W * i / w);
      var Y = function (arr, y0, h, A) { var o = []; for (var q = 0; q < w; q++) o.push(y0 + h / 2 - h / 2 * arr[st + q] / A); return o; };
      K.hline(k, x0, y1 + h1 / 2, x0 + W, y1 + h1 / 2); K.line(k, xs, Y(x, y1, h1, amp), "#adb5bd", 3); K.line(k, xs, Y(pred, y1, h1, amp), C.teal, 1.3);
      K.txt(k, "회색: 원래 · 초록: 앞 " + p + "개로 맞힌 값", x0, y1 - 4, C.muted, 12);
      var ra = 0; for (i = st; i < st + w; i++) ra = Math.max(ra, Math.abs(res[i])); K.hline(k, x0, y2 + 50, x0 + W, y2 + 50); K.line(k, xs, Y(res, y2, 100, ra || 1), C.amber, 1.3);
      K.txt(k, "주황: 오차(맞히지 못한 부분) · 세로 눈금은 오차에 맞춰 확대(원래보다 " + fmt(amp / (ra || 1), 1) + "배)", x0, y2 - 4, C.muted, 12);
      var spikes = []; for (i = st + 1; i < st + w - 1; i++) if (Math.abs(res[i]) > 0.5 * ra && Math.abs(res[i]) >= Math.abs(res[i - 1]) && Math.abs(res[i]) >= Math.abs(res[i + 1])) spikes.push(i);
      var gaps = []; for (i = 1; i < spikes.length; i++) if (spikes[i] - spikes[i - 1] > 30) gaps.push(spikes[i] - spikes[i - 1]);
      var gmean = gaps.length ? gaps.reduce(function (u, v) { return u + v; }, 0) / gaps.length : 0;
      $("#lpOut").innerHTML = "차수 p = " + p + " · 예측 이득 <b>" + fmt(10 * Math.log10(ex / ee), 1) + "dB</b> (오차의 힘이 원래의 약 1/" + Math.round(ex / ee).toLocaleString() + ")" + (gmean && p >= 6 ? " · 오차 봉우리 간격 약 " + Math.round(gmean) + "표본 = " + Math.round(SR / gmean) + "Hz(시아의 높이 약 230Hz)" : "") +
        "<br>무게 a₁ … a₃ = " + Array.prototype.slice.call(a, 1, 4).map(function (v) { return fmt(v, 2); }).join(", "); }
    sl.addEventListener("input", draw);
    $("#lpOrig").addEventListener("click", function () { K.play(Float32Array.from(x), SR); });
    $("#lpRes").addEventListener("click", function () { var r = Float32Array.from(res); K.normalize(r, 0.8); K.fade(r, SR, 20); K.play(r, SR); });
    draw();
  }

  /* ---------- 단계 3: 팽창 인과 합성곱 ---------- */
  function initDc() {
    var k = K.cv("dcCv"); if (!k) return; var L = 4, mode = "dil";
    function dils() { var d = []; for (var l = 0; l < L; l++) d.push(mode === "std" ? 1 : mode === "gap" ? Math.pow(2, l + 1) : Math.pow(2, l)); return d; }
    function draw() { var d = dils(), N = 34, x0 = 30, W = k.w - 60, y0 = 24, H = k.h - 56, px = function (i) { return x0 + W * i / (N - 1); }, py = function (l) { return y0 + H * (1 - l / L); };
      K.clear(k); var act = [{}]; act[L] = {}; act[L][N - 1] = 1;
      for (var l = L; l >= 1; l--) { act[l - 1] = {}; for (var t in act[l]) { t = +t; act[l - 1][t] = 1; if (t - d[l - 1] >= 0) act[l - 1][t - d[l - 1]] = 1; } }
      for (l = L; l >= 1; l--) for (var t2 in act[l]) { t2 = +t2; K.hline(k, px(t2), py(l), px(t2), py(l - 1), "#ced4da", 1.4); if (t2 - d[l - 1] >= 0) K.hline(k, px(t2), py(l), px(t2 - d[l - 1]), py(l - 1), "#ced4da", 1.4); }
      for (l = 0; l <= L; l++) { for (var i = 0; i < N; i++) { var on = act[l][i], col = on ? (l === L ? C.amber : l === 0 ? "#2b8a3e" : C.teal) : "#e9ecef"; K.dot(k, px(i), py(l), on ? 5 : 3.5, col); }
        K.txt(k, l === 0 ? "입력" : "층 " + l + " (팽창 " + d[l - 1] + ")", x0 + W + 4, py(l) + 4, C.muted, 11, "right"); }
      K.txt(k, "← 과거", x0, k.h - 8, C.muted, 11); K.txt(k, "지금 →", x0 + W, k.h - 8, C.muted, 11, "right");
      var ins = Object.keys(act[0]).map(Number), span = Math.max.apply(null, ins) - Math.min.apply(null, ins) + 1, sum = d.reduce(function (a, b) { return a + b; }, 0);
      $("#dcOut").innerHTML = "팽창 " + d.join(", ") + " · 시야 폭 <b>" + span + "표본</b>(= 1 × " + sum + " + 1) · 그 안에서 실제로 보는 입력 <b>" + ins.length + "개</b>" + (ins.length < span ? ' · <span style="color:#c92a2a">빠진 칸 ' + (span - ins.length) + "개</span>" : " · 빠짐없음") +
        "<br>WaveNet(1~512 × 3묶음): 시야 3,070표본 = 16kHz에서 0.19초"; }
    btnGroup("[data-dl]", function (b) { L = +b.getAttribute("data-dl"); draw(); });
    btnGroup("[data-dm]", function (b) { mode = b.getAttribute("data-dm"); draw(); });
    draw();
  }

  /* ---------- 단계 4: 작은 WaveNet(자기회귀 MLP) ---------- */
  function initAr() {
    var k = K.cv("arCv"); if (!k) return; var AR = 8000, Q = 64, P = 40, who = "sia", temp = 1, net = null, losses = [], data = null, gen = null, busy = false;
    var q = function (y) { return Math.max(0, Math.min(Q - 1, Math.floor((y + 1) / 2 * Q))); }, dq = function (c) { return (c + 0.5) / Q * 2 - 1; };
    function prep() { var s = vowel(V4[who], 1.2, AR, 3, [[0, 1.05], [1.2, 0.92]]), x = body(s), c = Array.prototype.map.call(x, function (v) { return q(muEnc(v * 0.8)); }), X = [], Y = [];
      for (var i = P; i < c.length; i++) { var r = new Float64Array(P); for (var j = 0; j < P; j++) r[j] = dq(c[i - P + j]); X.push(r); Y.push(c[i]); }
      data = { x: x, c: c, X: X, Y: Y }; }
    function draw() { K.clear(k); var x0 = 50, W = 300, y0 = 20, H = k.h - 60;
      K.hline(k, x0, y0 + H, x0 + W, y0 + H, C.muted); K.hline(k, x0, y0, x0, y0 + H, C.muted); K.txt(k, "손실(교차 엔트로피)", x0, y0 - 6, C.muted, 12); K.txt(k, "바퀴 →", x0 + W, y0 + H + 16, C.muted, 11, "right");
      var top = Math.log(Q); [0, 1, 2, 3, 4].forEach(function (v) { if (v <= top) { var y = y0 + H * (1 - v / top); K.hline(k, x0, y, x0 + W, y); K.txt(k, v + "", x0 - 6, y + 4, C.muted, 10, "right"); } });
      K.txt(k, "무작위 수준 ln 64 = " + fmt(top, 2), x0 + 6, y0 + 12, "#adb5bd", 11);
      if (losses.length) { K.line(k, losses.map(function (v, i) { return x0 + W * (i + 1) / 8; }), losses.map(function (v) { return y0 + H * (1 - v / top); }), C.teal, 2.2); losses.forEach(function (v, i) { K.dot(k, x0 + W * (i + 1) / 8, y0 + H * (1 - v / top), 3.5, C.teal); }); }
      var X1 = 400, W1 = k.w - X1 - 20, hh = (H - 20) / 2;
      if (data) { K.wave(k, data.x, X1, y0, W1, hh, "#868e96", 2000, 2400, 1); K.txt(k, "원래 " + V4[who].name + "의 \"아\" (50ms)", X1, y0 - 6, C.muted, 12); }
      if (gen) { K.wave(k, gen, X1, y0 + hh + 24, W1, hh, V4[who].col, 2000, 2400, 1); K.txt(k, "신경망이 만든 소리 (온도 " + temp + ", 50ms)", X1, y0 + hh + 18, C.muted, 12); } }
    function train() { if (busy) return; busy = true; prep(); net = K.MLP(P, 48, Q, 1); losses = []; gen = null; var rnd = K.mulberry(5), ep = 0, t0 = performance.now();
      function one() { var idx = data.X.map(function (_, i) { return i; }), i; for (i = idx.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tt = idx[i]; idx[i] = idx[j]; idx[j] = tt; }
        var Ls = 0; for (var b = 0; b < idx.length; b += 64) { var bi = idx.slice(b, b + 64), xb = bi.map(function (q2) { return data.X[q2]; }), fw = net.forward(xb);
          var gz = fw.LP.map(function (lp, t) { var g = Array.prototype.map.call(lp, Math.exp); Ls -= lp[data.Y[bi[t]]]; g[data.Y[bi[t]]] -= 1; return g.map(function (v) { return v / bi.length; }); }); net.backward(xb, fw, gz, 0.003); }
        losses.push(Ls / data.X.length); ep++; draw(); $("#arOut").innerHTML = "학습 중… " + ep + " / 8바퀴 · 손실 " + fmt(losses[ep - 1], 3);
        if (ep < 8) setTimeout(one, 0); else { busy = false; generate(false); $("#arOut").innerHTML = "학습 끝: " + data.X.length.toLocaleString() + "쌍 × 8바퀴, " + fmt((performance.now() - t0) / 1000, 1) + "초 · 손실 " + fmt(losses[0], 2) + " → <b>" + fmt(losses[7], 2) + "</b> (무작위 " + fmt(Math.log(Q), 2) + ")" + report(); } }
      setTimeout(one, 20); }
    function generate(play) { if (!net) return; var g = data.c.slice(0, P).map(dq), r2 = K.mulberry(7), t0 = performance.now();
      for (var i = 0; i < 4000; i++) { var fw = net.forward([Float64Array.from(g.slice(g.length - P))]), lp = fw.LP[0], w = Array.prototype.map.call(lp, function (l) { return Math.exp(l / temp); }), S = w.reduce(function (a, b) { return a + b; }, 0), rr = r2() * S, kk = 0;
        while (rr > w[kk] && kk < Q - 1) { rr -= w[kk]; kk++; } g.push(dq(kk)); }
      gen = Float32Array.from(g.map(muDec).map(function (v) { return v / 0.8; })); gen.ms = performance.now() - t0; draw(); if (play) { var y = Float32Array.from(gen); K.fade(y, AR, 20); K.play(y, AR); } }
    function report() { var a = autoF0(data.x.subarray(1000), AR, 150, 400), b = autoF0(gen.subarray(1000), AR, 150, 400);
      return "<br>높이(자기상관): 원래 약 " + Math.round(a.f0) + "Hz(상관 " + fmt(a.r, 2) + ") · 생성 약 <b>" + Math.round(b.f0) + "Hz</b>(상관 " + fmt(b.r, 2) + ") · 표본 4,000개 생성에 " + Math.round(gen.ms) + "ms(신경망을 4,000번 차례로 계산)"; }
    btnGroup("[data-arw]", function (b) { who = b.getAttribute("data-arw"); net = null; losses = []; gen = null; prep(); draw(); $("#arOut").textContent = V4[who].name + "의 \"아\"로 바꿨습니다. 학습 단추를 누르세요."; });
    btnGroup("[data-art]", function (b) { temp = +b.getAttribute("data-art"); if (net) { generate(false); $("#arOut").innerHTML = "온도 " + temp + "로 다시 생성" + report(); } });
    $("#arTrain").addEventListener("click", train);
    $("#arGen").addEventListener("click", function () { if (!net) { train(); return; } generate(true); $("#arOut").innerHTML = "온도 " + temp + "로 생성" + report(); });
    $("#arOrig").addEventListener("click", function () { if (!data) prep(); K.play(Float32Array.from(data.x), AR); });
    prep(); draw();
  }

  /* ---------- 단계 5: 1차원 GAN ---------- */
  function tiny(din, h, seed) { var r = K.mulberry(seed), g = function () { return K.gauss(r); }, p = { W1: new Float64Array(din * h), b1: new Float64Array(h), W2: new Float64Array(h), b2: new Float64Array(1) }, m = {}, v = {}, st = 0, i, key;
    for (i = 0; i < din * h; i++) p.W1[i] = g() / Math.sqrt(din); for (i = 0; i < h; i++) p.W2[i] = g() / Math.sqrt(h);
    for (key in p) { m[key] = new Float64Array(p[key].length); v[key] = new Float64Array(p[key].length); }
    return { f: function (x) { var hh = new Float64Array(h), o = p.b2[0]; for (var b = 0; b < h; b++) { var s = p.b1[b]; for (var a = 0; a < din; a++) s += x[a] * p.W1[a * h + b]; hh[b] = Math.tanh(s); o += hh[b] * p.W2[b]; } return { hh: hh, o: o }; },
      G: function () { return { W1: new Float64Array(din * h), b1: new Float64Array(h), W2: new Float64Array(h), b2: new Float64Array(1) }; },
      back: function (x, fw, go, Gr) { var gx = new Float64Array(din); for (var b = 0; b < h; b++) { Gr.W2[b] += fw.hh[b] * go; var gh = go * p.W2[b] * (1 - fw.hh[b] * fw.hh[b]); Gr.b1[b] += gh; for (var a = 0; a < din; a++) { Gr.W1[a * h + b] += x[a] * gh; gx[a] += p.W1[a * h + b] * gh; } } Gr.b2[0] += go; return gx; },
      step: function (Gr, lr) { st++; var c1 = 1 - Math.pow(0.5, st), c2 = 1 - Math.pow(0.999, st); for (var kk in p) for (var q = 0; q < p[kk].length; q++) { m[kk][q] = 0.5 * m[kk][q] + 0.5 * Gr[kk][q]; v[kk][q] = 0.999 * v[kk][q] + 0.001 * Gr[kk][q] * Gr[kk][q]; p[kk][q] -= lr * (m[kk][q] / c1) / (Math.sqrt(v[kk][q] / c2) + 1e-8); } } }; }
  function initGan() {
    var k = K.cv("gnCv"); if (!k) return; var sig = function (z) { return 1 / (1 + Math.exp(-z)); }, toHz = function (x) { return 262 + 30 * x; };
    var rr = K.mulberry(3), real = function () { return rr() < 0.5 ? -1 + 0.25 * K.gauss(rr) : 1.2 + 0.3 * K.gauss(rr); }, REAL = []; for (var i = 0; i < 4000; i++) REAL.push(real());
    var Gn, Dn, rz, step, raf = 0, lastD = 0, lastG = 0;
    function reset() { cancelAnimationFrame(raf); Gn = tiny(1, 16, 1); Dn = tiny(1, 24, 2); rz = K.mulberry(9); step = 0; draw(); }
    function train1() { var B = 64, GD = Dn.G(), ld = 0, lg = 0, i;
      for (i = 0; i < B; i++) { var xr = [real()], fr = Dn.f(xr), pr = sig(fr.o); Dn.back(xr, fr, (pr - 1) / B, GD); var z = [K.gauss(rz)], xf = [Gn.f(z).o], ff = Dn.f(xf), pf = sig(ff.o); Dn.back(xf, ff, pf / B, GD); ld -= (Math.log(pr + 1e-9) + Math.log(1 - pf + 1e-9)) / B; }
      Dn.step(GD, 0.002); var GG = Gn.G(), GD2 = Dn.G();
      for (i = 0; i < B; i++) { var z2 = [K.gauss(rz)], fg = Gn.f(z2), xf2 = [fg.o], ff2 = Dn.f(xf2), p2 = sig(ff2.o), gx = Dn.back(xf2, ff2, (p2 - 1) / B, GD2); Gn.back(z2, fg, gx[0], GG); lg -= Math.log(p2 + 1e-9) / B; }
      Gn.step(GG, 0.002); step++; lastD = 0.9 * lastD + 0.1 * ld; lastG = 0.9 * lastG + 0.1 * lg; if (step === 1) { lastD = ld; lastG = lg; } }
    function draw() { K.clear(k); var x0 = 50, W = k.w - 70, y0 = 20, H = k.h - 56, lo = -2.6, hi = 2.8, B = 60, px = function (x) { return x0 + W * (x - lo) / (hi - lo); };
      var hist = function (arr) { var h = new Array(B).fill(0); arr.forEach(function (x) { var b = Math.floor((x - lo) / (hi - lo) * B); if (b >= 0 && b < B) h[b]++; }); return h.map(function (c) { return c / arr.length; }); };
      var fake = []; var rz2 = K.mulberry(123); for (var i = 0; i < 2000; i++) fake.push(Gn.f([K.gauss(rz2)]).o);
      var hr = hist(REAL), hf = hist(fake), top = Math.max(Math.max.apply(null, hr), Math.max.apply(null, hf)) * 1.1, bw = W / B;
      hr.forEach(function (v, b) { k.g.fillStyle = "#dee2e6"; k.g.fillRect(x0 + b * bw, y0 + H * (1 - v / top), bw - 1, H * v / top); });
      hf.forEach(function (v, b) { k.g.fillStyle = "rgba(51,154,240,.55)"; k.g.fillRect(x0 + b * bw + bw * 0.2, y0 + H * (1 - v / top), bw * 0.6, H * v / top); });
      var xs = [], ys = []; for (var x = lo; x <= hi; x += 0.05) { xs.push(px(x)); ys.push(y0 + H * (1 - sig(Dn.f([x]).o))); } K.line(k, xs, ys, C.amber, 2); K.hline(k, x0, y0 + H * 0.5, x0 + W, y0 + H * 0.5, "#ffd8a8"); K.txt(k, "D = 0.5", x0 + W, y0 + H * 0.5 - 4, C.amber, 11, "right");
      K.hline(k, x0, y0 + H, x0 + W, y0 + H, C.muted); [200, 220, 240, 260, 280, 300, 320].forEach(function (hz) { K.txt(k, hz + "Hz", px((hz - 262) / 30), y0 + H + 14, C.muted, 11, "center"); });
      var left = fake.filter(function (v) { return v < 0.1; }).length / fake.length, mid = fake.filter(function (v) { return v > -0.4 && v < 0.6; }).length / fake.length, dr = 0; for (i = 0; i < 200; i++) dr += sig(Dn.f([REAL[i]]).o) / 200;
      $("#gnOut").innerHTML = "걸음 <b>" + step + "</b> · 판별자 손실 " + fmt(lastD, 2) + " (균형값 2 ln 2 ≈ 1.39) · 생성자 손실 " + fmt(lastG, 2) + " · 진짜에 대한 D 평균 " + fmt(dr, 2) +
        "<br>생성한 높이: 낮은 봉우리 쪽(255Hz 아래) <b>" + Math.round(left * 100) + "%</b> · 높은 쪽 " + Math.round((1 - left) * 100) + "% (진짜는 50 : 50) · 두 봉우리 사이(250~280Hz) " + Math.round(mid * 100) + "%"; return fake; }
    $("#gnRun").addEventListener("click", function () { cancelAnimationFrame(raf); var end = step + 3000;
      if (K.REDUCED) { while (step < end) train1(); draw(); return; }
      (function go() { for (var q = 0; q < 60 && step < end; q++) train1(); draw(); if (step < end) raf = requestAnimationFrame(go); })(); });
    $("#gnReset").addEventListener("click", reset);
    $("#gnPlay").addEventListener("click", function () { var rz3 = K.mulberry(55 + step), u = [], keys = [], t = 0;
      for (var i = 0; i < 8; i++) { var hz = toHz(Gn.f([K.gauss(rz3)]).o), m = hz / V4.haru.f0; u.push(["a", 0.22, i]); keys.push([t + 0.01, m], [t + 0.21, m]); t += 0.22; u.push(["_", 0.08, i]); keys.push([t + 0.04, m]); t += 0.08; }
      var v = clone(V4.haru, { speed: 1, range: 0.2 }); K.play(K.synthUnits(u, keys, v, SR, { seed: 4 }).y, SR); });
    reset();
  }

  /* ---------- 단계 6: 주기 판별자의 접은 그림 ---------- */
  function initMpd() {
    var k = K.cv("mpCv"); if (!k) return; var s = vowel(clone(V4.sia, { f0: SR / 70, breath: 0.02 }), 0.5, SR, 5), x = body(s).subarray(800, 800 + 4200), p = 11;
    function draw() { var P = p === "pitch" ? 70 : p === "pitch1" ? 73 : +p, T = Math.floor(x.length / P), cols = [], mx = 0, i, r;
      for (i = 0; i < x.length; i++) mx = Math.max(mx, Math.abs(x[i]));
      for (i = 0; i < T; i++) { var col = new Float64Array(P); for (r = 0; r < P; r++) col[r] = 0.5 + 0.5 * x[i * P + r] / mx; cols.push(col); }
      K.clear(k); var x0 = 40, W = k.w - 60, y0 = 10, H = k.h - 40; K.heat(k, cols, x0, y0, W, H, 0, 1);
      K.txt(k, "0", x0 - 6, y0 + H, C.muted, 10, "right"); K.txt(k, (P - 1) + "", x0 - 6, y0 + 10, C.muted, 10, "right"); K.txt(k, T + "묶음 →", x0 + W, y0 + H + 16, C.muted, 11, "right");
      var num = 0, den = 0, m = 0; for (i = 0; i < x.length; i++) m += x[i] / x.length; for (i = 0; i + P < x.length; i++) num += (x[i] - m) * (x[i + P] - m); for (i = 0; i < x.length; i++) den += (x[i] - m) * (x[i] - m);
      $("#mpOut").innerHTML = "p = <b>" + P + "</b> → 그림 " + P + " × " + T + " · 이웃 묶음끼리의 닮음(같은 자리 표본의 상관) <b>" + fmt(num / den, 2) + "</b>" + (P === 70 ? " · 펄스 간격과 정확히 맞아 가로줄이 곧음" : P === 73 ? " · 3칸 어긋나 줄이 기욺" : " · 펄스 간격(70)과 맞지 않음"); }
    btnGroup("[data-mp]", function (b) { p = b.getAttribute("data-mp"); draw(); });
    draw();
  }

  /* ---------- 단계 7: 목소리 공간 ---------- */
  var AX = [["f0", 150, 350, true], ["range", 0.05, 0.35], ["scale", 0.85, 1.15], ["tilt", 0.6, 1.4], ["breath", 0, 0.4], ["breathAlpha", 0, 2], ["speed", 0.8, 1.25]];
  function toZ(v) { return AX.map(function (a) { var x = v[a[0]]; return a[3] ? (Math.log(x) - Math.log(a[1])) / (Math.log(a[2]) - Math.log(a[1])) : (x - a[1]) / (a[2] - a[1]); }); }
  function fromZ(z, base) { var v = clone(base); AX.forEach(function (a, i) { v[a[0]] = a[3] ? Math.exp(Math.log(a[1]) + z[i] * (Math.log(a[2]) - Math.log(a[1]))) : a[1] + z[i] * (a[2] - a[1]); }); return v; }
  function zdist(a, b) { var s = 0; for (var i = 0; i < a.length; i++) { var d = (a[i] - b[i]) / 0.15; s += d * d; } return Math.sqrt(s / a.length); }
  K.voiceZ = toZ; K.voiceDist = zdist;
  function initVs() {
    var k = K.cv("vsCv"); if (!k) return; var pair = ["haru", "moa"], sl = $("#vsT"), mixV = null, newV = null, newInfo = "", LINE = "소리를 듣는 기계, 소리를 만드는 기계.";
    function mix() { var t = +sl.value, a = toZ(V4[pair[0]]), b = toZ(V4[pair[1]]), z = a.map(function (v, i) { return (1 - t) * v + t * b[i]; }); var v = fromZ(z, V4[t < 0.5 ? pair[0] : pair[1]]); v.name = "섞은 목소리"; v.col = "#495057"; return v; }
    function draw() { var t = +sl.value; $("#vsTo").textContent = fmt(t, 1); mixV = mix(); K.clear(k);
      var x0 = 70, W = k.w - 100, y0 = 20, H = k.h - 60, px = function (f) { return x0 + W * (Math.log(f) - Math.log(150)) / (Math.log(350) - Math.log(150)); }, py = function (s) { return y0 + H * (1.15 - s) / 0.3; };
      [150, 200, 250, 300, 350].forEach(function (f) { K.hline(k, px(f), y0, px(f), y0 + H); K.txt(k, f + "Hz", px(f), y0 + H + 14, C.muted, 11, "center"); });
      [0.9, 1.0, 1.1].forEach(function (s) { K.hline(k, x0, py(s), x0 + W, py(s)); K.txt(k, fmt(s, 2), x0 - 6, py(s) + 4, C.muted, 10, "right"); });
      K.txt(k, "↑ 포먼트 배율 큼(몸집 작음)", x0, y0 - 6, C.muted, 11);
      var A = V4[pair[0]], B = V4[pair[1]]; k.g.setLineDash([4, 4]); K.hline(k, px(A.f0), py(A.scale), px(B.f0), py(B.scale), "#adb5bd", 1.5); k.g.setLineDash([]);
      ["haru", "sia", "moa"].forEach(function (w) { var v = V4[w]; K.dot(k, px(v.f0), py(v.scale), 8 + v.breath * 40, v.col); K.txt(k, v.name, px(v.f0), py(v.scale) - 14 - v.breath * 40, v.col, 13, "center"); });
      K.dot(k, px(mixV.f0), py(mixV.scale), 6 + mixV.breath * 40, "#495057"); K.txt(k, "t = " + fmt(t, 1), px(mixV.f0) + 12, py(mixV.scale) + 18, "#495057", 12);
      if (newV) { K.dot(k, px(newV.f0), py(newV.scale), 7 + newV.breath * 40, C.amber); K.txt(k, "넷째", px(newV.f0), py(newV.scale) - 12 - newV.breath * 40, C.amber, 13, "center"); }
      var zm = toZ(mixV), dists = ["haru", "sia", "moa"].map(function (w) { return V4[w].name + " " + fmt(zdist(zm, toZ(V4[w])), 2); });
      $("#vsOut").innerHTML = "섞은 목소리(t = " + fmt(t, 1) + "): 높이 <b>" + fmt(mixV.f0, 1) + "Hz</b> · 높낮이 폭 " + fmt(mixV.range, 2) + " · 몸집 " + fmt(mixV.scale, 3) + " · 숨 " + fmt(mixV.breath, 2) + " · 빠르기 " + fmt(mixV.speed, 2) + "<br>표준화 거리: " + dists.join(" · ") + (newInfo ? "<br>" + newInfo : ""); }
    btnGroup("[data-vp]", function (b) { pair = b.getAttribute("data-vp").split("-"); draw(); });
    sl.addEventListener("input", draw);
    $("#vsPlay").addEventListener("click", function () { K.play(K.speak(LINE, mixV, { seed: 12 }).y, SR); });
    var nseed = 1;
    $("#vsNew").addEventListener("click", function () { var r = K.mulberry(1000 + nseed++), tries = 0, z, md;
      do { tries++; z = AX.map(function () { return 0.1 + 0.8 * r(); }); md = Math.min.apply(null, ["haru", "sia", "moa"].map(function (w) { return zdist(z, toZ(V4[w])); })); } while (md < 1.5 && tries < 500);
      newV = fromZ(z, V4.sia); newV.ending = r() < 0.5 ? "clear" : "soft"; newV.name = "넷째";
      newInfo = "넷째 목소리: " + tries + "번째 뽑기에서 받아들임 · 가장 가까운 캐릭터와의 거리 <b>" + fmt(md, 2) + "</b> · 높이 " + Math.round(newV.f0) + "Hz, 몸집 " + fmt(newV.scale, 2) + ", 숨 " + fmt(newV.breath, 2) + ", 빠르기 " + fmt(newV.speed, 2); draw(); });
    $("#vsNewPlay").addEventListener("click", function () { if (!newV) $("#vsNew").click(); K.play(K.speak(LINE, newV, { seed: 13 }).y, SR); });
    draw();
    var names = { haru: "하루", sia: "시아", moa: "모아" }; ["haru", "sia", "moa"].forEach(function (w) { var best = null, bd = 1e9; ["haru", "sia", "moa"].forEach(function (o) { if (o === w) return; var d = zdist(toZ(V4[w]), toZ(V4[o])); if (d < bd) { bd = d; best = o; } });
      var el = $("#vd" + w[0].toUpperCase() + w.slice(1)); if (el) el.textContent = names[best] + " (" + fmt(bd, 2) + ")"; });
  }

  /* ---------- 단계 8: 화자 유사도 ---------- */
  function feats(y) { var n = 400, hop = 160, nfft = 512, bank = K.melBank(40, nfft, SR), win = K.window("hann", n), rows = [], es = [], f0s = [], i;
    for (var s = 0; s + n <= y.length; s += hop) { var m = K.magSpec(y, s, n, win, nfft), e = 0; for (i = 0; i < m.length; i++) e += m[i] * m[i]; es.push(10 * Math.log10(e + 1e-10));
      rows.push(K.dct(K.applyMel(m, bank).map(function (p) { return 10 * Math.log10(p + 1e-10); }), 13).slice(1)); }
    var mx = Math.max.apply(null, es), mean = new Array(12).fill(0), cnt = 0;
    rows.forEach(function (r, t) { if (es[t] < mx - 25) return; cnt++; r.forEach(function (v, j) { mean[j] += v; });
      var a = autoF0(y.subarray(t * hop, t * hop + 640), SR, 120, 420); if (a.r > 0.5) f0s.push(Math.log(a.f0)); });
    mean = mean.map(function (v) { return v / cnt; }); var fm = f0s.reduce(function (a, b) { return a + b; }, 0) / f0s.length, fsd = Math.sqrt(f0s.reduce(function (a, b) { return a + (b - fm) * (b - fm); }, 0) / f0s.length);
    return mean.concat([fm, fsd]); }
  function initSv() {
    var k = K.cv("svCv"); if (!k) return; var SENT = ["오늘은 날씨가 맑아요. 바람이 불어서 시원하네요.", "소리를 숫자로 바꿔 볼까요? 파형을 그리고 주파수를 봐요.", "모두 함께 노래해요. 높은 음도 낮은 음도 괜찮아요."], items = [], withMix = false;
    function build() { items = []; ["haru", "sia", "moa"].forEach(function (w) { SENT.forEach(function (t, j) { items.push({ who: w, j: j, label: V4[w].name + (j + 1), col: V4[w].col, f: feats(K.speak(t, w, { seed: 20 + j }).y) }); }); });
      if (withMix) { var a = toZ(V4.haru), b = toZ(V4.moa), v = fromZ(a.map(function (x, i) { return 0.5 * x + 0.5 * b[i]; }), V4.haru); items.push({ who: "mix", label: "섞음", col: "#495057", f: feats(K.speak(SENT[1], v, { seed: 30 }).y) }); } }
    function draw() { var n = items.length, D = items[0].f.length, mu = new Array(D).fill(0), sd = new Array(D).fill(0), i, j;
      items.forEach(function (it) { it.f.forEach(function (v, d) { mu[d] += v / n; }); }); items.forEach(function (it) { it.f.forEach(function (v, d) { sd[d] += (v - mu[d]) * (v - mu[d]) / n; }); }); sd = sd.map(function (v) { return Math.sqrt(v) || 1; });
      var Z = items.map(function (it) { return it.f.map(function (v, d) { return (v - mu[d]) / sd[d]; }); });
      var cos = function (a, b) { var s = 0, na = 0, nb = 0; for (var q = 0; q < a.length; q++) { s += a[q] * b[q]; na += a[q] * a[q]; nb += b[q] * b[q]; } return s / Math.sqrt(na * nb); };
      var S = Z.map(function (a) { return Z.map(function (b) { return cos(a, b); }); });
      K.clear(k); var x0 = 80, y0 = 30, cell = Math.min((k.w - x0 - 20) / n, (k.h - y0 - 10) / n);
      for (i = 0; i < n; i++) { K.txt(k, items[i].label, x0 - 6, y0 + cell * (i + 0.5) + 4, items[i].col, 12, "right"); K.txt(k, items[i].label, x0 + cell * (i + 0.5), y0 - 8, items[i].col, 12, "center");
        for (j = 0; j < n; j++) { var v = S[i][j], rgb = K.colormap((v + 1) / 2); k.g.fillStyle = "rgb(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ")"; k.g.fillRect(x0 + cell * j, y0 + cell * i, cell - 1, cell - 1);
          K.txt(k, fmt(v, 2), x0 + cell * (j + 0.5), y0 + cell * (i + 0.5) + 4, v > 0.3 ? "#1b2330" : "#fff", 11, "center"); } }
      var same = [], diff = [], mixs = {}; for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { var a = items[i], b = items[j]; if (a.who === "mix" || b.who === "mix") { var o = a.who === "mix" ? b : a; (mixs[o.who] = mixs[o.who] || []).push(S[i][j]); continue; } (a.who === b.who ? same : diff).push(S[i][j]); }
      var avg = function (arr) { return arr.reduce(function (u, w) { return u + w; }, 0) / arr.length; };
      $("#svOut").innerHTML = "같은 캐릭터끼리 평균 <b>" + fmt(avg(same), 2) + "</b>(가장 낮은 칸 " + fmt(Math.min.apply(null, same), 2) + ") · 다른 캐릭터끼리 평균 <b>" + fmt(avg(diff), 2) + "</b>(가장 높은 칸 " + fmt(Math.max.apply(null, diff), 2) + ")" +
        (Math.min.apply(null, same) > Math.max.apply(null, diff) ? " · 두 무리가 겹치지 않음" : " · 두 무리가 겹침") +
        (withMix ? "<br>섞은 목소리와의 평균 유사도: 하루 " + fmt(avg(mixs.haru), 2) + " · 시아 " + fmt(avg(mixs.sia), 2) + " · 모아 " + fmt(avg(mixs.moa), 2) : "") +
        "<br>특징: MFCC 12개 평균 + 높이(로그) 평균·흔들림 = 14칸, 발화 " + n + "개의 평균을 빼고 축마다 표준편차로 나눈 뒤 비교"; }
    function run() { $("#svOut").textContent = "합성하고 비교하는 중…"; setTimeout(function () { build(); draw(); }, 20); }
    $("#svRun").addEventListener("click", function () { withMix = false; run(); });
    $("#svMix").addEventListener("click", function () { withMix = true; run(); });
    K.clear(k); K.txt(k, "단추를 누르면 표가 나타납니다.", 80, 60, C.muted, 14);
  }

  function boot() { initMu(); initLp(); initDc(); initAr(); initGan(); initMpd(); initVs(); initSv(); K.initQuiz(); $$(".clip").forEach(K.initClip); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
