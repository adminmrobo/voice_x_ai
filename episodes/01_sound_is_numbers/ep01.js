/* 1회차 · 소리는 숫자다 — 실험 패널 스크립트 (assets/js/voice-kit.js 사용) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, TAU = K.TAU, fmt = K.fmt;
  var SR = 16000;
  var V = K.saa(SR, 220, 1, 1);           // 페이지 안에서 다시 만든 16kHz '사아'
  var X = V.data, MS = V.marks;

  function frames(x, n, hop) { var out = []; for (var s = 0; s + n <= x.length; s += hop) out.push(s); return out; }
  function rms(x, s, n) { var e = 0; for (var i = 0; i < n; i++) { var v = x[s + i] || 0; e += v * v; } return Math.sqrt(e / n); }
  function zcr(x, s, n) { var c = 0; for (var i = 1; i < n; i++) if ((x[s + i] >= 0) !== (x[s + i - 1] >= 0)) c++; return c / (n - 1); }
  function acPeak(x, s, n, lo, hi) {
    var r0 = 0, i; for (i = 0; i < n; i++) r0 += x[s + i] * x[s + i];
    if (r0 < 1e-9) return { lag: 0, r: 0 };
    var best = 0, bl = 0;
    for (var L = lo; L <= hi; L++) { var r = 0; for (i = 0; i + L < n; i++) r += x[s + i] * x[s + i + L]; r /= r0; if (r > best) { best = r; bl = L; } }
    return { lag: bl, r: best };
  }
  function logMel(x, nMel, useLog) {
    var n = 400, hop = 160, st = K.stft(x, n, hop, "hann", 512), bank = K.melBank(nMel || 80, 512, SR);
    return st.cols.map(function (m) { return K.applyMel(m, bank).map(function (p) { return useLog === false ? p : 10 * Math.log10(p + 1e-10); }); });
  }
  function range(cols) { var hi = -1e9; cols.forEach(function (c) { c.forEach(function (v) { if (v > hi) hi = v; }); }); return hi; }

  /* ---------- 전처리 사다리 ---------- */
  function initLadder() {
    var svg = $("#ladderSvg"); if (!svg) return;
    var NS = "http://www.w3.org/2000/svg";
    function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; }
    var rungs = ["① 파형 들여다보기", "② 표본화·리샘플링 (16k / 22.05k)", "③ 정리: 치우침·크기·무음·클리핑", "④ 프리엠퍼시스", "⑤ 프레이밍·창 함수 (25ms / 10ms)", "⑥ STFT → 스펙트로그램", "⑦ 멜 필터 80개 + 로그 = 로그 멜", "⑧ 고전 특징: MFCC·F0·영교차율", "⑨ 증강: 잡음·속도·가리기"];
    el("rect", { x: 230, y: 8, width: 440, height: 34, rx: 8, fill: C.soft });
    var t = el("text", { x: 450, y: 30, "text-anchor": "middle", "font-size": 15, fill: C.navy, "font-family": K.FONT }); t.textContent = "마이크로 들어온 공기 떨림";
    rungs.forEach(function (r, i) {
      var y = 52 + i * 50, key = i === 6;
      var g = el("g", { tabindex: 0, role: "link", "aria-label": r, style: "cursor:pointer" });
      el("rect", { x: 230, y: y, width: 440, height: 40, rx: 10, fill: key ? C.navy : "#fff", stroke: C.navy, "stroke-width": key ? 3 : 1.5 }, g);
      var tx = el("text", { x: 250, y: y + 26, "font-size": 15, fill: key ? "#fff" : C.navy, "font-family": K.FONT }, g); tx.textContent = r;
      var go = function () { location.hash = "#s" + (i + 1); };
      g.addEventListener("click", go); g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    });
    // 양쪽 화살표
    el("line", { x1: 180, y1: 40, x2: 180, y2: 490, stroke: C.c1, "stroke-width": 4, "marker-end": "url(#ah1)" });
    el("line", { x1: 720, y1: 490, x2: 720, y2: 40, stroke: C.c2, "stroke-width": 4, "marker-end": "url(#ah2)" });
    var defs = el("defs", {});
    [["ah1", C.c1], ["ah2", C.c2]].forEach(function (a) { var m = el("marker", { id: a[0], markerWidth: 10, markerHeight: 10, refX: 5, refY: 5, orient: "auto" }, defs); el("path", { d: "M0,0 L10,5 L0,10 z", fill: a[1] }, m); });
    [["인식", "정보를 줄이며", "내려간다", 60, C.c1], ["생성", "같은 칸을 밟아", "올라온다", 745, C.c2]].forEach(function (a) {
      var y = 220; [a[0], a[1], a[2]].forEach(function (s, j) { var tt = el("text", { x: a[3], y: y + j * 24, "font-size": j ? 14 : 20, "font-weight": j ? 400 : 700, fill: a[4], "font-family": K.FONT }); tt.textContent = s; });
    });
    var b = el("text", { x: 450, y: 512, "text-anchor": "middle", "font-size": 13, fill: C.muted, "font-family": K.FONT }); b.textContent = "⑦ 로그 멜: Whisper가 읽고 Tacotron이 쓰는 그림";
  }

  /* ---------- 단계 1: 파형 확대경 ---------- */
  function initWave() {
    var k = K.cv("wvCv"); if (!k) return;
    var zoom = "a";
    function start() { return zoom === "s" ? MS.s[0] + 800 : zoom === "a" ? MS.a[0] + 2400 : 1000; }
    function draw() {
      K.clear(k); var s = start(), n = 320;
      K.txt(k, "전체 '사아' (1.18초)", 8, 16, C.navy, 12);
      K.wave(k, X, 20, 24, k.w - 40, 90, "#9fb3c8");
      [["침묵", 0, MS.s[0]], ["ㅅ", MS.s[0], MS.s[1]], ["아", MS.a[0], MS.a[1]], ["침묵", MS.a[1], X.length]].forEach(function (p) {
        K.txt(k, p[0], 20 + (k.w - 40) * (p[1] + p[2]) / 2 / X.length, 128, C.muted, 12, "center");
      });
      var bx = 20 + (k.w - 40) * s / X.length;
      k.g.strokeStyle = C.amber; k.g.lineWidth = 2; k.g.strokeRect(bx - 2, 22, Math.max(4, (k.w - 40) * n / X.length) + 4, 94);
      K.txt(k, "확대: 20ms = 320개 숫자", 8, 152, C.amber, 12);
      K.hline(k, 20, 245, k.w - 20, 245);
      var peak = 0; for (var i = 0; i < n; i++) peak = Math.max(peak, Math.abs(X[s + i]));
      K.wave(k, X, 20, 165, k.w - 40, 160, C.navy, s, s + n, peak > 0.02 ? 0.9 / peak : 30);
      for (var ms = 0; ms <= 20; ms += 5) K.txt(k, ms + "ms", 20 + (k.w - 40) * ms / 20, k.h - 2, C.muted, 11, "center");
      var z = zcr(X, s, n), ac = acPeak(X, s, n, 40, 160), e = 20 * Math.log10(rms(X, s, n) + 1e-9);
      var msg = "크기 " + fmt(e, 0) + "dB · 0을 가로지르는 비율 " + fmt(z, 2) + " · ";
      msg += ac.r > 0.5 ? "<b>" + fmt(ac.lag / SR * 1000, 2) + "ms마다 되풀이</b>(약 " + fmt(SR / ac.lag, 0) + "Hz)" : "<b>되풀이 없음</b>(자기상관 최고 " + fmt(ac.r, 2) + ")";
      if (zoom === "sil") msg += " · 거의 0이라 확대해도 평평합니다.";
      $("#wvOut").innerHTML = msg;
    }
    $$("[data-zoom]").forEach(function (b) { b.addEventListener("click", function () { zoom = b.dataset.zoom; $$("[data-zoom]").forEach(function (o) { o.classList.toggle("on", o === b); }); draw(); }); });
    $("#wvPlay").addEventListener("click", function () { K.play(X, SR, 0.6); });
    draw();
  }

  /* ---------- 단계 2: 표본화·양자화 ---------- */
  function initSampling() {
    var k = K.cv("smpCv"); if (!k) return;
    var F = $("#smpF"), S = $("#smpS"), B = $("#smpB");
    function quant(v, bits) { var L = Math.pow(2, bits - 1); return Math.round(v * L) / L; }
    function draw() {
      var f = +F.value, fs = +S.value, bits = +B.value, T = 0.0015; K.clear(k);
      $("#smpFo").textContent = f + "Hz"; $("#smpSo").textContent = fs + "Hz"; $("#smpBo").textContent = bits + "비트";
      var x0 = 40, x1 = k.w - 20, mid = 105, A = 80, xs = [], ys = [];
      K.hline(k, x0, mid, x1, mid);
      for (var i = 0; i <= 1200; i++) { var t = i / 1200 * T; xs.push(x0 + (x1 - x0) * i / 1200); ys.push(mid - A * Math.sin(TAU * f * t)); }
      k.g.globalAlpha = 0.45; K.line(k, xs, ys, "#7a8a9a", 1.2); k.g.globalAlpha = 1;
      var fa = Math.abs(f - Math.round(f / fs) * fs), alias = f > fs / 2;
      if (alias) { xs = []; ys = []; for (i = 0; i <= 600; i++) { var t2 = i / 600 * T; xs.push(x0 + (x1 - x0) * i / 600); ys.push(mid - A * Math.sin(TAU * fa * t2) * (Math.round(f / fs) * fs > f ? -1 : 1)); } K.line(k, xs, ys, C.amber, 2.5); }
      for (var n = 0; n / fs <= T; n++) { var tt = n / fs; K.dot(k, x0 + (x1 - x0) * tt / T, mid - A * Math.sin(TAU * f * tt), 5, C.navy); }
      K.txt(k, "회색: 원래 " + f + "Hz · 남색 점: 1초에 " + fs + "번 잰 값" + (alias ? " · 주황: 점만 보면 보이는 " + fmt(fa, 0) + "Hz" : ""), x0, 14, C.muted, 12);
      K.txt(k, "1.5ms", x1, 200, C.muted, 11, "right");
      // 아래: 양자화
      var s0 = MS.a[0] + 3000, m = 80, base = 300, AA = 70; K.hline(k, x0, base, x1, base);
      var pk = 0; for (i = 0; i < m; i++) pk = Math.max(pk, Math.abs(X[s0 + i]));
      xs = []; ys = []; var qx = [], qy = [], err = 0, sig = 0;
      for (i = 0; i < m; i++) { var v = X[s0 + i] / pk * 0.95, q = quant(v, bits), px = x0 + (x1 - x0) * i / (m - 1);
        xs.push(px); ys.push(base - v * AA); qx.push(px); qy.push(base - q * AA); if (i < m - 1) { qx.push(x0 + (x1 - x0) * (i + 1) / (m - 1)); qy.push(base - q * AA); } err += (v - q) * (v - q); sig += v * v; }
      k.g.globalAlpha = 0.5; K.line(k, xs, ys, "#7a8a9a", 1.2); k.g.globalAlpha = 1; K.line(k, qx, qy, C.teal, 2);
      K.txt(k, "'아' 5ms를 " + bits + "비트(" + Math.pow(2, bits) + "칸) 눈금으로 잰 계단", x0, 222, C.teal, 12);
      var snr = 10 * Math.log10(sig / Math.max(err, 1e-12));
      $("#smpOut").innerHTML = "나이퀴스트 주파수 <b>" + fs / 2 + "Hz</b>. " + (alias ? f + "Hz는 담기지 않고 <b>" + fmt(fa, 0) + "Hz로 둔갑</b>합니다. 녹음 전에 " + fs / 2 + "Hz 위를 걸러야 합니다." : f + "Hz는 나이퀴스트보다 낮아 그대로 담깁니다.") +
        "<br>양자화: " + bits + "비트 → 이 조각의 신호 대 잡음 약 <b>" + fmt(snr, 0) + "dB</b> (어림값 6 × " + bits + " ≈ " + 6 * bits + "dB)";
    }
    [F, S, B].forEach(function (e) { e.addEventListener("input", draw); });
    $("#smpPlay").addEventListener("click", function () { var b = +B.value, y = new Float32Array(X.length), L = Math.pow(2, b - 1); for (var i = 0; i < X.length; i++) y[i] = Math.round(X[i] * 0.95 * L) / L; K.play(y, SR, 0.6); });
    draw();
  }

  /* ---------- 단계 3: 정리 ---------- */
  function initClean() {
    var k = K.cv("clnCv"); if (!k) return;
    var r = K.mulberry(9), dirty = new Float32Array(X.length + 4000), st = { dc: false, norm: false, vad: false };
    for (var i = 0; i < dirty.length; i++) { var v = (X[i - 2000] || 0) * 1.25 + 0.12 + K.gauss(r) * 0.003; dirty[i] = Math.max(-1, Math.min(1, v)); }
    var clipped = []; for (i = 0; i < dirty.length; i++) if (Math.abs(dirty[i]) >= 0.999) clipped.push(i);
    var T = $("#clnT");
    function process() {
      var y = Float32Array.from(dirty), off = 0, m = 0, i;
      if (st.dc) { for (i = 0; i < y.length; i++) m += y[i]; m /= y.length; for (i = 0; i < y.length; i++) y[i] -= m; }
      if (st.norm) { var pk = 0; for (i = 0; i < y.length; i++) pk = Math.max(pk, Math.abs(y[i])); for (i = 0; i < y.length; i++) y[i] *= 0.9 / pk; }
      if (st.vad) {
        var n = 320, es = [], mx = -1e9; for (var s = 0; s + n <= y.length; s += n) { var e = 20 * Math.log10(rms(y, s, n) + 1e-9); es.push(e); mx = Math.max(mx, e); }
        var th = mx + (+T.value), a = 0, b = es.length - 1; while (a < es.length && es[a] < th) a++; while (b > a && es[b] < th) b--;
        off = a * n; y = y.slice(a * n, (b + 1) * n);
      }
      return { y: y, off: off };
    }
    function draw() {
      $("#clnTo").textContent = T.value + "dB";
      var p = process(), y = p.y; K.clear(k);
      var x0 = 20, x1 = k.w - 20, mid = 150, H = 110;
      K.hline(k, x0, mid, x1, mid, C.muted); K.hline(k, x0, mid - H, x1, mid - H, "#f1c0c0"); K.hline(k, x0, mid + H, x1, mid + H, "#f1c0c0");
      K.txt(k, "+1", x0, mid - H - 4, C.red, 11); K.txt(k, "−1", x0, mid + H + 14, C.red, 11);
      K.wave(k, y, x0, mid - H, x1 - x0, 2 * H, C.navy);
      var mean = 0; for (var i = 0; i < y.length; i++) mean += y[i]; mean /= y.length;
      k.g.setLineDash([6, 4]); K.hline(k, x0, mid - mean * H, x1, mid - mean * H, C.amber, 1.5); k.g.setLineDash([]);
      K.txt(k, "평균 " + fmt(mean, 3), x1, mid - mean * H - 6, C.amber, 12, "right");
      var cnt = 0; k.g.fillStyle = C.red;
      clipped.forEach(function (ci) { var j = ci - p.off; if (j >= 0 && j < y.length) { cnt++; k.g.fillRect(x0 + (x1 - x0) * j / y.length, 6, 1.5, 12); } });
      K.txt(k, "▲ 빨간 표시: 위아래가 잘린(클리핑) 곳", x0 + 4, 32, C.red, 12);
      var pk = 0; for (i = 0; i < y.length; i++) pk = Math.max(pk, Math.abs(y[i]));
      $("#clnOut").innerHTML = "길이 " + fmt(y.length / SR, 2) + "초 · 평균(치우침) <b>" + fmt(mean, 3) + "</b> · 최대 진폭 " + fmt(pk, 2) + " · 클리핑 <b>" + cnt + "개</b>(" + fmt(cnt / y.length * 100, 1) + "%)" +
        (st.vad && y.length < (MS.a[1] - MS.s[0]) * 0.9 ? "<br>문턱이 높아 'ㅅ'까지 잘려 나갔습니다. 문턱을 낮춰 보세요." : "") + (st.norm && cnt ? "<br>크기를 맞춰도 잘린 곳은 평평한 그대로입니다." : "");
    }
    $$("[data-cln]").forEach(function (b) { b.addEventListener("click", function () { st[b.dataset.cln] = !st[b.dataset.cln]; b.classList.toggle("on", st[b.dataset.cln]); draw(); }); });
    T.addEventListener("input", draw);
    $("#clnPlay").addEventListener("click", function () { K.play(process().y, SR, 0.7); });
    draw();
  }

  /* ---------- 단계 4: 프리엠퍼시스 ---------- */
  function avgSpec(x, s, e) {
    var n = 512, win = K.window("hann", n), acc = new Float64Array(n / 2 + 1), c = 0;
    for (var p = s; p + n <= e; p += 256) { var m = K.magSpec(x, p, n, win, n); for (var i = 0; i < m.length; i++) acc[i] += m[i] * m[i]; c++; }
    for (var j = 0; j < acc.length; j++) acc[j] = 10 * Math.log10(acc[j] / c + 1e-12);
    return acc;
  }
  function preEmph(x, a) { var y = new Float32Array(x.length); y[0] = x[0]; for (var i = 1; i < x.length; i++) y[i] = x[i] - a * x[i - 1]; return y; }
  function initPre() {
    var k = K.cv("preCv"); if (!k) return;
    var A = $("#preA"), before = avgSpec(X, MS.a[0], MS.a[1]);
    function draw() {
      var a = +A.value, after = avgSpec(preEmph(X, a), MS.a[0], MS.a[1]); $("#preAo").textContent = fmt(a, 2); K.clear(k);
      var x0 = 50, x1 = k.w - 20, y0 = 14, y1 = k.h - 30, mb = Math.max.apply(null, before), ma = Math.max.apply(null, after);
      function Xf(i) { return x0 + (x1 - x0) * i / (before.length - 1); } function Y(d) { return y0 + (y1 - y0) * Math.min(1, -d / 80); }
      for (var d = 0; d >= -80; d -= 20) { K.hline(k, x0, Y(d), x1, Y(d)); K.txt(k, d + "dB", x0 - 6, Y(d) + 4, C.muted, 11, "right"); }
      for (var f = 0; f <= 8000; f += 1000) K.txt(k, f / 1000 + "k", Xf(f / 8000 * 256), k.h - 12, C.muted, 11, "center");
      var xs = [], yb = [], ya = []; for (var i = 0; i < before.length; i++) { xs.push(Xf(i)); yb.push(Y(before[i] - mb)); ya.push(Y(after[i] - ma)); }
      K.line(k, xs, yb, "#adb5bd", 2); K.line(k, xs, ya, C.teal, 2.2);
      K.txt(k, "Hz", x1, k.h - 12, C.muted, 11, "right");
      function at(arr, hz, m) { return arr[Math.round(hz / 8000 * 256)] - m; }
      var lowB = at(before, 220, mb), lowA = at(after, 220, ma), hiB = at(before, 4000, mb), hiA = at(after, 4000, ma);
      $("#preOut").innerHTML = "가장 센 곳을 0dB로 맞춰 비교: 220Hz 근처 " + fmt(lowB, 0) + " → <b>" + fmt(lowA, 0) + "dB</b>, 4kHz 근처 " + fmt(hiB, 0) + " → <b>" + fmt(hiA, 0) + "dB</b>. 저음과 고음의 차이가 " + fmt(lowB - hiB, 0) + "dB에서 " + fmt(lowA - hiA, 0) + "dB로 줄었습니다.";
    }
    A.addEventListener("input", draw);
    $("#prePlay").addEventListener("click", function () { K.play(K.normalize(preEmph(X, +A.value), 0.6), SR, 1); });
    draw();
  }

  /* ---------- 단계 5: 프레이밍과 창 ---------- */
  function initWin() {
    var k = K.cv("winCv"); if (!k) return;
    var type = "hann", pos = MS.a[0] - 4000, running = false, n = 400, hop = 160;
    var tone = new Float32Array(n); for (var i = 0; i < n; i++) tone[i] = Math.sin(TAU * 1030 * i / SR);
    function draw() {
      K.clear(k); var x0 = 20, x1 = k.w - 20;
      K.wave(k, X, x0, 20, x1 - x0, 100, "#9fb3c8");
      var bx = x0 + (x1 - x0) * pos / X.length, bw = (x1 - x0) * n / X.length;
      k.g.fillStyle = "rgba(232,89,12,.18)"; k.g.fillRect(bx, 16, bw, 108); k.g.strokeStyle = C.amber; k.g.lineWidth = 2; k.g.strokeRect(bx, 16, bw, 108);
      var w = K.window(type, n), wx = [], wy = []; for (i = 0; i < n; i += 4) { wx.push(bx + bw * i / n); wy.push(124 - w[i] * 100); } K.line(k, wx, wy, C.amber, 1.5);
      var fi = Math.floor(pos / hop); K.txt(k, "조각 " + (fi + 1) + " / " + frames(X, n, hop).length + " · 25ms 조각, 10ms씩 이동", x0, 12, C.navy, 12);
      // 아래: 스펙트럼
      var nfft = 8192, m = K.magSpec(tone, 0, n, w, nfft), mx = 0, tot = 0, out = 0, j;
      for (j = 0; j < m.length; j++) mx = Math.max(mx, m[j]);
      for (j = 0; j < m.length; j++) { var fj = j * SR / nfft, p = m[j] * m[j]; tot += p; if (Math.abs(fj - 1030) > 120) out += p; }
      var y0 = 160, y1 = k.h - 26, fmax = 3000, kmax = Math.round(fmax / SR * nfft);
      function Y(d) { return y0 + (y1 - y0) * Math.min(1, -d / 100); }
      for (var d = 0; d >= -100; d -= 25) { K.hline(k, x0 + 30, Y(d), x1, Y(d)); K.txt(k, d + "", x0 + 26, Y(d) + 4, C.muted, 11, "right"); }
      var xs = [], ys = []; for (j = 0; j <= kmax; j++) { xs.push(x0 + 30 + (x1 - x0 - 30) * j / kmax); ys.push(Y(K.db(m[j] / mx, 1e-6))); }
      K.line(k, xs, ys, type === "rect" ? C.red : C.teal, 1.8);
      for (var f = 0; f <= fmax; f += 500) K.txt(k, f + "Hz", x0 + 30 + (x1 - x0 - 30) * f / fmax, k.h - 8, C.muted, 11, "center");
      $("#winOut").innerHTML = ({ rect: "사각 창", hamming: "해밍 창", hann: "한 창" })[type] + ": 1,030Hz ± 120Hz 밖으로 새어 나간 힘 <b>" + fmt(out / tot * 100, 2) + "%</b>. 이 25ms 조각에는 1,030Hz가 딱 맞는 횟수로 들어가지 않아 끝이 끊깁니다.";
    }
    $$("[data-win]").forEach(function (b) { b.addEventListener("click", function () { type = b.dataset.win; $$("[data-win]").forEach(function (o) { o.classList.toggle("on", o === b); }); draw(); }); });
    $("#winRun").addEventListener("click", function () {
      if (running) return; running = true; pos = 0;
      if (K.REDUCED) { pos = MS.a[0]; running = false; draw(); return; }
      (function step() { pos += hop; if (pos + n > X.length) { pos = MS.a[0] - 4000; running = false; draw(); return; } draw(); setTimeout(function () { requestAnimationFrame(step); }, 40); })();
    });
    draw();
  }

  /* ---------- 단계 6: STFT ---------- */
  function tonesClicks() {
    var n = Math.floor(SR * 1.2), y = new Float32Array(n);
    for (var i = 0; i < n; i++) y[i] = 0.3 * Math.sin(TAU * 440 * i / SR) + 0.3 * Math.sin(TAU * 500 * i / SR);
    for (var c = 0.15; c < 1.2; c += 0.3) { var s = Math.floor(c * SR); for (i = 0; i < 24; i++) y[s + i] += (i % 2 ? -1 : 1) * 0.9 * (1 - i / 24); }
    return K.fade(y, SR, 20);
  }
  function initStft() {
    var k = K.cv("stftCv"); if (!k) return;
    var sig = "tones", sigs = { tones: tonesClicks(), saa: X }, Nms = $("#stftN"), reveal = 1, anim = false;
    function draw() {
      var ms = +Nms.value, n = Math.round(SR * ms / 1000), hop = 80, x = sigs[sig], nfft = K.pow2(Math.max(n * 2, 512));
      $("#stftNo").textContent = ms + "ms";
      var st = K.stft(x, n, hop, "hann", nfft), fmin = sig === "tones" ? 250 : 0, fmax = sig === "tones" ? 650 : 8000, kmin = Math.round(fmin / SR * nfft), kmax = Math.round(fmax / SR * nfft);
      var cols = st.cols.map(function (m) { var c = []; for (var j = kmin; j <= kmax; j++) c.push(K.db(m[j], 1e-5)); return c; });
      var hi = range(cols); K.clear(k);
      var x0 = 50, x1 = k.w - 20, top = 80, bot = k.h - 24;
      K.wave(k, x, x0, 6, x1 - x0, 60, "#9fb3c8");
      var show = Math.max(1, Math.floor(cols.length * reveal));
      K.heat(k, cols.slice(0, show), x0, top, (x1 - x0) * show / cols.length, bot - top, hi - 55, hi);
      if (reveal < 1) { var cx = x0 + (x1 - x0) * show / cols.length; k.g.strokeStyle = C.amber; k.g.lineWidth = 2; k.g.strokeRect(cx - (x1 - x0) * n / x.length, 4, (x1 - x0) * n / x.length, 64); K.hline(k, cx, 68, cx, bot, C.amber, 2); }
      for (var f = fmin; f <= fmax; f += (fmax - fmin) / 4) K.txt(k, f >= 1000 ? f / 1000 + "k" : f + "", x0 - 6, bot - (bot - top) * (f - fmin) / (fmax - fmin) + 4, C.muted, 11, "right");
      K.txt(k, "Hz", x0 - 6, top - 4, C.muted, 11, "right"); K.txt(k, "시간 →", x1, k.h - 6, C.muted, 11, "right");
      var df = SR / n, sep = 60 > 2 * df;
      $("#stftOut").innerHTML = "창 " + ms + "ms = " + n + "칸 → 주파수 칸 간격 Δf = 16,000 / " + n + " ≈ <b>" + fmt(df, 0) + "Hz</b>, 한 조각이 덮는 시간 <b>" + ms + "ms</b>." +
        (sig === "tones" ? (sep ? " 440Hz와 500Hz가 <b>두 줄로 갈립니다</b>." : " 440Hz와 500Hz가 <b>한 줄로 뭉칩니다</b>.") + (ms <= 15 ? " 딸깍은 <b>가는 세로줄</b>로 또렷합니다." : ms >= 60 ? " 딸깍은 <b>넓게 번집니다</b>." : "") : "");
    }
    $$("[data-sig]").forEach(function (b) { b.addEventListener("click", function () { sig = b.dataset.sig; $$("[data-sig]").forEach(function (o) { o.classList.toggle("on", o === b); }); reveal = 1; draw(); }); });
    Nms.addEventListener("input", function () { reveal = 1; draw(); });
    $("#stftRun").addEventListener("click", function () {
      if (anim) return; if (K.REDUCED) { reveal = reveal >= 1 ? 0.25 : Math.min(1, reveal + 0.25); draw(); return; }
      anim = true; reveal = 0; var t0 = performance.now();
      (function f(now) { reveal = Math.min(1, (now - t0) / 2500); draw(); if (reveal < 1) requestAnimationFrame(f); else anim = false; })(t0);
    });
    $("#stftPlay").addEventListener("click", function () { K.play(sigs[sig], SR, sig === "saa" ? 0.6 : 0.8); });
    draw();
  }

  /* ---------- 단계 7: 멜과 로그 ---------- */
  function initMel() {
    var k = K.cv("melCv"); if (!k) return;
    var N = $("#melN"), useLog = true;
    var spec = K.stft(X, 400, 160, "hann", 512).cols.map(function (m) { return Array.prototype.map.call(m, function (v) { return K.db(v, 1e-5); }); });
    var specHi = range(spec);
    function draw() {
      var nMel = +N.value; $("#melNo").textContent = nMel + "개"; K.clear(k);
      var x0 = 60, x1 = k.w - 20;
      // 필터
      var bank = K.melBank(nMel, 512, SR);
      bank.forEach(function (b, i) { var xs = [b.lo, b.mid, b.hi].map(function (v) { return x0 + (x1 - x0) * v / 256; }); K.line(k, xs, [130, 20, 130], i % 2 ? C.teal : C.navy, 1.2); });
      K.hline(k, x0, 130, x1, 130, C.muted);
      for (var f = 0; f <= 8000; f += 1000) K.txt(k, f / 1000 + "k", x0 + (x1 - x0) * f / 8000, 146, C.muted, 11, "center");
      K.txt(k, "멜 삼각 필터 " + nMel + "개 (가로: Hz)", x0, 14, C.navy, 12);
      // 3단
      var rows = [[170, 90, "파형"], [280, 120, "스펙트로그램 257칸 (dB)"], [420, 120, "멜 " + nMel + "칸" + (useLog ? " + 로그" : " (로그 없음)")]];
      rows.forEach(function (r) { K.txt(k, r[2], 8, r[0] - 4, C.navy, 12); });
      K.wave(k, X, x0, 170, x1 - x0, 90, C.navy);
      K.heat(k, spec, x0, 280, x1 - x0, 120, specHi - 80, specHi);
      var mel = logMel(X, nMel, useLog), hi = range(mel);
      K.heat(k, mel, x0, 420, x1 - x0, 120, useLog ? hi - 80 : 0, hi);
      K.txt(k, "0", x0 - 6, 400, C.muted, 11, "right"); K.txt(k, "8k", x0 - 6, 290, C.muted, 11, "right");
      // ㅅ 구간이 보이는지
      var sCol = Math.floor((MS.s[0] + MS.s[1]) / 2 / 160), aCol = Math.floor((MS.a[0] + MS.a[1]) / 2 / 160);
      var sMax = Math.max.apply(null, mel[sCol]), aMax = Math.max.apply(null, mel[aCol]);
      $("#melOut").innerHTML = "세로 칸: 257 → <b>" + nMel + "</b>. " + (useLog ? "로그를 씌우면 'ㅅ'의 가장 밝은 칸이 '아'보다 " + fmt(aMax - sMax, 0) + "dB 어두울 뿐이라 함께 보입니다." :
        "로그 없이 힘 그대로 그리면 'ㅅ'의 가장 밝은 칸은 '아'의 " + fmt(sMax / aMax * 100, 2) + "%라 거의 검게 보입니다.");
    }
    N.addEventListener("input", draw);
    $("#melLog").addEventListener("click", function () { useLog = !useLog; this.classList.toggle("on", useLog); this.textContent = useLog ? "로그 켬" : "로그 끔"; draw(); });
    draw();
  }

  /* ---------- 단계 8: 고전 특징 ---------- */
  function initFeat() {
    var k = K.cv("featCv"); if (!k) return;
    var Vt = $("#featV"), n = 400, hop = 160, fr = frames(X, n, hop);
    var energy = fr.map(function (s) { return 20 * Math.log10(rms(X, s, n) + 1e-6); });
    var zc = fr.map(function (s) { return zcr(X, s, n); });
    var ac = fr.map(function (s) { return acPeak(X, s, n, 32, 200); });
    var mel = logMel(X, 40, true), mf = mel.map(function (c) { return K.dct(c, 13); });
    function draw() {
      var th = +Vt.value; $("#featVo").textContent = fmt(th, 2); K.clear(k);
      var x0 = 70, x1 = k.w - 20, W = x1 - x0, nF = fr.length;
      function XX(i) { return x0 + W * (i + 0.5) / nF; }
      function row(y, h, label, vals, lo, hi, col, dots) {
        K.txt(k, label, 8, y + 14, C.navy, 12); K.hline(k, x0, y + h, x1, y + h);
        var xs = [], ys = []; vals.forEach(function (v, i) { if (v == null) return; var py = y + h - h * (v - lo) / (hi - lo); if (dots) K.dot(k, XX(i), py, 2.5, col); else { xs.push(XX(i)); ys.push(py); } });
        if (!dots) K.line(k, xs, ys, col, 2);
      }
      [[MS.s, "ㅅ"], [MS.a, "아"]].forEach(function (p) { var a = x0 + W * p[0][0] / X.length, b = x0 + W * p[0][1] / X.length; k.g.fillStyle = "rgba(15,143,132,.07)"; k.g.fillRect(a, 0, b - a, 330); K.txt(k, p[1], (a + b) / 2, 12, C.teal, 13, "center"); });
      row(18, 70, "에너지", energy, -80, 0, C.navy);
      row(105, 70, "영교차율", zc, 0, 1, C.amber);
      var f0 = ac.map(function (a) { return a.r > th ? SR / a.lag : null; });
      row(192, 110, "F0 (Hz)", f0, 0, 500, C.c1, true);
      K.txt(k, "500", x0 - 4, 198, C.muted, 10, "right"); K.txt(k, "0", x0 - 4, 302, C.muted, 10, "right");
      K.txt(k, "MFCC 13", 8, 330, C.navy, 12);
      var mins = [], maxs = []; for (var c = 0; c < 13; c++) { var lo = 1e9, hi = -1e9; mf.forEach(function (v) { lo = Math.min(lo, v[c]); hi = Math.max(hi, v[c]); }); mins.push(lo); maxs.push(hi); }
      var norm = mf.map(function (v) { return v.map(function (x, c) { return (x - mins[c]) / (maxs[c] - mins[c] + 1e-9); }); });
      K.heat(k, norm, x0, 320, W * mf.length / nF, 130, 0, 1);
      function avg(arr, seg) { var s = 0, c = 0; arr.forEach(function (v, i) { var t = fr[i] + n / 2; if (v != null && t >= seg[0] && t < seg[1]) { s += v; c++; } }); return c ? s / c : null; }
      var sZ = avg(zc, MS.s), aZ = avg(zc, MS.a), sF = avg(f0, MS.s), aF = avg(f0, MS.a);
      var sCount = f0.filter(function (v, i) { var t = fr[i] + n / 2; return v != null && t >= MS.s[0] && t < MS.s[1]; }).length;
      $("#featOut").innerHTML = "'ㅅ' 구간: 영교차율 평균 <b>" + fmt(sZ, 2) + "</b>, F0가 찍힌 조각 " + sCount + "개" + (sF ? " (평균 " + fmt(sF, 0) + "Hz, 믿을 수 없는 값)" : "") +
        "<br>'아' 구간: 영교차율 평균 <b>" + fmt(aZ, 2) + "</b>, F0 평균 <b>" + (aF ? fmt(aF, 0) + "Hz" : "없음") + "</b> (만든 값: 220Hz에서 202Hz로 천천히 내려감)";
    }
    Vt.addEventListener("input", draw); draw();
  }

  /* ---------- 단계 9: 증강 ---------- */
  function initAug() {
    var k = K.cv("augCv"); if (!k) return;
    var S = $("#augS"), R = $("#augR"), mask = false;
    function build() {
      var rate = +R.value, m = Math.floor(X.length / rate), y = new Float32Array(m), i;
      for (i = 0; i < m; i++) { var p = i * rate, a = Math.floor(p), f = p - a; y[i] = (X[a] || 0) * (1 - f) + (X[a + 1] || 0) * f; }
      var ps = 0, c = 0; for (i = 0; i < m; i++) if (Math.abs(y[i]) > 0.01) { ps += y[i] * y[i]; c++; } ps /= Math.max(1, c);
      var pn = ps / Math.pow(10, +S.value / 10), sd = Math.sqrt(pn), r = K.mulberry(21);
      for (i = 0; i < m; i++) y[i] += K.gauss(r) * sd;
      return { y: y, ps: ps, pn: pn };
    }
    function draw() {
      $("#augSo").textContent = S.value + "dB"; $("#augRo").textContent = "×" + fmt(+R.value, 2);
      var b = build(), mel = logMel(b.y, 80, true), hi = range(mel); K.clear(k);
      if (mask) { var lo = hi - 80, t0 = Math.floor(mel.length * 0.45), f0 = 30; for (var c = t0; c < Math.min(mel.length, t0 + 12); c++) mel[c] = mel[c].map(function () { return lo; }); mel.forEach(function (col) { for (var j = f0; j < f0 + 10; j++) col[j] = lo; }); }
      var x0 = 50, x1 = k.w - 20; K.heat(k, mel, x0, 10, (x1 - x0) * Math.min(1, mel.length / 140), k.h - 40, hi - 80, hi);
      K.txt(k, "멜 80칸", x0 - 6, 20, C.muted, 11, "right"); K.txt(k, "시간 →", x1, k.h - 10, C.muted, 11, "right");
      $("#augOut").innerHTML = "목소리 힘 " + fmt(b.ps, 4) + " · 섞은 잡음 힘 " + fmt(b.pn, 5) + " → SNR <b>" + S.value + "dB</b> (" + fmt(b.ps / b.pn, 1) + "배) · 속도 ×" + fmt(+R.value, 2) + " → 길이 " + fmt(b.y.length / SR, 2) + "초, 높이 약 " + fmt(220 * +R.value, 0) + "Hz" + (mask ? " · 시간 띠 12칸과 멜 띠 10칸을 가렸습니다." : "");
    }
    [S, R].forEach(function (e) { e.addEventListener("input", draw); });
    $("#augMask").addEventListener("click", function () { mask = !mask; this.classList.toggle("on", mask); this.textContent = "가리기(SpecAugment) " + (mask ? "켬" : "끔"); draw(); });
    $("#augPlay").addEventListener("click", function () { K.play(build().y, SR, 0.6); });
    draw();
  }

  /* ---------- 오늘의 목소리 ---------- */
  var VOICES = [ // voices/voice_design.json 과 같은 가안
    { id: "haru", name: "하루", role: "조수", f0: 220, scale: 1.0, img: "asst_smile", col: C.haru, seed: 10 },
    { id: "sia", name: "시아", role: "인턴", f0: 262, scale: 1.08, img: "sia_smile", col: C.sia, seed: 11 },
    { id: "moa", name: "모아", role: "인턴", f0: 196, scale: 0.94, img: "moa_smile", col: C.moa, seed: 12 }];
  function initVoices() {
    var box = $("#voiceCards"); if (!box) return;
    VOICES.forEach(function (v) {
      var d = document.createElement("div"); d.className = "vc"; d.style.borderColor = v.col;
      d.innerHTML = '<img src="../../assets/chars/' + v.img + '.webp" alt="' + v.name + '"><b style="color:' + v.col + '">' + v.name + '</b><span class="note">' + v.role + ' · ' + v.f0 + 'Hz · 포먼트 ×' + fmt(v.scale, 2) + '</span>' +
        '<div class="clip" data-src="../../audio/ep01/saa_' + v.id + '.wav" data-label="' + v.name + '의 \'사아\'"></div><canvas width="300" height="170" style="width:100%;border-radius:8px;margin-top:8px" aria-label="' + v.name + '의 로그 멜 스펙트로그램"></canvas><div class="note" data-k="nm"></div>';
      box.appendChild(d);
      var s = K.saa(SR, v.f0, v.scale, v.seed), mel = logMel(s.data, 80, true), hi = range(mel), k = K.cv($("canvas", d));
      var a0 = Math.floor(s.marks.a[0] / 160), a1 = Math.floor(s.marks.a[1] / 160);
      K.heat(k, mel.slice(a0 - 20, a1 + 5), 0, 0, k.w, k.h, hi - 70, hi);
      $('[data-k="nm"]', d).textContent = "'ㅅ' 끝부분과 '아' 구간, 멜 80칸";
    });
  }

  function boot() {
    initLadder(); initWave(); initSampling(); initClean(); initPre(); initWin(); initStft(); initMel(); initFeat(); initAug(); initVoices();
    K.initQuiz(); $$(".clip").forEach(K.initClip);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
