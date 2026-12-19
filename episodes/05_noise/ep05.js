/* 5회차 · 잡음은 소리의 원재료 — 실험 패널 스크립트 (voice-kit.js 사용) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, fmt = K.fmt, SR = 16000;
  function btnGroup(sel, cb) { $$(sel).forEach(function (b) { b.addEventListener("click", function () { $$(sel).forEach(function (x) { x.classList.toggle("on", x === b); }); cb(b); }); }); }
  function scaled(x, peak) { var y = Float32Array.from(x); K.normalize(y, peak || 0.8); K.fade(y, SR, 15); return y; }
  function rms(x) { var s = 0; for (var i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / x.length); }
  /* 웰치 평균 힘 스펙트럼(dB), nfft 1024 */
  function welch(x, nfft) {
    nfft = nfft || 1024; var win = K.window("hann", nfft), P = new Float64Array(nfft / 2 + 1), cnt = 0;
    for (var s = 0; s + nfft <= x.length; s += nfft / 2) { var m = K.magSpec(x, s, nfft, win, nfft); for (var j = 0; j < P.length; j++) P[j] += m[j] * m[j]; cnt++; }
    return Array.prototype.map.call(P, function (p) { return 10 * Math.log10(p / cnt + 1e-12); });
  }
  /* dB를 log2(주파수)에 직선으로 맞춘 기울기(dB/옥타브) */
  function slope(P, nfft, lo, hi) {
    var xs = [], ys = []; for (var j = 1; j < P.length; j++) { var f = j * SR / nfft; if (f >= lo && f <= hi) { xs.push(Math.log2(f)); ys.push(P[j]); } }
    var mx = 0, my = 0, i; for (i = 0; i < xs.length; i++) { mx += xs[i] / xs.length; my += ys[i] / ys.length; }
    var sxy = 0, sxx = 0; for (i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) * (xs[i] - mx); }
    return { b: sxy / sxx, a: my - sxy / sxx * mx };
  }
  /* 로그 주파수 축 스펙트럼 그리기 */
  function logAxes(k, x0, y0, W, H, dbLo, dbHi) {
    [50, 100, 200, 500, 1000, 2000, 4000, 8000].forEach(function (f) { var gx = x0 + W * (Math.log2(f) - Math.log2(40)) / (Math.log2(8000) - Math.log2(40)); K.hline(k, gx, y0, gx, y0 + H); K.txt(k, f >= 1000 ? f / 1000 + "k" : "" + f, gx, y0 + H + 14, C.muted, 11, "center"); });
    for (var d = Math.ceil(dbLo / 10) * 10; d <= dbHi; d += 10) { var gy = y0 + H * (dbHi - d) / (dbHi - dbLo); K.hline(k, x0, gy, x0 + W, gy); K.txt(k, d + "", x0 - 6, gy + 4, C.muted, 10, "right"); }
  }
  function specLine(k, P, nfft, x0, y0, W, H, dbLo, dbHi, col, lw) {
    var xs = [], ys = []; for (var j = 1; j < P.length; j++) { var f = j * SR / nfft; if (f < 40) continue;
      xs.push(x0 + W * (Math.log2(f) - Math.log2(40)) / (Math.log2(8000) - Math.log2(40))); ys.push(y0 + H * (dbHi - Math.max(dbLo, Math.min(dbHi, P[j]))) / (dbHi - dbLo)); }
    K.line(k, xs, ys, col, lw || 1.5);
  }
  function fx(f, x0, W) { return x0 + W * (Math.log2(f) - Math.log2(40)) / (Math.log2(8000) - Math.log2(40)); }
  /* 스펙트로그램(dB) */
  function spectro(k, x, x0, y0, W, H, title) {
    var S = K.stft(x, 400, 160, "hann", 512), cols = S.cols.map(function (m) { return Array.prototype.map.call(m, function (v) { return K.db(v, 1e-5); }); }), mx = -1e9;
    cols.forEach(function (c) { c.forEach(function (v) { if (v > mx) mx = v; }); });
    K.heat(k, cols, x0, y0, W, H, mx - 70, mx);
    if (title) K.txt(k, title, x0 + 6, y0 + 16, "#fff", 13);
    [0, 2000, 4000, 6000, 8000].forEach(function (f) { K.txt(k, f / 1000 + "k", x0 - 4, y0 + H - H * f / 8000 + 4, C.muted, 10, "right"); });
  }

  /* ---------- 단계 1: 유사 난수 ---------- */
  function initRng() {
    var k = K.cv("rngCv"); if (!k) return; var mode = "lcg", seed = 1, U = null;
    function gen(n) { var u = new Float64Array(n), i;
      if (mode === "lcg") { var x = seed; for (i = 0; i < n; i++) { x = (5 * x + 3) % 16; u[i] = x / 16; } }
      else { var r = K.mulberry(seed * 7919); for (i = 0; i < n; i++) u[i] = r(); }
      return u; }
    function draw() { U = gen(10000); K.clear(k); var x0 = 50, W = k.w - 70, B = 64, hist = new Array(B).fill(0), i;
      for (i = 0; i < U.length; i++) hist[Math.min(B - 1, Math.floor(U[i] * B))]++;
      var hmax = Math.max.apply(null, hist), H1 = 130, y1 = 14;
      K.hline(k, x0, y1 + H1, x0 + W, y1 + H1, C.muted);
      var bw = W / B; for (i = 0; i < B; i++) { var h = H1 * hist[i] / hmax; k.g.fillStyle = mode === "lcg" ? C.amber : C.teal; k.g.fillRect(x0 + i * bw + 1, y1 + H1 - h, bw - 2, h); }
      K.txt(k, "0", x0, y1 + H1 + 14, C.muted, 11, "center"); K.txt(k, "1", x0 + W, y1 + H1 + 14, C.muted, 11, "center"); K.txt(k, "막대 64칸 · 가장 높은 막대 " + hmax + "개", x0 + W, y1 + 10, C.muted, 12, "right");
      var y2 = 180, H2 = 100; K.hline(k, x0, y2, x0 + W, y2); K.hline(k, x0, y2 + H2, x0 + W, y2 + H2);
      for (i = 0; i < 200; i++) K.dot(k, x0 + W * i / 199, y2 + H2 - H2 * U[i], 2.2, mode === "lcg" ? C.amber : C.teal);
      if (mode === "lcg") for (i = 16; i < 200; i += 16) { var gx = x0 + W * i / 199; k.g.setLineDash([3, 3]); K.hline(k, gx, y2, gx, y2 + H2, "#adb5bd"); k.g.setLineDash([]); }
      K.txt(k, "처음 200개 (가로: 순서, 세로: 값)", x0, y2 - 6, C.muted, 12);
      var seen = {}, distinct = 0; for (i = 0; i < U.length; i++) if (!seen[U[i]]) { seen[U[i]] = 1; distinct++; }
      var per = "확인한 1만 개 안에서 되풀이 없음(이 발생기의 주기는 약 43억)";
      if (mode === "lcg") { for (var p = 1; p <= 64; p++) { var ok = true; for (i = 0; i + p < 200; i++) if (U[i] !== U[i + p]) { ok = false; break; } if (ok) { per = "<b>" + p + "개마다</b> 똑같이 되풀이(점선)"; break; } } }
      var mean = 0; for (i = 0; i < U.length; i++) mean += U[i] / U.length;
      $("#rngOut").innerHTML = (mode === "lcg" ? "작은 식 (a = 5, c = 3, m = 16)" : "32비트 발생기") + " · 씨앗 " + seed + " · 처음 5개: " + Array.prototype.slice.call(U, 0, 5).map(function (v) { return fmt(v, 4); }).join(", ") +
        "<br>서로 다른 값 <b>" + distinct.toLocaleString() + "개</b> / 1만 개 · 평균 " + fmt(mean, 3) + " (이론 0.5에 가까울수록 좋음 — 평균만으로는 두 발생기를 가를 수 없음) · " + per; }
    btnGroup("[data-rng]", function (b) { mode = b.getAttribute("data-rng"); draw(); });
    $$("[data-seed]").forEach(function (b) { b.addEventListener("click", function () { seed = +b.getAttribute("data-seed"); draw(); }); });
    $("#rngPlay").addEventListener("click", function () { var u = gen(SR), y = new Float32Array(SR); for (var i = 0; i < SR; i++) y[i] = (u[i] * 2 - 1) * 0.3; K.fade(y, SR, 15); K.play(y, SR); });
    draw();
  }

  /* ---------- 단계 2: Box-Muller ---------- */
  function initBm() {
    var k = K.cv("bmCv"); if (!k) return; var N = 2000, r = K.mulberry(11), P = [], raf = 0;
    for (var i = 0; i < N; i++) { var u1 = 1 - r(), u2 = r(), R = Math.sqrt(-2 * Math.log(u1)); P.push({ u1: u1, u2: u2, z0: R * Math.cos(K.TAU * u2), z1: R * Math.sin(K.TAU * u2) }); }
    var SQ = { x: 40, y: 40, s: 200 }, PL = { cx: 450, cy: 140, s: 30 }, HS = { x0: 40, y0: 300, W: 820, H: 100 };
    function frame(t) { K.clear(k);
      k.g.strokeStyle = C.line; k.g.strokeRect(SQ.x, SQ.y, SQ.s, SQ.s); K.txt(k, "고른 점 (u₁, u₂)", SQ.x, SQ.y - 10, C.muted, 12);
      K.txt(k, "0", SQ.x - 4, SQ.y + SQ.s + 14, C.muted, 11, "right"); K.txt(k, "1", SQ.x + SQ.s, SQ.y + SQ.s + 14, C.muted, 11, "center");
      K.hline(k, PL.cx - 4 * PL.s, PL.cy, PL.cx + 4 * PL.s, PL.cy); K.hline(k, PL.cx, PL.cy - 4 * PL.s + 20, PL.cx, PL.cy + 4 * PL.s - 20);
      [1, 2, 3].forEach(function (rr) { k.g.strokeStyle = "#e9ecef"; k.g.beginPath(); k.g.arc(PL.cx, PL.cy, rr * PL.s, 0, K.TAU); k.g.stroke(); });
      K.txt(k, "정규 점 (z₀, z₁) · 원은 반지름 1, 2, 3", PL.cx - 4 * PL.s, 20, C.muted, 12);
      if (t > 0) P.forEach(function (p) { k.g.fillStyle = "rgba(173,181,189,.5)"; k.g.fillRect(SQ.x + SQ.s * p.u1 - 1, SQ.y + SQ.s * (1 - p.u2) - 1, 2, 2); });
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      P.forEach(function (p) { var ax = SQ.x + SQ.s * p.u1, ay = SQ.y + SQ.s * (1 - p.u2), bx = PL.cx + PL.s * p.z0, by = PL.cy - PL.s * p.z1;
        by = Math.max(10, Math.min(270, by)); k.g.fillStyle = "rgba(15,143,132,.55)"; k.g.fillRect(ax + (bx - ax) * e - 1, ay + (by - ay) * e - 1, 2.4, 2.4); });
      if (t >= 1) drawHist();
    }
    function drawHist() { var B = 48, lo = -4, hi = 4, h = new Array(B).fill(0), n = 0;
      P.forEach(function (p) { [p.z0, p.z1].forEach(function (z) { var b = Math.floor((z - lo) / (hi - lo) * B); if (b >= 0 && b < B) h[b]++; n++; }); });
      var bw = HS.W / B, dens = h.map(function (c) { return c / n / ((hi - lo) / B); }), top = 0.45;
      dens.forEach(function (d, i) { var hh = HS.H * d / top; k.g.fillStyle = "#a5d8ff"; k.g.fillRect(HS.x0 + i * bw + 1, HS.y0 + HS.H - hh, bw - 2, hh); });
      var xs = [], ys = []; for (var x = lo; x <= hi; x += 0.05) { xs.push(HS.x0 + HS.W * (x - lo) / (hi - lo)); ys.push(HS.y0 + HS.H - HS.H * Math.exp(-x * x / 2) / Math.sqrt(K.TAU) / top); }
      K.line(k, xs, ys, C.amber, 2); K.hline(k, HS.x0, HS.y0 + HS.H, HS.x0 + HS.W, HS.y0 + HS.H, C.muted);
      [-3, -2, -1, 0, 1, 2, 3].forEach(function (v) { K.txt(k, "" + v, HS.x0 + HS.W * (v - lo) / (hi - lo), HS.y0 + HS.H + 14, C.muted, 11, "center"); });
      K.txt(k, "z 4,000개의 막대그래프(파랑)와 정규분포 곡선(주황)", HS.x0, HS.y0 - 6, C.muted, 12);
    }
    function stats() { var z = []; P.forEach(function (p) { z.push(p.z0, p.z1); }); var m = 0, s = 0, big = 0, mx = 0;
      z.forEach(function (v) { m += v / z.length; }); z.forEach(function (v) { s += (v - m) * (v - m) / z.length; if (Math.abs(v) > 3) big++; mx = Math.max(mx, Math.abs(v)); });
      $("#bmOut").innerHTML = "z 4,000개 · 평균 <b>" + fmt(m, 3) + "</b>(이론 0) · 표준편차 <b>" + fmt(Math.sqrt(s), 3) + "</b>(이론 1) · |z| &gt; 3인 값 " + big + "개 = " + fmt(big / z.length * 100, 2) + "%(이론 0.27%) · 가장 큰 |z| = " + fmt(mx, 2); }
    $("#bmGo").addEventListener("click", function () { cancelAnimationFrame(raf); if (K.REDUCED) { frame(1); stats(); return; } var t0 = performance.now();
      (function step(now) { var t = Math.min(1, (now - t0) / 1400); frame(t); if (t < 1) raf = requestAnimationFrame(step); else stats(); })(t0); });
    function noise(kind) { var rr = K.mulberry(5), y = new Float32Array(SR * 1.5), sd = 0.12;
      for (var i = 0; i < y.length; i++) y[i] = kind === "u" ? (rr() * 2 - 1) * Math.sqrt(3) * sd : K.gauss(rr) * sd;
      K.fade(y, SR, 20); return y; }
    $("#bmPlayU").addEventListener("click", function () { K.play(noise("u"), SR); });
    $("#bmPlayN").addEventListener("click", function () { K.play(noise("n"), SR); });
    frame(0); $("#bmOut").textContent = "단추를 누르면 네모 안의 점 2,000개가 정규 점으로 옮겨 갑니다.";
  }

  /* ---------- 단계 3: Ziggurat ---------- */
  function erfc(x) { var z = Math.abs(x), t = 1 / (1 + 0.5 * z), r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277))))))))); return x >= 0 ? r : 2 - r; }
  function nf(x) { return Math.exp(-x * x / 2); }
  function zigTable(N) {
    var tail = function (r) { return Math.sqrt(Math.PI / 2) * erfc(r / Math.SQRT2); };
    function g(r) { var v = r * nf(r) + tail(r), x = r; for (var i = 1; i < N - 1; i++) { var y = nf(x) + v / x; if (y >= 1) return 1; x = Math.sqrt(-2 * Math.log(y)); } return nf(x) + v / x - 1; }
    var lo = 0.3, hi = 6; for (var it = 0; it < 200; it++) { var m = (lo + hi) / 2; if (g(m) > 0) lo = m; else hi = m; }
    var r = lo, v = r * nf(r) + tail(r), X = [v / nf(r), r], x = r;
    for (var i = 1; i < N - 1; i++) { x = Math.sqrt(Math.max(0, -2 * Math.log(Math.min(1, nf(x) + v / x)))); X.push(x); }
    X[N] = 0; var fast = 0; for (i = 0; i < N; i++) fast += X[i + 1] / X[i] / N;
    return { X: X, r: r, v: v, N: N, fast: fast };
  }
  var ZT = {};
  function zt(N) { return ZT[N] || (ZT[N] = zigTable(N)); }
  /* 반쪽 정규 표본 하나: {x, fast} */
  function zigOne(T, rnd) {
    var X = T.X, N = T.N;
    for (;;) { var i = Math.floor(rnd() * N), u = rnd(), x = u * X[i];
      if (x < X[i + 1]) return { x: x, i: i, fast: true };
      if (i === 0) { var a, b; do { a = -Math.log(1 - rnd()) / T.r; b = -Math.log(1 - rnd()); } while (b + b < a * a); return { x: T.r + a, i: 0, fast: false }; }
      var y = nf(X[i]) + rnd() * (nf(X[i + 1]) - nf(X[i]));
      if (y < nf(x)) return { x: x, i: i, y: y, fast: false }; }
  }
  function initZig() {
    var k = K.cv("zigCv"); if (!k) return; var N = 4;
    function draw() { var T = zt(N), X = T.X, x0 = 50, W = k.w - 80, y0 = 20, H = k.h - 60, xmax = Math.max(4, X[0] * 1.02);
      var px = function (x) { return x0 + W * x / xmax; }, py = function (y) { return y0 + H * (1 - y); };
      K.clear(k); K.hline(k, x0, py(0), x0 + W, py(0), C.muted);
      for (var t = 0; t <= Math.floor(xmax); t++) K.txt(k, "" + t, px(t), py(0) + 14, C.muted, 11, "center");
      for (var i = 0; i < N; i++) { var top = nf(X[i + 1]), bot = i === 0 ? 0 : nf(X[i]); k.g.fillStyle = i % 2 ? "#f1f3f5" : "#e7f5ff"; k.g.fillRect(px(0), py(top), px(X[i]) - px(0), py(bot) - py(top));
        if (N <= 16) { k.g.strokeStyle = "#a5d8ff"; k.g.strokeRect(px(0), py(top), px(X[i]) - px(0), py(bot) - py(top)); } }
      var xs = [], ys = []; for (var x = 0; x <= xmax; x += 0.02) { xs.push(px(x)); ys.push(py(nf(x))); } K.line(k, xs, ys, C.navy, 2);
      var rnd = K.mulberry(3 + N), fastN = 0;
      for (var s = 0; s < 700; s++) { var o = zigOne(T, rnd), yy;
        if (o.fast) { var top2 = nf(X[o.i + 1]), bot2 = o.i === 0 ? 0 : nf(X[o.i]); yy = bot2 + rnd() * (top2 - bot2); fastN++; } else yy = o.y != null ? o.y : rnd() * nf(o.x);
        K.dot(k, px(Math.min(o.x, xmax)), py(yy), 2.2, o.fast ? "#2b8a3e" : C.amber); }
      var rr = K.mulberry(99), M = 100000, f2 = 0, sum = 0, sq = 0; for (s = 0; s < M; s++) { var q = zigOne(T, rr), v = rr() < 0.5 ? -q.x : q.x; if (q.fast) f2++; sum += v; sq += v * v; }
      K.txt(k, "초록: 빠른 길(비교 한 번) · 주황: 정밀 검사", x0 + W, y0 + 12, C.muted, 12, "right");
      $("#zigOut").innerHTML = "층 " + N + "개 · 맨 아래층 경계 r = " + fmt(T.r, 3) + " · 이론상 빠른 길 <b>" + fmt(T.fast * 100, 1) + "%</b> · 표본 10만 개로 잰 값 " + fmt(f2 / M * 100, 1) + "% · 표준편차 " + fmt(Math.sqrt(sq / M - (sum / M) * (sum / M)), 3) + "(이론 1)"; }
    btnGroup("[data-zn]", function (b) { N = +b.getAttribute("data-zn"); draw(); });
    $("#zigRace").addEventListener("click", function () { var out = $("#zigOut"), M = 2000000, T = zt(128); out.innerHTML += "<br>재는 중…";
      setTimeout(function () { var r1 = K.mulberry(1), s1 = 0, t0 = performance.now();
        for (var i = 0; i < M; i += 2) { var R = Math.sqrt(-2 * Math.log(1 - r1())), a = K.TAU * r1(); s1 += R * Math.cos(a) + R * Math.sin(a); }
        var t1 = performance.now(), r2 = K.mulberry(1), s2 = 0;
        for (i = 0; i < M; i++) { var o = zigOne(T, r2); s2 += r2() < 0.5 ? -o.x : o.x; }
        var t2 = performance.now(), bm = t1 - t0, zg = t2 - t1;
        out.innerHTML = out.innerHTML.replace("<br>재는 중…", "") + "<br>속도 경주(각 200만 개): Box-Muller <b>" + Math.round(bm) + "ms</b> · Ziggurat(128층) <b>" + Math.round(zg) + "ms</b> → " +
          (zg < bm ? "이 브라우저에서는 Ziggurat가 " + fmt(bm / zg, 1) + "배 빠름" : "이 브라우저에서는 Box-Muller가 " + fmt(zg / bm, 1) + "배 빠름"); K._sink = s1 + s2; }, 30); });
    draw();
  }

  /* ---------- 단계 4: 잡음의 색 ---------- */
  var COLN = null;
  function colNoise() { if (COLN) return COLN; COLN = [0, 1, 2].map(function (a) { var y = K.kasdin(SR * 2, a, K.mulberry(21 + a)); return y; }); return COLN; }
  function initCol() {
    var k = K.cv("colCv"); if (!k) return; var N = colNoise(), names = ["흰", "분홍", "갈색"], cols = [C.muted, "#d6336c", "#8d5524"], x0 = 50, W = k.w - 80, y0 = 14, H = k.h - 44, lo = -40, hi = 50;
    K.clear(k); logAxes(k, x0, y0, W, H, lo, hi); var info = [];
    N.forEach(function (y, i) { var P = welch(y, 1024), s = slope(P, 1024, 100, 6000), off = 0; specLine(k, P, 1024, x0, y0, W, H, lo, hi, cols[i], 1.6);
      var fa = 100, fb = 6000; K.hline(k, fx(fa, x0, W), y0 + H * (hi - (s.a + s.b * Math.log2(fa))) / (hi - lo), fx(fb, x0, W), y0 + H * (hi - (s.a + s.b * Math.log2(fb))) / (hi - lo), "#1b2330", 1);
      info.push('<b style="color:' + cols[i] + '">' + names[i] + "</b> 기울기 <b>" + fmt(s.b, 1) + "dB/옥타브</b>(목표 " + fmt(-3.01 * i, 1) + ")"); off; });
    K.txt(k, "dB", x0 - 6, y0 - 2, C.muted, 10, "right"); K.txt(k, "주파수(Hz, 로그 눈금) · 검은 선: 100~6,000Hz에서 맞춘 직선", x0 + W, y0 + 12, C.muted, 12, "right");
    $("#colOut").innerHTML = info.join(" · ") + "<br>세 잡음 모두 RMS 1로 크기를 맞췄습니다.";
    $$("[data-col]").forEach(function (b) { b.addEventListener("click", function () { var y = N[+b.getAttribute("data-col")], z = new Float32Array(y.length); for (var i = 0; i < y.length; i++) z[i] = y[i] * 0.12; K.fade(z, SR, 30); K.play(z, SR); }); });
  }

  /* ---------- 단계 5: Kasdin ---------- */
  function initKas() {
    var k = K.cv("kasCv"); if (!k) return; var sl = $("#kasA"), cur = null, pending = 0;
    function draw() { var a = +sl.value; $("#kasAo").textContent = fmt(a, 1); K.clear(k);
      var h = [1]; for (var i = 1; i < 512; i++) h.push(h[i - 1] * (i - 1 + a / 2) / i);
      var x0 = 50, W = k.w - 80, y0 = 18, H = 110; K.hline(k, x0, y0 + H, x0 + W, y0 + H, C.muted);
      for (i = 0; i < 40; i++) { var gx = x0 + W * (i + 0.5) / 40, gy = y0 + H - H * Math.max(0, Math.min(1, h[i])); K.hline(k, gx, y0 + H, gx, gy, C.teal, 2); K.dot(k, gx, gy, 3, C.teal); }
      K.txt(k, "h₀ … h₃₉ (h₀ = 1)", x0, y0 - 4, C.muted, 12);
      cur = K.kasdin(SR * 2, a, K.mulberry(31)); var P = welch(cur, 1024), s = slope(P, 1024, 100, 6000), Y0 = 170, H2 = k.h - Y0 - 26, lo = -40, hi = 50;
      logAxes(k, x0, Y0, W, H2, lo, hi); specLine(k, P, 1024, x0, Y0, W, H2, lo, hi, "#d6336c", 1.6);
      var b = -3.01 * a, ref = s.a + s.b * Math.log2(1000); k.g.setLineDash([5, 4]);
      K.hline(k, fx(100, x0, W), Y0 + H2 * (hi - (ref + b * Math.log2(0.1))) / (hi - lo), fx(6000, x0, W), Y0 + H2 * (hi - (ref + b * Math.log2(6))) / (hi - lo), C.navy, 1.5); k.g.setLineDash([]);
      K.txt(k, "점선: 목표 기울기 −3α dB/옥타브", x0 + W, Y0 + 12, C.muted, 12, "right");
      var last = 0; for (i = 511; i >= 0; i--) if (Math.abs(h[i]) > 1e-6) { last = i; break; }
      $("#kasOut").innerHTML = "α = " + fmt(a, 1) + " · h₁ = " + fmt(h[1], 4) + ", h₂ = " + fmt(h[2], 4) + ", h₃ = " + fmt(h[3], 4) + " · h₅₁₁ = " + fmt(h[511], 4) + (a === 0 ? " (α = 0이면 h₀만 1, 나머지는 0 → 흰 잡음 그대로)" : "") +
        "<br>잰 기울기 <b>" + fmt(s.b, 2) + "dB/옥타브</b> · 목표 " + fmt(b, 2) + " · 차이 " + fmt(s.b - b, 2); pending = 0; }
    sl.addEventListener("input", function () { $("#kasAo").textContent = fmt(+sl.value, 1); if (!pending) pending = requestAnimationFrame(draw); });
    $("#kasPlay").addEventListener("click", function () { var z = new Float32Array(cur.length); for (var i = 0; i < z.length; i++) z[i] = cur[i] * 0.12; K.fade(z, SR, 30); K.play(z, SR); });
    draw();
  }

  /* ---------- 단계 6·목소리: 펄스 + 숨 (선형이라 배음·잡음을 따로 계산) ---------- */
  /* K.say 의 "아" 하나와 같은 방법. 정규화 전의 배음 h, 잡음 n 을 따로 돌려줌 */
  function vowelParts(v, dur, seed, opt) {
    opt = opt || {}; var n = Math.floor(SR * dur), rnd = K.mulberry(seed || 1), i;
    var pul = new Float32Array(n), ph0 = 0;
    for (i = 0; i < n; i++) { var t = i / (n - 1), f0 = v.f0 * (1 + v.range * Math.sin(Math.PI * t) - v.range * 0.6 * t), p1 = ph0 + f0 / SR; if (Math.floor(p1) > Math.floor(ph0)) pul[i] = 1; ph0 = p1; }
    var a = Math.min(0.985, Math.max(0.85, 0.95 + (v.tilt - 1) * 0.05)), sm = K.onePole(K.onePole(pul, a), a), src = new Float32Array(n), prev = 0, mx = 0;
    for (i = 0; i < n; i++) { src[i] = sm[i] - prev; prev = sm[i]; mx = Math.max(mx, Math.abs(src[i])); }
    var bn = v.breathAlpha != null ? K.kasdin(n, v.breathAlpha, K.mulberry((seed || 1) + 7919)) : null, h = new Float32Array(n), z = new Float32Array(n);
    for (i = 0; i < n; i++) { h[i] = opt.whisper ? 0 : src[i] / mx; z[i] = (opt.whisper ? 1 : v.breath) * 0.3 * (bn ? bn[i] : K.gauss(rnd)); }
    var F = [800, 1200, 2500, 3500], BW = [80, 90, 120, 200];
    for (var k = 0; k < 4; k++) { h = K.resonator(h, F[k] * v.scale, BW[k], SR); z = K.resonator(z, F[k] * v.scale, BW[k], SR); }
    var eh = 0, en = 0, y = new Float32Array(n); for (i = 0; i < n; i++) { eh += h[i] * h[i]; en += z[i] * z[i]; y[i] = h[i] + z[i]; }
    var e = K.env(n, SR, 0.03, 0.08); for (i = 0; i < n; i++) y[i] *= e[i];
    return { y: y, hnr: en > 0 ? 10 * Math.log10(eh / en) : Infinity };
  }
  function hnrTxt(h) { return isFinite(h) ? fmt(h, 1) + "dB" : "∞(숨 없음)"; }
  function initBr() {
    var k = K.cv("brCv"); if (!k) return; var A = $("#brAmt"), L = $("#brAl"), cur = null, whisper = false, pending = 0;
    function draw() { var amt = +A.value, al = +L.value; $("#brAmto").textContent = fmt(amt, 2); $("#brAlo").textContent = fmt(al, 1);
      var v = { f0: 220, range: 0.04, tilt: 1, scale: 1, breath: amt, breathAlpha: al };
      cur = vowelParts(v, 1.0, 4, { whisper: whisper }); K.clear(k);
      spectro(k, cur.y, 40, 8, k.w - 50, k.h - 30, whisper ? "속삭임: 펄스 없이 숨만" : "숨 " + fmt(amt, 2) + " · 색 α " + fmt(al, 1));
      K.txt(k, "0 ~ 1초 →", k.w - 10, k.h - 6, C.muted, 11, "right");
      var verdict = whisper ? "배음이 없어 HNR은 정의되지 않습니다(−∞). 그래도 포먼트(가로로 진한 띠 넷) 자리는 그대로입니다." :
        amt === 0 ? "숨 0: 맑지만 기계음" : cur.hnr > 25 ? "아주 맑음(숨이 거의 안 들림)" : cur.hnr > 10 ? "사람 목소리에 가까운 범위" : cur.hnr > 3 ? "숨이 많은 목소리(속삭이는 느낌)" : "쉰 목소리에 가까움";
      $("#brOut").innerHTML = (whisper ? "" : "HNR <b>" + hnrTxt(cur.hnr) + "</b> · ") + verdict; pending = 0; }
    [A, L].forEach(function (s) { s.addEventListener("input", function () { whisper = false; $("#brAmto").textContent = fmt(+A.value, 2); $("#brAlo").textContent = fmt(+L.value, 1); if (!pending) pending = requestAnimationFrame(draw); }); });
    $("#brPlay").addEventListener("click", function () { if (whisper) { whisper = false; draw(); } K.play(scaled(cur.y), SR); });
    $("#brWhisper").addEventListener("click", function () { whisper = true; draw(); K.play(scaled(cur.y), SR); });
    draw();
  }

  /* ---------- 단계 7: 띠 통과 잡음 ---------- */
  function initFr() {
    var k = K.cv("frCv"); if (!k) return; var Fs = $("#frF"), Bs = $("#frB"), cur = null, pending = 0, white = (function () { var r = K.mulberry(41), w = new Float32Array(SR); for (var i = 0; i < SR; i++) w[i] = K.gauss(r); return w; })();
    function draw() { var fc = +Fs.value, bw = +Bs.value; $("#frFo").textContent = fc + "Hz"; $("#frBo").textContent = bw + "Hz";
      cur = K.resonator(white, fc, bw, SR); var P = welch(cur, 1024), x0 = 50, W = k.w - 80, y0 = 14, H = k.h - 44, mx = Math.max.apply(null, P.slice(2)), lo = mx - 50, hi = mx + 5;
      K.clear(k); logAxes(k, x0, y0, W, H, Math.ceil(lo), Math.floor(hi));
      k.g.fillStyle = "rgba(232,89,12,.10)"; var a = Math.max(40, fc - bw / 2), b = Math.min(8000, fc + bw / 2); k.g.fillRect(fx(a, x0, W), y0, fx(b, x0, W) - fx(a, x0, W), H);
      specLine(k, P, 1024, x0, y0, W, H, lo, hi, C.amber, 1.8);
      k.g.setLineDash([4, 4]); K.hline(k, fx(3400, x0, W), y0, fx(3400, x0, W), y0 + H, C.navy, 1.2); k.g.setLineDash([]); K.txt(k, "전화기 상한 3.4k", fx(3400, x0, W) - 4, y0 + 14, C.navy, 11, "right");
      var pk = 1; for (var j = 2; j < P.length; j++) if (P[j] > P[pk]) pk = j;
      var hiE = 0, tot = 0; for (j = 1; j < P.length; j++) { var p = Math.pow(10, P[j] / 10); tot += p; if (j * SR / 1024 > 4000) hiE += p; }
      var q = fc / bw, kind = q > 8 ? "휘파람 쪽(음높이가 들림)" : fc >= 4000 ? "\"ㅅ\" 쪽" : fc >= 2000 ? "\"ㅅ\"과 \"ㅎ\" 사이" : "\"ㅎ\"·\"ㅍ\" 쪽(흐린 바람)";
      $("#frOut").innerHTML = "Q = " + fc + " / " + bw + " = <b>" + fmt(q, 1) + "</b> · 잰 가장 센 높이 약 " + Math.round(pk * SR / 1024) + "Hz · 4kHz 위 힘의 몫 <b>" + Math.round(hiE / tot * 100) + "%</b> · 들리는 쪽: " + kind; pending = 0; }
    [Fs, Bs].forEach(function (s) { s.addEventListener("input", function () { if (!pending) pending = requestAnimationFrame(draw); }); });
    function fric(len) { var n = Math.floor(SR * len), y = cur.slice(0, n), e = K.env(n, SR, 0.04, 0.03); for (var i = 0; i < n; i++) y[i] *= e[i]; return y; }
    $("#frPlay").addEventListener("click", function () { K.play(scaled(cur.subarray(0, SR * 0.8), 0.6), SR); });
    $("#frSa").addEventListener("click", function () { var s = fric(0.16), vw = K.say([["a", 0.3]], SR, "sia", 1, 2), body = vw.subarray(Math.floor(SR * 0.15)), m = 0, i;
      for (i = 0; i < s.length; i++) m = Math.max(m, Math.abs(s[i])); var y = new Float32Array(s.length + body.length); for (i = 0; i < s.length; i++) y[i] = s[i] / m * 0.35; y.set(body, s.length); K.play(scaled(y), SR); });
    $("#frHa").addEventListener("click", function () { K.play(scaled(K.say([["h", 0.14], ["a", 0.3]], SR, "sia", 1, 2)), SR); });
    draw();
  }

  /* ---------- 단계 8: 확산 앞 과정 ---------- */
  function initDif() {
    var k = K.cv("difCv"); if (!k) return; var T = 50, beta = [], ab = [1], i, x0 = K.word("haru", SR, "haru", 1, 3), r0 = rms(x0), raf = 0;
    for (i = 0; i < T; i++) { beta.push(1e-4 + (0.05 - 1e-4) * i / (T - 1)); ab.push(ab[i] * (1 - beta[i])); }
    x0 = x0.map(function (v) { return v / r0; }); var rr = K.mulberry(77), eps = new Float32Array(x0.length); for (i = 0; i < eps.length; i++) eps[i] = K.gauss(rr);
    var sl = $("#difT"), xt = null;
    function draw() { var t = +sl.value, a = ab[t], sa = Math.sqrt(a), sn = Math.sqrt(1 - a); $("#difTo").textContent = t;
      xt = new Float32Array(x0.length); for (i = 0; i < xt.length; i++) xt[i] = sa * x0[i] + sn * eps[i];
      K.clear(k); var X0 = 40, W = k.w - 60; K.hline(k, X0, 80, X0 + W, 80);
      K.wave(k, xt, X0, 10, W, 140, t === 0 ? C.teal : "#495057", 0, xt.length, 0.22);
      K.txt(k, "t = " + t + " 의 파형 (원래 소리 RMS 1, 같은 눈금)", X0, 12, C.muted, 12);
      var Y0 = 170, H = k.h - Y0 - 24, px = function (s) { return X0 + W * s / T; }, py = function (v) { return Y0 + H * (1 - v); }, xs = [], y1 = [], y2 = [];
      for (var s = 0; s <= T; s++) { xs.push(px(s)); y1.push(py(Math.sqrt(ab[s]))); y2.push(py(Math.sqrt(1 - ab[s]))); }
      K.hline(k, X0, py(0), X0 + W, py(0), C.muted); K.hline(k, X0, py(1), X0 + W, py(1)); K.hline(k, X0, py(0.5), X0 + W, py(0.5));
      K.line(k, xs, y1, C.teal, 2.2); K.line(k, xs, y2, C.amber, 2.2); K.hline(k, px(t), Y0, px(t), Y0 + H, C.navy, 1.5);
      K.dot(k, px(t), py(sa), 4, C.teal); K.dot(k, px(t), py(sn), 4, C.amber);
      [0, 10, 20, 30, 40, 50].forEach(function (s) { K.txt(k, "" + s, px(s), Y0 + H + 14, C.muted, 11, "center"); });
      K.txt(k, "1", X0 - 6, py(1) + 4, C.muted, 10, "right"); K.txt(k, "0.5", X0 - 6, py(0.5) + 4, C.muted, 10, "right"); K.txt(k, "0", X0 - 6, py(0) + 4, C.muted, 10, "right");
      K.txt(k, "초록: 신호 몫 √ᾱ · 주황: 잡음 몫 √(1−ᾱ)", X0 + W, Y0 + 12, C.muted, 12, "right");
      var snr = a >= 1 ? Infinity : 10 * Math.log10(a / (1 - a));
      $("#difOut").innerHTML = "t = <b>" + t + "</b> · ᾱ = " + fmt(a, 3) + " · 신호 몫 √ᾱ = <b>" + fmt(sa, 3) + "</b> · 잡음 몫 √(1−ᾱ) = " + fmt(sn, 3) + " · SNR = <b>" + (isFinite(snr) ? (snr > 0 ? "+" : "") + fmt(snr, 1) + "dB" : "∞(잡음 없음)") + "</b>" +
        (t === 50 ? "<br>마지막 단계에도 신호가 √ᾱ ≈ " + fmt(sa, 2) + "만큼 남습니다. 생성할 때는 이 자리를 순수한 잡음으로 바꿔 출발합니다." : ""); }
    sl.addEventListener("input", draw);
    $("#difPlay").addEventListener("click", function () { K.play(scaled(xt, 0.8), SR); });
    $("#difAnim").addEventListener("click", function () { cancelAnimationFrame(raf); if (K.REDUCED) { sl.value = 50; draw(); return; } var t0 = performance.now();
      (function step(now) { var t = Math.min(50, Math.floor((now - t0) / 100)); if (+sl.value !== t) { sl.value = t; draw(); } if (t < 50) raf = requestAnimationFrame(step); })(t0); });
    draw();
  }

  /* ---------- 오늘의 목소리 ---------- */
  function initVoice() {
    var k = K.cv("vwCv"); if (!k) return; var who = "haru";
    var A = [["a", 0.7]];
    function draw() { K.clear(k); var W = (k.w - 70) / 2;
      var o = K.say(A, SR, K.VOICES[who], 1, 5), n = K.say(A, SR, K.VOICES3[who], 1, 5);
      spectro(k, o, 40, 8, W, k.h - 30, K.VOICES[who].name + " · 2회차 값"); spectro(k, n, 70 + W, 8, W, k.h - 30, K.VOICES[who].name + " · 오늘 값");
      var rows = ["haru", "sia", "moa"].map(function (w) { var a = vowelParts(K.VOICES[w], 0.7, 5), b = vowelParts(K.VOICES3[w], 0.7, 5), v3 = K.VOICES3[w];
        return "<tr" + (w === who ? ' style="background:#f4f6f9"' : "") + '><td style="color:' + v3.col + '"><b>' + v3.name + "</b></td><td>" + hnrTxt(a.hnr) + "</td><td>숨 " + fmt(v3.breath, 2) + " · α " + fmt(v3.breathAlpha, 1) + "</td><td><b>" + hnrTxt(b.hnr) + "</b></td></tr>"; });
      $("#vwOut").innerHTML = '<div class="scroll"><table class="t"><tr><th>캐릭터</th><th>2회차 HNR</th><th>오늘 설정</th><th>오늘 HNR</th></tr>' + rows.join("") + "</table></div>HNR은 같은 \"아\"를 배음과 숨으로 나눠 계산한 값입니다(필터가 선형이라 나눌 수 있음). 2회차의 모아 숨은 흰 잡음이었습니다."; }
    btnGroup("[data-vw]", function (b) { who = b.getAttribute("data-vw"); draw(); });
    $("#vwOld").addEventListener("click", function () { K.play(K.say(A, SR, K.VOICES[who], 1, 5), SR); });
    $("#vwNew").addEventListener("click", function () { K.play(K.say(A, SR, K.VOICES3[who], 1, 5), SR); });
    draw();
  }

  function boot() { initRng(); initBm(); initZig(); initCol(); initKas(); initBr(); initFr(); initDif(); initVoice(); K.initQuiz(); $$(".clip").forEach(K.initClip); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
