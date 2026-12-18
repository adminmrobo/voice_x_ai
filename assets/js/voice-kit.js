/* voice-kit.js — voice_x_ai 회차 페이지가 함께 쓰는 작은 도구 모음 (외부 라이브러리 없음)
   소리 재생, WAV 읽기, 듣기 클립, FFT·STFT·멜·DCT, 캔버스 그리기, 코드 합성 목소리('사아'). */
(function (W) {
  "use strict";
  var K = {};
  var TAU = Math.PI * 2;
  K.TAU = TAU;
  K.$ = function (s, r) { return (r || document).querySelector(s); };
  K.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  K.REDUCED = !!(W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches);
  K.C = { ink: "#1b2330", muted: "#5c6b7a", navy: "#1f3a5f", teal: "#0f8f84", amber: "#e8590c", red: "#c92a2a", line: "#dfe4ea", soft: "#f4f6f9",
    haru: "#0f8f84", sia: "#d6336c", moa: "#5f3dc4", c1: "#1971c2", c2: "#e8590c", c3: "#2f9e44" };
  K.FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  K.fmt = function (x, d) { return Number(x).toFixed(d == null ? 2 : d); };

  /* 난수 */
  K.mulberry = function (seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  K.gauss = function (r) { r = r || Math.random; var u1 = 1 - r(), u2 = r(); return Math.sqrt(-2 * Math.log(u1)) * Math.cos(TAU * u2); };

  /* 소리 재생: 한 번에 하나만 */
  var actx = null;
  K.current = null;
  K.ctx = function () {
    if (!actx) { var A = W.AudioContext || W.webkitAudioContext; if (!A) return null; actx = new A(); }
    if (actx.state === "suspended") actx.resume();
    return actx;
  };
  K.now = function () { return actx ? actx.currentTime : 0; };
  K.stop = function () { if (K.current) { try { K.current.stop(); } catch (e) {} K.current = null; } };
  K.play = function (data, sr, gain, onend) {
    var a = K.ctx(); if (!a) return null;
    K.stop();
    var buf = a.createBuffer(1, data.length, sr), ch = buf.getChannelData(0), g = gain == null ? 1 : gain;
    for (var i = 0; i < data.length; i++) ch[i] = Math.max(-1, Math.min(1, data[i] * g));
    var src = a.createBufferSource(); src.buffer = buf; src.connect(a.destination);
    src.onended = function () { if (K.current === src) K.current = null; if (onend) onend(); };
    src.start(); K.current = src;
    return { src: src, t0: a.currentTime, dur: data.length / sr };
  };
  K.fade = function (x, sr, ms) { var n = Math.min(Math.floor(sr * (ms || 20) / 1000), x.length >> 1); for (var i = 0; i < n; i++) { var w = i / n; x[i] *= w; x[x.length - 1 - i] *= w; } return x; };
  K.normalize = function (x, peak) { var m = 0, i; for (i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); if (m > 0) for (i = 0; i < x.length; i++) x[i] = x[i] / m * peak; return x; };

  /* WAV(16비트 PCM) 읽기 */
  K.parseWav = function (ab) {
    var dv = new DataView(ab), p = 12, sr = 22050, bits = 16, chs = 1, data = null;
    while (p + 8 <= dv.byteLength) {
      var id = String.fromCharCode(dv.getUint8(p), dv.getUint8(p + 1), dv.getUint8(p + 2), dv.getUint8(p + 3)), sz = dv.getUint32(p + 4, true);
      if (id === "fmt ") { chs = dv.getUint16(p + 10, true); sr = dv.getUint32(p + 12, true); bits = dv.getUint16(p + 22, true); }
      if (id === "data") { var n = Math.floor(sz / 2 / chs); data = new Float32Array(n); for (var i = 0; i < n; i++) data[i] = dv.getInt16(p + 8 + i * 2 * chs, true) / 32768; }
      p += 8 + sz + (sz & 1);
    }
    if (!data || bits !== 16) throw new Error("wav");
    return { sr: sr, data: data };
  };

  /* 캔버스 */
  K.cv = function (id) { var c = typeof id === "string" ? document.getElementById(id) : id; if (!c) return null; var g = c.getContext("2d"); return { c: c, g: g, w: c.width, h: c.height }; };
  K.clear = function (k, bg) { k.g.clearRect(0, 0, k.w, k.h); k.g.fillStyle = bg || "#fff"; k.g.fillRect(0, 0, k.w, k.h); };
  K.txt = function (k, s, x, y, col, size, align) { k.g.fillStyle = col || K.C.muted; k.g.font = (size || 13) + "px " + K.FONT; k.g.textAlign = align || "left"; k.g.fillText(s, x, y); };
  K.hline = function (k, x0, y0, x1, y1, col, lw) { k.g.strokeStyle = col || K.C.line; k.g.lineWidth = lw || 1; k.g.beginPath(); k.g.moveTo(x0, y0); k.g.lineTo(x1, y1); k.g.stroke(); };
  K.line = function (k, xs, ys, col, lw) { k.g.strokeStyle = col; k.g.lineWidth = lw || 2; k.g.beginPath(); for (var i = 0; i < xs.length; i++) { if (i) k.g.lineTo(xs[i], ys[i]); else k.g.moveTo(xs[i], ys[i]); } k.g.stroke(); };
  K.dot = function (k, x, y, r, col) { k.g.fillStyle = col; k.g.beginPath(); k.g.arc(x, y, r, 0, TAU); k.g.fill(); };
  /* 파형을 상자 안에 그린다(표본이 많으면 칸마다 최소·최대) */
  K.wave = function (k, data, x0, y0, w, h, col, s, e, scale) {
    s = s || 0; e = e == null ? data.length : e; scale = scale || 1;
    var mid = y0 + h / 2, n = e - s;
    k.g.fillStyle = col || K.C.navy;
    if (n > w * 2) {
      for (var x = 0; x < w; x++) {
        var lo = 1e9, hi = -1e9, a = s + Math.floor(x * n / w), b = s + Math.floor((x + 1) * n / w);
        for (var i = a; i < b; i++) { if (data[i] < lo) lo = data[i]; if (data[i] > hi) hi = data[i]; }
        k.g.fillRect(x0 + x, mid - hi * h / 2 * scale, 1, Math.max(1, (hi - lo) * h / 2 * scale));
      }
    } else {
      var xs = [], ys = []; for (var j = s; j < e; j++) { xs.push(x0 + (j - s) / Math.max(1, n - 1) * w); ys.push(mid - data[j] * h / 2 * scale); }
      K.line(k, xs, ys, col || K.C.navy, 1.6);
    }
  };

  /* 색 지도: 어두운 남색 → 청록 → 노랑 */
  var STOPS = [[11, 29, 58], [31, 58, 95], [15, 143, 132], [241, 182, 70], [255, 247, 214]];
  K.colormap = function (v) { v = Math.max(0, Math.min(1, v)) * (STOPS.length - 1); var i = Math.min(STOPS.length - 2, Math.floor(v)), f = v - i, a = STOPS[i], b = STOPS[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  /* 2차원 배열(열 = 시간, 행 = 아래→위)을 상자에 그림으로 */
  K.heat = function (k, cols, x0, y0, w, h, lo, hi) {
    if (!cols.length) return;
    var nr = cols[0].length, off = document.createElement("canvas"); off.width = cols.length; off.height = nr;
    var og = off.getContext("2d"), img = og.createImageData(cols.length, nr);
    for (var c = 0; c < cols.length; c++) for (var r = 0; r < nr; r++) {
      var rgb = K.colormap((cols[c][r] - lo) / (hi - lo)), p = ((nr - 1 - r) * cols.length + c) * 4;
      img.data[p] = rgb[0]; img.data[p + 1] = rgb[1]; img.data[p + 2] = rgb[2]; img.data[p + 3] = 255;
    }
    og.putImageData(img, 0, 0);
    k.g.imageSmoothingEnabled = false; k.g.drawImage(off, x0, y0, w, h); k.g.imageSmoothingEnabled = true;
  };

  /* FFT(제자리, 길이는 2의 거듭제곱) */
  K.fft = function (re, im) {
    var n = re.length, i, j, len;
    for (i = 1, j = 0; i < n; i++) { var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (len = 2; len <= n; len <<= 1) {
      var ang = -TAU / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
      for (i = 0; i < n; i += len) { var cr = 1, ci = 0; for (j = 0; j < half; j++) {
        var a = i + j, b = a + half, br = re[b] * cr - im[b] * ci, bi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - br; im[b] = im[a] - bi; re[a] += br; im[a] += bi;
        var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
    }
  };
  K.pow2 = function (n) { var p = 1; while (p < n) p <<= 1; return p; };
  K.window = function (type, n) {
    var w = new Float64Array(n);
    for (var i = 0; i < n; i++) w[i] = type === "rect" ? 1 : type === "hamming" ? 0.54 - 0.46 * Math.cos(TAU * i / (n - 1)) : 0.5 - 0.5 * Math.cos(TAU * i / (n - 1));
    return w;
  };
  /* 한 조각의 크기 스펙트럼(길이 nfft/2+1) */
  K.magSpec = function (x, start, n, win, nfft) {
    nfft = nfft || K.pow2(n); var re = new Float64Array(nfft), im = new Float64Array(nfft);
    for (var i = 0; i < n; i++) { var v = x[start + i]; re[i] = (v === undefined ? 0 : v) * win[i]; }
    K.fft(re, im);
    var m = new Float64Array(nfft / 2 + 1); for (i = 0; i <= nfft / 2; i++) m[i] = Math.hypot(re[i], im[i]);
    return m;
  };
  /* STFT: 조각 길이 n, 건너뛰기 hop, 결과는 열 배열 */
  K.stft = function (x, n, hop, type, nfft) {
    var win = K.window(type || "hann", n), cols = [];
    nfft = nfft || K.pow2(n);
    for (var s = 0; s + n <= x.length; s += hop) cols.push(K.magSpec(x, s, n, win, nfft));
    return { cols: cols, nfft: nfft };
  };
  K.db = function (m, floor) { return 20 * Math.log10(Math.max(m, floor || 1e-6)); };
  K.hz2mel = function (f) { return 2595 * Math.log10(1 + f / 700); };
  K.mel2hz = function (m) { return 700 * (Math.pow(10, m / 2595) - 1); };
  /* 멜 삼각 필터 nMel개 (nfft/2+1 칸 위에) */
  K.melBank = function (nMel, nfft, sr, fmin, fmax) {
    fmin = fmin || 0; fmax = fmax || sr / 2;
    var m0 = K.hz2mel(fmin), m1 = K.hz2mel(fmax), pts = [], bank = [];
    for (var i = 0; i < nMel + 2; i++) pts.push(K.mel2hz(m0 + (m1 - m0) * i / (nMel + 1)) / sr * nfft);
    for (i = 0; i < nMel; i++) {
      var f = new Float64Array(nfft / 2 + 1), a = pts[i], b = pts[i + 1], c = pts[i + 2];
      for (var k = 0; k <= nfft / 2; k++) { if (k > a && k <= b) f[k] = (k - a) / (b - a); else if (k > b && k < c) f[k] = (c - k) / (c - b); }
      bank.push({ w: f, lo: a, mid: b, hi: c });
    }
    return bank;
  };
  K.applyMel = function (mag, bank) { return bank.map(function (b) { var s = 0; for (var k = 0; k < mag.length; k++) if (b.w[k]) s += b.w[k] * mag[k] * mag[k]; return s; }); };
  K.dct = function (x, nOut) { var N = x.length, out = []; for (var k = 0; k < nOut; k++) { var s = 0; for (var n = 0; n < N; n++) s += x[n] * Math.cos(Math.PI / N * (n + 0.5) * k); out.push(s * Math.sqrt((k ? 2 : 1) / N)); } return out; };

  /* 코드 합성 목소리 — tools/voice_synth.py 와 같은 방법(소스-필터) */
  function resonator(x, F, B, sr) {
    var r = Math.exp(-Math.PI * B / sr), c1 = 2 * r * Math.cos(TAU * F / sr), c2 = -r * r, g = 1 - r, y1 = 0, y2 = 0, y = new Float32Array(x.length);
    for (var n = 0; n < x.length; n++) { var v = g * x[n] + c1 * y1 + c2 * y2; y[n] = v; y2 = y1; y1 = v; }
    return y;
  }
  function onePole(x, a) { var y = new Float32Array(x.length), p = 0; for (var n = 0; n < x.length; n++) { p = (1 - a) * x[n] + a * p; y[n] = p; } return y; }
  function env(n, sr, at, rl) { var e = new Float32Array(n).fill(1), a = Math.floor(sr * at), r = Math.floor(sr * rl); for (var i = 0; i < a; i++) e[i] = i / a; for (i = 0; i < r; i++) e[n - 1 - i] = i / r; return e; }
  function peakNorm(x, p) { return K.normalize(x, p); }
  K.saa = function (sr, f0, scale, seed) {
    sr = sr || 16000; f0 = f0 || 220; scale = scale || 1;
    var rnd = K.mulberry(seed || 1), g = function () { return K.gauss(rnd); };
    var sil = Math.floor(sr * 0.25), ns = Math.floor(sr * 0.18), na = Math.floor(sr * 0.5);
    // ㅅ: 화이트노이즈 → 차분 → 높은 공진
    var w = new Float32Array(ns), prev = 0; for (var i = 0; i < ns; i++) { var v = g(); w[i] = v - prev; prev = v; }
    var s = resonator(w, Math.min(5500, sr * 0.4), 2500, sr), es = env(ns, sr, 0.04, 0.03); for (i = 0; i < ns; i++) s[i] *= es[i]; peakNorm(s, 0.35);
    // 아: 펄스열 → 부드럽게 → 차분 → 포먼트 넷
    var p = new Float32Array(na), t = 0;
    while (true) { var pos = Math.floor(t * sr); if (pos >= na) break; p[pos] = 1; var f = f0 + (f0 * 0.92 - f0) * pos / na; t += 1 / f * (1 + 0.004 * g()); }
    p = onePole(onePole(p, 0.95), 0.95); var d = new Float32Array(na); prev = 0; for (i = 0; i < na; i++) { d[i] = p[i] - prev; prev = p[i]; }
    [[800, 80], [1200, 90], [2500, 120], [3500, 200]].forEach(function (fb) { if (fb[0] * scale < sr / 2) d = resonator(d, fb[0] * scale, fb[1], sr); });
    peakNorm(d, 1); var ea = env(na, sr, 0.03, 0.06); for (i = 0; i < na; i++) d[i] *= ea[i];
    var out = new Float32Array(sil * 2 + ns + na); out.set(s, sil); out.set(d, sil + ns);
    return { data: out, sr: sr, marks: { s: [sil, sil + ns], a: [sil + ns, sil + ns + na] } };
  };

  /* 듣기 클립: <div class="clip" data-src data-label> */
  K.initClip = function (el) {
    var src = el.getAttribute("data-src"), label = el.getAttribute("data-label") || "";
    el.innerHTML = '<div class="hd"><button type="button">▶ 듣기</button><span></span></div><canvas width="420" height="56" aria-hidden="true"></canvas>';
    K.$("span", el).textContent = label;
    var btn = K.$("button", el), k = K.cv(K.$("canvas", el)), wav = null;
    btn.setAttribute("aria-label", label + " 듣기");
    function draw(prog) {
      K.clear(k, K.C.soft); var mid = k.h / 2, d = wav.data, step = d.length / k.w;
      for (var x = 0; x < k.w; x++) { var lo = 1, hi = -1; for (var i = Math.floor(x * step); i < Math.floor((x + 1) * step); i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; }
        k.g.fillStyle = prog != null && x / k.w <= prog ? K.C.teal : "#9fb3c8"; k.g.fillRect(x, mid - hi * mid * 0.95, 1, Math.max(1, (hi - lo) * mid * 0.95)); }
      if (prog != null) { k.g.fillStyle = K.C.amber; k.g.fillRect(prog * k.w, 0, 2, k.h); }
    }
    fetch(src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function (ab) { wav = K.parseWav(ab); draw(); })
      .catch(function () { k.c.style.display = "none"; btn.style.display = "none"; var au = document.createElement("audio"); au.controls = true; au.preload = "none"; au.src = src; el.appendChild(au); });
    btn.addEventListener("click", function () {
      if (!wav) return;
      var h = K.play(wav.data, wav.sr, 1, function () { btn.textContent = "▶ 듣기"; draw(); });
      if (!h) return;
      K.$$(".clip .hd button").forEach(function (b) { if (b !== btn && b.textContent.indexOf("■") === 0) b.textContent = "▶ 듣기"; });
      btn.textContent = "■ 재생 중";
      (function tick() { if (K.current !== h.src) return; draw(Math.min(1, (K.now() - h.t0) / h.dur)); requestAnimationFrame(tick); })();
    });
  };

  /* 확인 퀴즈: <div class="quiz" data-answer> + .opts button + .fb + template */
  K.initQuiz = function () {
    K.$$(".quiz").forEach(function (q) {
      var ans = +q.dataset.answer, fb = K.$(".fb", q), ex = K.$("template", q).innerHTML;
      K.$$(".opts button", q).forEach(function (b, i) { b.type = "button"; b.addEventListener("click", function () {
        K.$$(".opts button", q).forEach(function (o) { o.classList.remove("on"); }); b.classList.add("on");
        fb.className = "fb " + (i === ans ? "ok" : "no");
        fb.innerHTML = i === ans ? "맞았습니다. " + ex : "다시 한 번 볼까요? 여기서 헷갈리는 분이 많습니다.";
      }); });
    });
  };

  W.VK = K;
})(window);
