/* 0회차 · 소리를 읽는 수학·통계 — 실험 패널 스크립트 (외부 라이브러리 없음) */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var C = { ink: "#1b2330", muted: "#5c6b7a", navy: "#1f3a5f", teal: "#0f8f84", amber: "#e8590c", line: "#dfe4ea", soft: "#f4f6f9",
    haru: "#0f8f84", sia: "#d6336c", moa: "#5f3dc4", c1: "#1971c2", c2: "#e8590c", c3: "#2f9e44" };
  var FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
  var TAU = Math.PI * 2;

  /* ---------- 공통: 난수, 소리 재생 ---------- */
  function mulberry(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var rand = mulberry(20261218);
  function gauss(r) { r = r || Math.random; var u1 = 1 - r(), u2 = r(); return Math.sqrt(-2 * Math.log(u1)) * Math.cos(TAU * u2); }

  var actx = null, current = null;
  function ctx() {
    if (!actx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; actx = new A(); }
    if (actx.state === "suspended") actx.resume();
    return actx;
  }
  function stopAll() { if (current) { try { current.stop(); } catch (e) {} current = null; } }
  function playSamples(data, sr, gain, onend) {
    var a = ctx(); if (!a) return null;
    stopAll();
    var buf = a.createBuffer(1, data.length, sr);
    var ch = buf.getChannelData(0), g = gain == null ? 1 : gain;
    for (var i = 0; i < data.length; i++) ch[i] = Math.max(-1, Math.min(1, data[i] * g));
    var src = a.createBufferSource(); src.buffer = buf; src.connect(a.destination);
    src.onended = function () { if (current === src) current = null; if (onend) onend(); };
    src.start(); current = src;
    return { src: src, t0: a.currentTime, dur: data.length / sr };
  }
  function fadeEdges(x, sr, ms) { var n = Math.min(Math.floor(sr * (ms || 20) / 1000), x.length >> 1); for (var i = 0; i < n; i++) { var w = i / n; x[i] *= w; x[x.length - 1 - i] *= w; } return x; }
  function normalize(x, peak) { var m = 0; for (var i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); if (m > 0) for (i = 0; i < x.length; i++) x[i] = x[i] / m * peak; return x; }
  function harmonicTone(f0, tilt, dur, sr) {
    var n = Math.floor(sr * dur), x = new Float32Array(n);
    for (var k = 1; k <= 12; k++) { if (k * f0 >= sr / 2) break; var a = 1 / Math.pow(k, tilt); for (var i = 0; i < n; i++) x[i] += a * Math.sin(TAU * k * f0 * i / sr); }
    return x;
  }

  /* ---------- 공통: 캔버스 ---------- */
  function cv(id) { var c = document.getElementById(id); if (!c) return null; var g = c.getContext("2d"); g.font = "14px " + FONT; return { c: c, g: g, w: c.width, h: c.height }; }
  function clear(k) { k.g.clearRect(0, 0, k.w, k.h); k.g.fillStyle = "#fff"; k.g.fillRect(0, 0, k.w, k.h); }
  function txt(k, s, x, y, col, size, align) { k.g.fillStyle = col || C.muted; k.g.font = (size || 13) + "px " + FONT; k.g.textAlign = align || "left"; k.g.fillText(s, x, y); }
  function axisLine(k, x0, y0, x1, y1, col) { k.g.strokeStyle = col || C.line; k.g.lineWidth = 1; k.g.beginPath(); k.g.moveTo(x0, y0); k.g.lineTo(x1, y1); k.g.stroke(); }
  function plotLine(k, xs, ys, col, lw) { k.g.strokeStyle = col; k.g.lineWidth = lw || 2; k.g.beginPath(); for (var i = 0; i < xs.length; i++) { if (i) k.g.lineTo(xs[i], ys[i]); else k.g.moveTo(xs[i], ys[i]); } k.g.stroke(); }
  function fmt(x, d) { return Number(x).toFixed(d == null ? 2 : d); }

  /* ---------- 듣기 클립: WAV를 직접 읽어 파형 + 재생 위치 ---------- */
  function parseWav(ab) {
    var dv = new DataView(ab), p = 12, sr = 22050, bits = 16, chs = 1, data = null;
    while (p + 8 <= dv.byteLength) {
      var id = String.fromCharCode(dv.getUint8(p), dv.getUint8(p + 1), dv.getUint8(p + 2), dv.getUint8(p + 3)), sz = dv.getUint32(p + 4, true);
      if (id === "fmt ") { chs = dv.getUint16(p + 10, true); sr = dv.getUint32(p + 12, true); bits = dv.getUint16(p + 22, true); }
      if (id === "data") { var n = Math.floor(sz / 2 / chs); data = new Float32Array(n); for (var i = 0; i < n; i++) data[i] = dv.getInt16(p + 8 + i * 2 * chs, true) / 32768; }
      p += 8 + sz + (sz & 1);
    }
    if (!data || bits !== 16) throw new Error("wav");
    return { sr: sr, data: data };
  }
  function drawClip(k, data, prog) {
    clear(k); k.g.fillStyle = C.soft; k.g.fillRect(0, 0, k.w, k.h);
    var mid = k.h / 2, step = data.length / k.w;
    for (var x = 0; x < k.w; x++) {
      var lo = 1, hi = -1, s = Math.floor(x * step), e = Math.floor((x + 1) * step);
      for (var i = s; i < e; i++) { if (data[i] < lo) lo = data[i]; if (data[i] > hi) hi = data[i]; }
      k.g.fillStyle = prog != null && x / k.w <= prog ? C.teal : "#9fb3c8";
      k.g.fillRect(x, mid - hi * mid * 0.95, 1, Math.max(1, (hi - lo) * mid * 0.95));
    }
    if (prog != null) { k.g.fillStyle = C.amber; k.g.fillRect(prog * k.w, 0, 2, k.h); }
  }
  function initClip(el) {
    var src = el.getAttribute("data-src"), label = el.getAttribute("data-label") || "";
    el.innerHTML = '<div class="hd"><button type="button">▶ 듣기</button><span></span></div><canvas width="420" height="56" aria-hidden="true"></canvas>';
    $("span", el).textContent = label;
    var btn = $("button", el), k = { c: $("canvas", el) }; k.g = k.c.getContext("2d"); k.w = k.c.width; k.h = k.c.height;
    var wav = null;
    btn.setAttribute("aria-label", label + " 듣기");
    fetch(src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function (ab) { wav = parseWav(ab); drawClip(k, wav.data); })
      .catch(function () { // 파일을 직접 연 경우 등: 기본 재생기로 대신한다
        k.c.style.display = "none"; btn.style.display = "none";
        var au = document.createElement("audio"); au.controls = true; au.preload = "none"; au.src = src; el.appendChild(au);
      });
    btn.addEventListener("click", function () {
      if (!wav) return;
      var h = playSamples(wav.data, wav.sr, 1, function () { btn.textContent = "▶ 듣기"; drawClip(k, wav.data); });
      if (!h) return;
      $$(".clip button").forEach(function (b) { if (b !== btn && b.textContent.indexOf("■") === 0) b.textContent = "▶ 듣기"; });
      btn.textContent = "■ 재생 중";
      (function tick() { if (current !== h.src) return; var p = (actx.currentTime - h.t0) / h.dur; drawClip(k, wav.data, Math.min(1, p)); requestAnimationFrame(tick); })();
    });
  }

  /* ---------- 큰 그림 지도 ---------- */
  function initMap() {
    var svg = $("#mapSvg"); if (!svg) return;
    var NS = "http://www.w3.org/2000/svg";
    var concepts = ["사인파·삼각함수", "로그와 데시벨", "복소수·오일러 공식", "푸리에 변환", "벡터와 거리", "조건부 확률·베이즈", "균등·정규분포", "자기상관·PSD", "마르코프 체인", "최대우도·경사하강법"];
    var uses = ["소리 = 사인파의 합, 높이 F0", "소리 크기, 로그 멜", "크기와 위상, Griffin-Lim", "파형 ↔ 스펙트럼, STFT", "MFCC, DTW, 화자 임베딩", "HMM, 가장 그럴듯한 문장", "Box-Muller, 화이트 잡음", "화이트·핑크·브라운 노이즈", "HMM, WaveNet 자기회귀", "Baum-Welch, 신경망 학습"];
    var acts = [{ t: "1막 듣는 기계 (인식)", s: "1~4회차 · FFT·MFCC·HMM·CTC·Whisper", y: 30, col: C.c1 },
      { t: "2막 소리의 원재료 (노이즈)", s: "5회차 · Box-Muller·Ziggurat·Kasdin", y: 180, col: C.c3 },
      { t: "3막 말하는 기계 (생성)", s: "6~8회차 · 소스-필터·WaveNet·DiffWave", y: 330, col: C.c2 }];
    var links = [[0], [0], [0, 2], [0], [0, 2], [0], [1], [1], [0, 2], [0, 2]];
    function el(n, a, p) { var e = document.createElementNS(NS, n); for (var key in a) e.setAttribute(key, a[key]); (p || svg).appendChild(e); return e; }
    var gEdges = el("g", {}), sel = -1;
    var edges = [];
    links.forEach(function (ls, i) { ls.forEach(function (a) {
      var y1 = 22 + i * 44 + 17, y2 = acts[a].y + 50;
      edges.push({ i: i, a: a, e: el("path", { d: "M330 " + y1 + " C 440 " + y1 + ", 450 " + y2 + ", 560 " + y2, fill: "none", stroke: C.line, "stroke-width": 2 }, gEdges) });
    }); });
    var boxes = concepts.map(function (c, i) {
      var g = el("g", { tabindex: 0, role: "button", "aria-label": c + ": " + uses[i], style: "cursor:pointer" });
      var r = el("rect", { x: 10, y: 22 + i * 44, width: 320, height: 34, rx: 9, fill: "#fff", stroke: C.navy, "stroke-width": 1.5 }, g);
      var t = el("text", { x: 22, y: 22 + i * 44 + 22, "font-size": 15, fill: C.navy, "font-family": FONT }, g); t.textContent = (i + 1) + ". " + c;
      function act() {
        if (sel === i) { location.hash = "#s" + (i + 1); return; }
        sel = i; render();
        $("#mapNote").textContent = c + " → " + uses[i] + ". 한 번 더 누르면 단계 " + (i + 1) + "로 갑니다.";
      }
      g.addEventListener("click", act);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
      return r;
    });
    var actRects = acts.map(function (a) {
      var r = el("rect", { x: 560, y: a.y, width: 330, height: 100, rx: 14, fill: "#fff", stroke: a.col, "stroke-width": 2 });
      var t = el("text", { x: 578, y: a.y + 40, "font-size": 17, "font-weight": 700, fill: a.col, "font-family": FONT }); t.textContent = a.t;
      var s = el("text", { x: 578, y: a.y + 70, "font-size": 13, fill: C.muted, "font-family": FONT }); s.textContent = a.s;
      return r;
    });
    function render() {
      boxes.forEach(function (r, i) { r.setAttribute("fill", i === sel ? C.navy : "#fff"); r.nextSibling.setAttribute("fill", i === sel ? "#fff" : C.navy); });
      edges.forEach(function (o) { var on = o.i === sel; o.e.setAttribute("stroke", on ? acts[o.a].col : (sel < 0 ? "#c9d3de" : C.line)); o.e.setAttribute("stroke-width", on ? 4 : 2); });
      actRects.forEach(function (r, a) { var on = sel >= 0 && links[sel].indexOf(a) >= 0; r.setAttribute("fill", on ? "#f4f8ff" : "#fff"); r.setAttribute("stroke-width", on ? 4 : 2); });
    }
    render();
  }

  /* ---------- 단계 1·4: 사인파 합성기와 스펙트럼 ---------- */
  var synth = { comps: [{ f: 220, a: 1 }, { f: 440, a: 0.5 }, { f: 880, a: 0.25 }], anim: 3, noise: false };
  var COMP_COL = [C.c1, C.c2, C.c3];
  var PRESETS = { oct: [[220, 1], [440, 0.5], [880, 0.25]], chord: [[220, 1], [277.18, 1], [329.63, 1]], beat: [[220, 1], [223, 1], [880, 0]] };
  function synthSample(t, upto) {
    var y = 0; synth.comps.forEach(function (c, i) { var w = Math.max(0, Math.min(1, (upto == null ? 3 : upto) - i)); y += w * c.a * Math.sin(TAU * c.f * t); }); return y;
  }
  function drawSynth() {
    var k = cv("synthCv"); if (!k) return; clear(k);
    var T = 0.02, top = 20, h = 70, x0 = 60, x1 = k.w - 20;
    // 위: 세 사인파
    synth.comps.forEach(function (c, i) {
      var yc = top + 30 + i * 0, xs = [], ys = [];
      for (var p = 0; p <= 600; p++) { var t = p / 600 * T; xs.push(x0 + (x1 - x0) * p / 600); ys.push(top + 40 + i * 0 - c.a * 30 * Math.sin(TAU * c.f * t)); }
      k.g.globalAlpha = Math.max(0.12, Math.min(1, synth.anim - i)) * 0.9;
      plotLine(k, xs, ys, COMP_COL[i], 1.5);
    });
    k.g.globalAlpha = 1;
    txt(k, "재료(세 사인파)", 8, 18, C.muted, 12);
    // 아래: 합
    var mid = 200, xs2 = [], ys2 = [], amax = synth.comps.reduce(function (s, c) { return s + c.a; }, 0) || 1;
    axisLine(k, x0, mid, x1, mid);
    for (var p = 0; p <= 900; p++) { var t = p / 900 * T; xs2.push(x0 + (x1 - x0) * p / 900); ys2.push(mid - synthSample(t, synth.anim) / amax * 80); }
    plotLine(k, xs2, ys2, C.navy, 2.5);
    txt(k, "합(우리가 듣는 소리)", 8, 108, C.navy, 12);
    for (var ms = 0; ms <= 20; ms += 5) txt(k, ms + "ms", x0 + (x1 - x0) * ms / 20, k.h - 6, C.muted, 12, "center");
  }
  function synthReport() {
    var cs = synth.comps.filter(function (c) { return c.a > 0.01; });
    var fs = cs.map(function (c) { return c.f; }).sort(function (a, b) { return a - b; });
    var msg = "지금 재료: " + cs.map(function (c) { return fmt(c.f, 0) + "Hz×" + fmt(c.a, 2); }).join(" + ") + ". ";
    var beat = null;
    for (var i = 1; i < fs.length; i++) if (fs[i] - fs[i - 1] > 0 && fs[i] - fs[i - 1] < 15) beat = fs[i] - fs[i - 1];
    var integer = fs.length > 1 && fs.every(function (f) { var r = f / fs[0]; return Math.abs(r - Math.round(r)) < 0.01; });
    if (beat) msg += "두 진동수가 " + fmt(beat, 0) + "Hz 차이라서 크기가 1초에 <b>" + fmt(beat, 0) + "번 출렁이는 맥놀이</b>가 들립니다.";
    else if (integer) msg += "모두 " + fmt(fs[0], 0) + "Hz의 정수배(배음)라서 <b>한 덩어리의 " + fmt(fs[0], 0) + "Hz 소리</b>로 들립니다.";
    else if (fs.length > 1) msg += "정수배가 아니라서 <b>여러 음이 겹친 화음</b>처럼 따로 들립니다.";
    else msg += "사인파 하나뿐인 <b>순음</b>입니다.";
    $("#synthOut").innerHTML = msg;
  }
  function synthBuffer(dur, sr, noise) {
    var n = Math.floor(sr * dur), x = new Float32Array(n);
    for (var i = 0; i < n; i++) x[i] = synthSample(i / sr) + (noise ? 0.35 * gauss() : 0);
    return normalize(fadeEdges(x, sr, 25), 0.5);
  }
  function fft(re, im) { // 제자리 기수-2 FFT
    var n = re.length;
    for (var i = 1, j = 0; i < n; i++) { var bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var len = 2; len <= n; len <<= 1) {
      var ang = -TAU / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) { var cr = 1, ci = 0; for (j = 0; j < len / 2; j++) {
        var ar = re[i + j], ai = im[i + j], br = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, bi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
        re[i + j] = ar + br; im[i + j] = ai + bi; re[i + j + len / 2] = ar - br; im[i + j + len / 2] = ai - bi;
        var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
    }
  }
  function drawSpec() {
    var k = cv("specCv"); if (!k) return; clear(k);
    var sr = 8000, N = 4096, re = new Float64Array(N), im = new Float64Array(N), nr = mulberry(7);
    for (var i = 0; i < N; i++) { var w = 0.5 - 0.5 * Math.cos(TAU * i / (N - 1)); re[i] = (synthSample(i / sr) + (synth.noise ? 0.35 * gauss(nr) : 0)) * w; }
    // 위: 파형 30ms
    var x0 = 60, x1 = k.w - 20, xs = [], ys = [], amax = synth.comps.reduce(function (s, c) { return s + c.a; }, 0) + (synth.noise ? 1 : 0);
    axisLine(k, x0, 70, x1, 70);
    for (i = 0; i < 240; i++) { xs.push(x0 + (x1 - x0) * i / 240); ys.push(70 - (re[i + 1000] / (0.5 - 0.5 * Math.cos(TAU * (i + 1000) / (N - 1)))) / amax * 50); }
    plotLine(k, xs, ys, C.navy, 1.8);
    txt(k, "파형 30ms", 8, 18, C.navy, 12);
    fft(re, im);
    var fmax = 1100, kmax = Math.floor(fmax / sr * N), mags = [], mm = 0;
    for (i = 0; i <= kmax; i++) { var m = Math.hypot(re[i], im[i]); mags.push(m); mm = Math.max(mm, m); }
    var base = 320, top = 150;
    axisLine(k, x0, base, x1, base, C.muted);
    k.g.fillStyle = C.teal;
    for (i = 0; i <= kmax; i++) { var hgt = mags[i] / mm * (base - top); var x = x0 + (x1 - x0) * i / kmax; k.g.fillRect(x, base - hgt, Math.max(1.5, (x1 - x0) / kmax), hgt); }
    for (var f = 0; f <= 1000; f += 200) txt(k, f + "Hz", x0 + (x1 - x0) * (f / sr * N) / kmax, base + 16, C.muted, 12, "center");
    txt(k, "스펙트럼: 진동수마다 섞인 양", 8, 140, C.teal, 12);
    // 봉우리 찾기
    var peaks = [];
    for (i = 2; i < kmax - 2; i++) if (mags[i] > mm * 0.2 && mags[i] >= mags[i - 1] && mags[i] >= mags[i + 1] && mags[i] >= mags[i - 2] && mags[i] >= mags[i + 2]) peaks.push(i * sr / N);
    var o = $("#specOut");
    if (o) o.innerHTML = "막대 봉우리 <b>" + peaks.length + "개</b>: " + peaks.map(function (p) { return fmt(p, 0) + "Hz"; }).join(", ") + (synth.noise ? ". 잡음은 바닥에 고르게 깔리고, 봉우리는 그대로 남습니다." : ".") +
      (peaks.length < synth.comps.filter(function (c) { return c.a > 0.01; }).length ? " 진동수가 너무 가까운 재료는 이 길이(약 0.5초)로는 한 봉우리로 붙어 보입니다." : "");
  }
  function buildSynthCtl() {
    var box = $("#synthCtl"); if (!box) return;
    synth.comps.forEach(function (c, i) {
      var wrap = document.createElement("div"); wrap.className = "ctl"; wrap.style.margin = "0"; wrap.style.width = "100%";
      wrap.innerHTML = '<b style="color:' + COMP_COL[i] + '">사인파 ' + (i + 1) + '</b>' +
        '<label>진동수 <input type="range" min="100" max="1000" step="1" data-i="' + i + '" data-k="f"><output></output></label>' +
        '<label>진폭 <input type="range" min="0" max="1" step="0.05" data-i="' + i + '" data-k="a"><output></output></label>';
      box.appendChild(wrap);
    });
    $$("input", box).forEach(function (inp) {
      inp.addEventListener("input", function () { synth.comps[+inp.dataset.i][inp.dataset.k] = +inp.value; synth.anim = 3; syncSynth(false); });
    });
  }
  function syncSynth(setInputs) {
    $$("#synthCtl input").forEach(function (inp) {
      var c = synth.comps[+inp.dataset.i];
      if (setInputs !== false) inp.value = c[inp.dataset.k];
      inp.nextElementSibling.textContent = inp.dataset.k === "f" ? fmt(c.f, 0) + "Hz" : fmt(c.a, 2);
    });
    drawSynth(); synthReport(); drawSpec();
  }
  function initSynth() {
    buildSynthCtl(); syncSynth(true);
    $$("[data-preset]").forEach(function (b) { b.addEventListener("click", function () {
      PRESETS[b.dataset.preset].forEach(function (p, i) { synth.comps[i].f = p[0]; synth.comps[i].a = p[1]; });
      synth.anim = 3; syncSynth(true);
    }); });
    $("#synthPlay").addEventListener("click", function () { playSamples(synthBuffer(1.6, 22050, false), 22050, 1); });
    $("#synthStop").addEventListener("click", stopAll);
    $("#synthAnim").addEventListener("click", function () {
      if (REDUCED) { synth.anim = (synth.anim >= 3 ? 1 : synth.anim + 1); drawSynth(); return; }
      var t0 = performance.now();
      (function f(now) { synth.anim = Math.min(3, (now - t0) / 1200 + 0.0001); drawSynth(); if (synth.anim < 3) requestAnimationFrame(f); })(t0);
    });
    $("#specNoise").addEventListener("click", function () { synth.noise = !synth.noise; this.classList.toggle("on", synth.noise); this.textContent = synth.noise ? "잡음 빼기" : "잡음 조금 섞기"; drawSpec(); });
    $("#specPlay").addEventListener("click", function () { playSamples(synthBuffer(1.6, 22050, synth.noise), 22050, 1); });
  }

  /* ---------- 단계 2: 데시벨 ---------- */
  function initDb() {
    var k = cv("dbCv"), inp = $("#dbA"); if (!k) return;
    function draw() {
      var A = +inp.value, db = 20 * Math.log10(A); clear(k);
      var x0 = 70, x1 = k.w - 30, y0 = 20, y1 = k.h - 40;
      function X(a) { return x0 + (x1 - x0) * a; } function Y(d) { return y0 + (y1 - y0) * (-d / 60); }
      for (var d = 0; d >= -60; d -= 12) { axisLine(k, x0, Y(d), x1, Y(d)); txt(k, d + "dB", x0 - 8, Y(d) + 4, C.muted, 12, "right"); }
      for (var a = 0; a <= 1.001; a += 0.25) txt(k, fmt(a, 2), X(a), k.h - 18, C.muted, 12, "center");
      txt(k, "진폭 A", x1, k.h - 4, C.muted, 12, "right");
      var xs = [], ys = []; for (var i = 1; i <= 400; i++) { var aa = i / 400; xs.push(X(aa)); ys.push(Y(Math.max(-60, 20 * Math.log10(aa)))); }
      plotLine(k, xs, ys, C.teal, 2.5);
      [1, 0.5, 0.25, 0.125].forEach(function (aa) { k.g.fillStyle = C.navy; k.g.beginPath(); k.g.arc(X(aa), Y(20 * Math.log10(aa)), 3.5, 0, TAU); k.g.fill(); });
      k.g.fillStyle = C.amber; k.g.beginPath(); k.g.arc(X(A), Y(Math.max(-60, db)), 7, 0, TAU); k.g.fill();
      $("#dbAo").textContent = fmt(A, 3);
      var halves = Math.log2(1 / A);
      $("#dbOut").innerHTML = "진폭 " + fmt(A, 3) + " → <b>" + fmt(db, 1) + "dB</b>. 최대치에서 절반으로 약 " + fmt(halves, 1) + "번 줄인 크기이고, 한 번에 약 6dB씩 내려갑니다. 남색 점은 1, 0.5, 0.25, 0.125입니다. 진폭으로는 점점 촘촘하지만 dB로는 같은 간격입니다.";
    }
    inp.addEventListener("input", draw); draw();
    $("#dbPlay").addEventListener("click", function () {
      var sr = 22050, n = sr * 1.2, x = new Float32Array(n); for (var i = 0; i < n; i++) x[i] = Math.sin(TAU * 440 * i / sr);
      playSamples(fadeEdges(x, sr, 25), sr, 0.5 * +inp.value);
    });
  }

  /* ---------- 단계 3: 도는 화살표 ---------- */
  function initPhasor() {
    var k = cv("phCv"); if (!k) return;
    var F = $("#phF"), A = $("#phA"), P = $("#phP"), run = !REDUCED, t = 0, last = null, btn = $("#phRun");
    btn.textContent = run ? "멈춤" : "움직이기";
    function draw() {
      var f = +F.value, a = +A.value, ph = +P.value * Math.PI / 180; clear(k);
      $("#phFo").textContent = "×" + fmt(f, 2); $("#phAo").textContent = fmt(a, 2); $("#phPo").textContent = P.value + "°";
      var cx = 150, cy = 150, R = 120;
      k.g.strokeStyle = C.line; k.g.lineWidth = 1; k.g.beginPath(); k.g.arc(cx, cy, R * a, 0, TAU); k.g.stroke();
      axisLine(k, cx - R - 10, cy, cx + R + 10, cy); axisLine(k, cx, cy - R - 10, cx, cy + R + 10);
      txt(k, "실수 축", cx + R + 6, cy - 6, C.muted, 11, "right"); txt(k, "i 축", cx + 6, 22, C.muted, 11);
      var th = TAU * f * t + ph, px = cx + R * a * Math.cos(th), py = cy - R * a * Math.sin(th);
      k.g.strokeStyle = C.navy; k.g.lineWidth = 3; k.g.beginPath(); k.g.moveTo(cx, cy); k.g.lineTo(px, py); k.g.stroke();
      k.g.fillStyle = C.amber; k.g.beginPath(); k.g.arc(px, py, 6, 0, TAU); k.g.fill();
      var x0 = 320, x1 = k.w - 20;
      k.g.setLineDash([4, 4]); axisLine(k, px, py, x0, py, C.amber); k.g.setLineDash([]);
      axisLine(k, x0, cy, x1, cy);
      var xs = [], ys = [];
      for (var i = 0; i <= 400; i++) { var tt = t - i / 400 * 2; xs.push(x0 + (x1 - x0) * i / 400); ys.push(cy - R * a * Math.sin(TAU * f * tt + ph)); }
      plotLine(k, xs, ys, C.teal, 2.5);
      txt(k, "← 지금", x0 + 4, 290, C.muted, 12); txt(k, "2초 전", x1, 290, C.muted, 12, "right");
      txt(k, "그림자(세로 위치)가 시간에 따라 그리는 사인파", x0 + 4, 20, C.teal, 13);
    }
    function loop(now) { if (!run) { last = null; return; } if (last != null) t += (now - last) / 1000; last = now; draw(); requestAnimationFrame(loop); }
    [F, A, P].forEach(function (e) { e.addEventListener("input", draw); });
    btn.addEventListener("click", function () { run = !run; btn.textContent = run ? "멈춤" : "움직이기"; if (run) requestAnimationFrame(loop); else if (REDUCED) { t += 0.125; draw(); } });
    draw(); if (run) requestAnimationFrame(loop);
  }

  /* ---------- 단계 5: 목소리 지도 ---------- */
  function initVec() {
    var k = cv("vecCv"); if (!k) return;
    var pts = [{ n: "하루", x: 220, y: 0.5, c: C.haru }, { n: "시아", x: 262, y: 0.75, c: C.sia }, { n: "모아", x: 196, y: 0.3, c: C.moa }];
    var q = { x: 228, y: 0.28 }, scaled = false;
    function sd(arr) { var m = arr.reduce(function (s, v) { return s + v; }, 0) / arr.length; return Math.sqrt(arr.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / arr.length); }
    var sx = sd(pts.map(function (p) { return p.x; })), sy = sd(pts.map(function (p) { return p.y; }));
    var x0 = 70, x1 = k.w - 30, y0 = 20, y1 = k.h - 40, FX = [150, 320];
    function X(v) { return x0 + (x1 - x0) * (v - FX[0]) / (FX[1] - FX[0]); } function Y(v) { return y1 - (y1 - y0) * v; }
    function dist(p, s) { var dx = p.x - q.x, dy = p.y - q.y; if (s) { dx /= sx; dy /= sy; } return Math.sqrt(dx * dx + dy * dy); }
    function draw() {
      clear(k);
      for (var f = 150; f <= 320; f += 25) { axisLine(k, X(f), y0, X(f), y1); txt(k, f + "Hz", X(f), k.h - 18, C.muted, 12, "center"); }
      for (var b = 0; b <= 1.001; b += 0.25) { axisLine(k, x0, Y(b), x1, Y(b)); txt(k, fmt(b, 2), x0 - 8, Y(b) + 4, C.muted, 12, "right"); }
      var ds = pts.map(function (p) { return dist(p, scaled); }), best = ds.indexOf(Math.min.apply(null, ds));
      pts.forEach(function (p, i) {
        k.g.strokeStyle = i === best ? p.c : "#c9d3de"; k.g.lineWidth = i === best ? 3 : 1.5; k.g.setLineDash(i === best ? [] : [5, 5]);
        k.g.beginPath(); k.g.moveTo(X(q.x), Y(q.y)); k.g.lineTo(X(p.x), Y(p.y)); k.g.stroke(); k.g.setLineDash([]);
        k.g.fillStyle = p.c; k.g.beginPath(); k.g.arc(X(p.x), Y(p.y), 10, 0, TAU); k.g.fill();
        txt(k, p.n, X(p.x) + 14, Y(p.y) + 5, p.c, 15);
      });
      k.g.fillStyle = C.ink; k.g.beginPath(); k.g.arc(X(q.x), Y(q.y), 8, 0, TAU); k.g.fill();
      txt(k, "?", X(q.x), Y(q.y) - 14, C.ink, 16, "center");
      var raw = pts.map(function (p) { return dist(p, false); }), sc = pts.map(function (p) { return dist(p, true); });
      var rb = raw.indexOf(Math.min.apply(null, raw)), sb = sc.indexOf(Math.min.apply(null, sc));
      $("#vecOut").innerHTML = "정체 모를 목소리: 높이 " + fmt(q.x, 0) + "Hz, 밝기 " + fmt(q.y, 2) + ".<br>" +
        "그대로 잰 거리: " + pts.map(function (p, i) { return p.n + " " + fmt(raw[i], 1); }).join(" · ") + " → 가장 가까운 목소리 <b>" + pts[rb].n + "</b><br>" +
        "눈금 맞춘 거리: " + pts.map(function (p, i) { return p.n + " " + fmt(sc[i], 2); }).join(" · ") + " → 가장 가까운 목소리 <b>" + pts[sb].n + "</b>" +
        (rb !== sb ? "<br>눈금을 맞추자 답이 바뀌었습니다. 그대로 잰 거리는 거의 높이만 보고 있었습니다." : "");
    }
    k.c.addEventListener("click", function (e) {
      var r = k.c.getBoundingClientRect(), mx = (e.clientX - r.left) * k.w / r.width, my = (e.clientY - r.top) * k.h / r.height;
      q.x = Math.max(FX[0], Math.min(FX[1], FX[0] + (mx - x0) / (x1 - x0) * (FX[1] - FX[0]))); q.y = Math.max(0, Math.min(1, (y1 - my) / (y1 - y0))); draw();
    });
    $("#vecScale").addEventListener("click", function () { scaled = !scaled; this.classList.toggle("on", scaled); this.textContent = "눈금 맞추기: " + (scaled ? "켬" : "끔"); draw(); });
    draw();
  }

  /* ---------- 단계 6: 베이즈 ---------- */
  function initBayes() {
    var k = cv("bayesCv"); if (!k) return;
    var P = $("#bP"), S = $("#bS"), F = $("#bF");
    function draw() {
      var p = +P.value, s = +S.value, f = +F.value;
      $("#bPo").textContent = fmt(p, 2); $("#bSo").textContent = fmt(s, 2); $("#bFo").textContent = fmt(f, 2);
      var nS = Math.round(1000 * p), nSN = Math.round(nS * s), nO = 1000 - nS, nON = Math.round(nO * f);
      clear(k);
      var cols = 50, cell = 15, ox = 75, oy = 12;
      for (var i = 0; i < 1000; i++) {
        var col, isS = i < nS;
        if (isS) col = i < nSN ? C.teal : "#a6d8d3"; else col = (i - nS) < nON ? C.amber : "#e9ecef";
        k.g.fillStyle = col; k.g.fillRect(ox + (i % cols) * cell, oy + Math.floor(i / cols) * (cell - 4), cell - 2, cell - 6);
      }
      var post = nSN / Math.max(1, nSN + nON);
      $("#bayesOut").innerHTML = "<span style='color:" + C.teal + "'>■</span> ㅅ이고 잡음 무늬 " + nSN + "개 · <span style='color:#7cc4bc'>■</span> ㅅ인데 무늬 없음 " + (nS - nSN) + "개 · " +
        "<span style='color:" + C.amber + "'>■</span> ㅅ이 아닌데 잡음 무늬 " + nON + "개 · <span style='color:#adb5bd'>■</span> 나머지 " + (nO - nON) + "개<br>" +
        "잡음 무늬가 나온 조각 " + (nSN + nON) + "개 중 ㅅ은 " + nSN + "개 → <b>P(ㅅ|잡음) ≈ " + fmt(post * 100, 1) + "%</b> (주판봇의 답은 " + fmt(s * 100, 0) + "%)";
    }
    [P, S, F].forEach(function (e) { e.addEventListener("input", draw); }); draw();
  }

  /* ---------- 단계 7: 분포 ---------- */
  function initHist() {
    var k = cv("histCv"); if (!k) return;
    var mode = "uni", samples = [], timer = null;
    var THEORY = { uni: { m: 0.5, v: 1 / 12, lo: 0, hi: 1, n: "0~1 균등 난수" }, sum: { m: 0, v: 1, lo: -4, hi: 4, n: "균등 난수 12개의 합 − 6" }, bm: { m: 0, v: 1, lo: -4, hi: 4, n: "Box-Muller 정규 난수" } };
    function draw1() {
      if (mode === "uni") return Math.random();
      if (mode === "sum") { var s = 0; for (var i = 0; i < 12; i++) s += Math.random(); return s - 6; }
      return gauss();
    }
    function render() {
      clear(k); var th = THEORY[mode], B = 40, bins = new Array(B).fill(0);
      samples.forEach(function (v) { var b = Math.floor((v - th.lo) / (th.hi - th.lo) * B); if (b >= 0 && b < B) bins[b]++; });
      var x0 = 60, x1 = k.w - 20, base = k.h - 36, top = 20, mx = Math.max(10, Math.max.apply(null, bins));
      axisLine(k, x0, base, x1, base, C.muted);
      bins.forEach(function (c, i) { var h = c / mx * (base - top); k.g.fillStyle = C.teal; k.g.fillRect(x0 + (x1 - x0) * i / B + 1, base - h, (x1 - x0) / B - 2, h); });
      if (mode !== "uni" && samples.length) { // 이론 종 모양
        var xs = [], ys = [], w = (th.hi - th.lo) / B;
        for (var j = 0; j <= 200; j++) { var v = th.lo + (th.hi - th.lo) * j / 200; xs.push(x0 + (x1 - x0) * j / 200); ys.push(base - samples.length * w * Math.exp(-v * v / 2) / Math.sqrt(TAU) / mx * (base - top)); }
        plotLine(k, xs, ys, C.amber, 2);
      }
      for (var t = 0; t <= 4; t++) { var v2 = th.lo + (th.hi - th.lo) * t / 4; txt(k, fmt(v2, mode === "uni" ? 2 : 0), x0 + (x1 - x0) * t / 4, base + 18, C.muted, 12, "center"); }
      var n = samples.length, m = 0, v3 = 0; samples.forEach(function (x) { m += x; }); m /= Math.max(1, n); samples.forEach(function (x) { v3 += (x - m) * (x - m); }); v3 /= Math.max(1, n);
      $("#histOut").innerHTML = th.n + " · 뽑은 개수 " + n + "<br>평균 <b>" + fmt(m, 3) + "</b> (이론 " + fmt(th.m, 3) + ") · 분산 <b>" + fmt(v3, 3) + "</b> (이론 " + fmt(th.v, 3) + ")" + (mode !== "uni" ? " · 주황 선은 정규분포 이론 곡선" : "");
    }
    function run() {
      if (timer) cancelAnimationFrame(timer); samples = [];
      if (REDUCED) { for (var i = 0; i < 2000; i++) samples.push(draw1()); render(); return; }
      (function step() { for (var i = 0; i < 80 && samples.length < 2000; i++) samples.push(draw1()); render(); if (samples.length < 2000) timer = requestAnimationFrame(step); })();
    }
    $$("[data-dist]").forEach(function (b) { b.addEventListener("click", function () { mode = b.dataset.dist; $$("[data-dist]").forEach(function (o) { o.classList.toggle("on", o === b); }); run(); }); });
    $("#histRun").addEventListener("click", run);
    $("#histPlay").addEventListener("click", function () {
      var sr = 22050, n = Math.floor(sr * 1.5), x = new Float32Array(n), th = THEORY[mode];
      for (var i = 0; i < n; i++) x[i] = (draw1() - th.m) / Math.sqrt(th.v) * 0.12;
      playSamples(fadeEdges(x, sr, 25), sr, 1);
    });
    render();
  }

  /* ---------- 단계 8: 자기상관 ---------- */
  function initAc() {
    var k = cv("acCv"); if (!k) return;
    var mode = "sine", sr = 8000, N = 1600;
    function signal() {
      var r = mulberry(11), x = new Float32Array(N), v = mode === "voice" || mode === "mix" ? harmonicTone(220, 1, N / sr, sr) : null;
      for (var i = 0; i < N; i++) {
        if (mode === "sine") x[i] = Math.sin(TAU * 220 * i / sr);
        else if (mode === "voice") x[i] = v[i] / 2;
        else if (mode === "noise") x[i] = gauss(r) * 0.5;
        else x[i] = v[i] / 2 + gauss(r) * 0.6;
      }
      return x;
    }
    function draw() {
      var x = signal(), L = 200, r = new Float64Array(L + 1); clear(k);
      for (var lag = 0; lag <= L; lag++) { var s = 0; for (var i = 0; i + lag < N; i++) s += x[i] * x[i + lag]; r[lag] = s; }
      for (lag = L; lag >= 0; lag--) r[lag] /= r[0];
      var x0 = 60, x1 = k.w - 20;
      axisLine(k, x0, 70, x1, 70); var xs = [], ys = [];
      for (i = 0; i < 240; i++) { xs.push(x0 + (x1 - x0) * i / 240); ys.push(70 - x[i] * 45); }
      plotLine(k, xs, ys, C.navy, 1.6); txt(k, "신호 30ms", 8, 18, C.navy, 12);
      var base = 240, amp = 80; axisLine(k, x0, base, x1, base);
      xs = []; ys = []; for (lag = 0; lag <= L; lag++) { xs.push(x0 + (x1 - x0) * lag / L); ys.push(base - r[lag] * amp); }
      plotLine(k, xs, ys, C.teal, 2.5); txt(k, "자기상관 r[k] (r[0] = 1로 맞춤)", 8, 140, C.teal, 12);
      for (var ms = 0; ms <= 25; ms += 5) txt(k, ms + "ms", x0 + (x1 - x0) * (ms * sr / 1000) / L, k.h - 8, C.muted, 12, "center");
      txt(k, "민 시간(지연) →", x1, k.h - 24, C.muted, 12, "right");
      var best = -1, bv = 0.3; for (lag = 20; lag <= L; lag++) if (r[lag] > bv && r[lag] >= r[lag - 1] && r[lag] >= (r[lag + 1] || 0)) { best = lag; break; }
      if (best > 0) { k.g.fillStyle = C.amber; k.g.beginPath(); k.g.arc(x0 + (x1 - x0) * best / L, base - r[best] * amp, 6, 0, TAU); k.g.fill(); }
      $("#acOut").innerHTML = best > 0 ? "첫 봉우리: <b>" + fmt(best / sr * 1000, 2) + "ms</b> 밀었을 때 다시 " + fmt(r[best] * 100, 0) + "% 닮음 → 높이 약 <b>" + fmt(sr / best, 0) + "Hz</b>. (한 칸 밀었을 때 r[1] = " + fmt(r[1], 2) + ")"
        : "다시 솟는 봉우리가 없습니다. 한 칸만 밀어도 r[1] = <b>" + fmt(r[1], 2) + "</b>, 이웃끼리 거의 닮지 않았습니다. 반복이 없으니 높이도 없습니다.";
    }
    $$("[data-ac]").forEach(function (b) { b.addEventListener("click", function () { mode = b.dataset.ac; $$("[data-ac]").forEach(function (o) { o.classList.toggle("on", o === b); }); draw(); }); });
    draw();
  }

  /* ---------- 단계 9: 마르코프 체인 ---------- */
  function initMarkov() {
    var k = cv("mkCv"); if (!k) return;
    var V = $("#mkV"), seq = [], NAMES = ["침묵", "모음", "자음"], COLS = ["#e9ecef", C.teal, C.amber], r = mulberry(3);
    function matrix(pv) { return [[0.6, 0.3, 0.1], [(1 - pv) / 3, pv, (1 - pv) * 2 / 3], [0.1, 0.6, 0.3]]; }
    function pick(p) { var u = r(), c = 0; for (var i = 0; i < p.length; i++) { c += p[i]; if (u < c) return i; } return p.length - 1; }
    function gen() { var P = matrix(+V.value); seq = [0]; for (var i = 1; i < 40; i++) seq.push(pick(P[seq[i - 1]])); }
    function draw(hl) {
      clear(k); var w = (k.w - 40) / 40;
      seq.forEach(function (s, i) { k.g.fillStyle = COLS[s]; k.g.fillRect(20 + i * w, 60, w - 2, 60); if (i === hl) { k.g.strokeStyle = C.navy; k.g.lineWidth = 3; k.g.strokeRect(20 + i * w, 58, w - 2, 64); } });
      NAMES.forEach(function (n, i) { k.g.fillStyle = COLS[i]; k.g.fillRect(20 + i * 110, 150, 16, 16); txt(k, n, 42 + i * 110, 163, C.ink, 14); });
      txt(k, "40칸 × 60ms = 2.4초", k.w - 20, 163, C.muted, 13, "right");
      var P = matrix(+V.value); $("#mkVo").textContent = fmt(+V.value, 2);
      var runs = [], cur = 0; seq.forEach(function (s, i) { if (s === 1) cur++; if ((s !== 1 || i === seq.length - 1) && cur) { runs.push(cur); cur = 0; } });
      var avg = runs.length ? runs.reduce(function (a, b) { return a + b; }, 0) / runs.length : 0;
      $("#mkOut").innerHTML = "모음 줄의 전이 확률: 모음 " + fmt(P[1][1], 2) + " · 자음 " + fmt(P[1][2], 2) + " · 침묵 " + fmt(P[1][0], 2) + "<br>이번 사슬의 모음 덩어리 평균 길이 <b>" + fmt(avg, 1) + "칸</b> (이론 1 / (1 − " + fmt(+V.value, 2) + ") = " + fmt(1 / (1 - V.value), 1) + "칸, 40칸짜리 한 번은 들쭉날쭉합니다)";
    }
    function play() {
      var sr = 22050, seg = Math.floor(sr * 0.06), x = new Float32Array(seg * seq.length), nr = mulberry(5), ph = 0;
      seq.forEach(function (s, j) { for (var i = 0; i < seg; i++) {
        var n = j * seg + i, v = 0;
        if (s === 1) { ph += 220 / sr; for (var h = 1; h <= 8; h++) v += Math.sin(TAU * h * ph) / h; v *= 0.35; }
        else if (s === 2) v = gauss(nr) * 0.18;
        x[n] = v;
      } });
      // 칸 경계 부드럽게
      for (var j = 1; j < seq.length; j++) for (var i = 0; i < 60; i++) { var w = i / 60; x[j * seg + i] *= w; x[j * seg - 1 - i] *= w; }
      var h0 = playSamples(fadeEdges(x, sr, 20), sr, 1);
      if (!h0) return;
      (function tick() { if (current !== h0.src) { draw(); return; } draw(Math.floor((actx.currentTime - h0.t0) / 0.06)); requestAnimationFrame(tick); })();
    }
    V.addEventListener("input", function () { gen(); draw(); });
    $("#mkRun").addEventListener("click", function () { gen(); draw(); });
    $("#mkPlay").addEventListener("click", play);
    gen(); draw();
  }

  /* ---------- 단계 10: 경사하강법 ---------- */
  function initGd() {
    var k = cv("gdCv"); if (!k) return;
    var lr = $("#gdLr"), N = 120, r = mulberry(42), s = [], y = [], TRUE = 0.8;
    for (var i = 0; i < N; i++) { s.push(Math.SQRT2 * Math.sin(TAU * 3 * i / N)); y.push(TRUE * s[i] + 0.35 * gauss(r)); }
    var ss = 0, sy = 0; for (i = 0; i < N; i++) { ss += s[i] * s[i]; sy += s[i] * y[i]; }
    var aHat = sy / ss; // 최소 제곱 해 = 최대우도 해
    function loss(a) { var L = 0; for (var i = 0; i < N; i++) L += (y[i] - a * s[i]) * (y[i] - a * s[i]); return L / N; }
    function grad(a) { var g = 0; for (var i = 0; i < N; i++) g += -2 * (y[i] - a * s[i]) * s[i]; return g / N; }
    var a, path;
    function reset() { a = 0; path = [a]; draw(); }
    function draw() {
      clear(k); $("#gdLro").textContent = fmt(+lr.value, 2);
      // 왼쪽: 데이터
      var L0 = 20, L1 = 430, mid = 150;
      axisLine(k, L0, mid, L1, mid);
      for (var i = 0; i < N; i++) { k.g.fillStyle = "#9fb3c8"; k.g.beginPath(); k.g.arc(L0 + (L1 - L0) * i / N, mid - y[i] * 55, 2.5, 0, TAU); k.g.fill(); }
      var xs = [], ys = []; for (i = 0; i <= 300; i++) { var t = i / 300; xs.push(L0 + (L1 - L0) * t); ys.push(mid - Math.max(-2.5, Math.min(2.5, a)) * Math.SQRT2 * Math.sin(TAU * 3 * t) * 55); }
      plotLine(k, xs, ys, C.amber, 2.5);
      txt(k, "회색 점: 잡음 섞인 데이터 · 주황 선: 지금 a로 그린 사인파", L0, 18, C.muted, 12);
      // 오른쪽: 손실 곡선
      var R0 = 480, R1 = k.w - 20, top = 30, base = k.h - 36, A0 = -1, A1 = 2.6, Lmax = loss(A0) * 1.05;
      function X(v) { return R0 + (R1 - R0) * (v - A0) / (A1 - A0); } function Y(v) { return base - (base - top) * Math.min(1, v / Lmax); }
      axisLine(k, R0, base, R1, base, C.muted);
      xs = []; ys = []; for (i = 0; i <= 200; i++) { var av = A0 + (A1 - A0) * i / 200; xs.push(X(av)); ys.push(Y(loss(av))); }
      plotLine(k, xs, ys, C.teal, 2.5);
      for (var tk = -1; tk <= 2.5; tk += 0.5) txt(k, fmt(tk, 1), X(tk), base + 16, C.muted, 12, "center");
      txt(k, "a(진폭)", R1, k.h - 4, C.muted, 12, "right"); txt(k, "손실 L(a)", R0, 18, C.teal, 12);
      k.g.setLineDash([4, 4]); axisLine(k, X(aHat), top, X(aHat), base, C.navy); k.g.setLineDash([]);
      txt(k, "가장 낮은 곳 " + fmt(aHat, 3), X(aHat) + 4, top + 10, C.navy, 12);
      k.g.strokeStyle = C.amber; k.g.lineWidth = 1.5; k.g.beginPath();
      path.forEach(function (p, j) { var px = X(Math.max(A0, Math.min(A1, p))), py = Y(loss(p)); if (j) k.g.lineTo(px, py); else k.g.moveTo(px, py); }); k.g.stroke();
      path.forEach(function (p, j) { k.g.fillStyle = j === path.length - 1 ? C.amber : "#f5b78f"; k.g.beginPath(); k.g.arc(X(Math.max(A0, Math.min(A1, p))), Y(loss(p)), j === path.length - 1 ? 6 : 4, 0, TAU); k.g.fill(); });
      var lrv = +lr.value, verdict = lrv <= 0.5 ? "한쪽에서 차분히 다가갑니다" : (lrv < 1 ? "골짜기 양쪽을 오가며 다가갑니다" : (lrv === 1 ? "양쪽을 영원히 오갑니다" : "오갈 때마다 더 멀어집니다(발산)"));
      $("#gdOut").innerHTML = (path.length - 1) + "걸음 · 지금 a = <b>" + fmt(a, 3) + "</b> · 손실 " + fmt(loss(a), 3) + " · 기울기 " + fmt(grad(a), 3) + "<br>학습률 " + fmt(lrv, 2) + "에서는 " + verdict + ". (데이터를 만든 진짜 진폭은 " + TRUE + ", 잡음 때문에 가장 낮은 곳은 " + fmt(aHat, 3) + ")";
    }
    function step() { a = a - +lr.value * grad(a); if (Math.abs(a) > 50) a = Math.sign(a) * 50; path.push(a); draw(); }
    $("#gdStep").addEventListener("click", step);
    $("#gdAuto").addEventListener("click", function () { var n = 0; (function f() { step(); if (++n < 10) setTimeout(f, REDUCED ? 0 : 180); })(); });
    $("#gdReset").addEventListener("click", reset);
    lr.addEventListener("input", reset);
    reset();
  }

  /* ---------- 오늘의 목소리 ---------- */
  var VOICES = [ // voices/voice_design.json 과 같은 가안
    { id: "haru", name: "하루", role: "조수", f0: 220, tilt: 1.0, img: "asst_smile", col: C.haru },
    { id: "sia", name: "시아", role: "인턴", f0: 262, tilt: 0.8, img: "sia_smile", col: C.sia },
    { id: "moa", name: "모아", role: "인턴", f0: 196, tilt: 1.3, img: "moa_smile", col: C.moa }];
  function noteName(f) {
    var KO = ["도", "도#", "레", "레#", "미", "파", "파#", "솔", "솔#", "라", "라#", "시"];
    var m = Math.round(69 + 12 * Math.log2(f / 440)), cents = Math.round((69 + 12 * Math.log2(f / 440) - m) * 100);
    return KO[(m % 12 + 12) % 12] + (Math.floor(m / 12) - 1) + (cents ? (cents > 0 ? " +" : " ") + cents + "센트" : "");
  }
  function initVoices() {
    var box = $("#voiceCards"); if (!box) return;
    VOICES.forEach(function (v) {
      var d = document.createElement("div"); d.className = "vc"; d.style.borderColor = v.col;
      d.innerHTML = '<img src="../../assets/chars/' + v.img + '.webp" alt="' + v.name + '"><b style="color:' + v.col + '">' + v.name + '</b><span class="note">' + v.role + ' · 가안 ' + v.f0 + 'Hz</span>' +
        '<div class="clip" data-src="../../audio/ep00/pitch_' + v.id + '.wav" data-label="가안 그대로 듣기"></div>' +
        '<div class="ctl" style="justify-content:center"><label>높이 <input type="range" min="150" max="350" step="1" value="' + v.f0 + '" data-k="f0"><output></output></label>' +
        '<label>밝기 <input type="range" min="0" max="1" step="0.05" value="' + fmt((1.6 - v.tilt), 2) + '" data-k="br"><output></output></label>' +
        '<button type="button">손잡이 값으로 듣기</button></div><div class="note" data-k="nm"></div>';
      box.appendChild(d);
      var f0 = $('[data-k="f0"]', d), br = $('[data-k="br"]', d), nm = $('[data-k="nm"]', d);
      function upd() { f0.nextElementSibling.textContent = f0.value + "Hz"; br.nextElementSibling.textContent = fmt(+br.value, 2); nm.textContent = "음 이름: " + noteName(+f0.value) + " · 배음 기울기 1/k^" + fmt(1.6 - br.value, 2); }
      [f0, br].forEach(function (e) { e.addEventListener("input", upd); }); upd();
      $("button:not(.clip button)", $(".ctl", d)).addEventListener("click", function () {
        var sr = 22050, x = harmonicTone(+f0.value, 1.6 - +br.value, 1.4, sr);
        playSamples(normalize(fadeEdges(x, sr, 30), 0.5), sr, 1);
      });
    });
  }

  /* ---------- 확인 퀴즈 ---------- */
  function initQuiz() {
    $$(".quiz").forEach(function (q) {
      var ans = +q.dataset.answer, fb = $(".fb", q), ex = $("template", q).innerHTML;
      $$(".opts button", q).forEach(function (b, i) { b.type = "button"; b.addEventListener("click", function () {
        $$(".opts button", q).forEach(function (o) { o.classList.remove("on"); }); b.classList.add("on");
        fb.className = "fb " + (i === ans ? "ok" : "no");
        fb.innerHTML = (i === ans ? "맞았습니다. " : "다시 한 번 볼까요? 여기서 헷갈리는 분이 많습니다. ") + (i === ans ? ex : "");
      }); });
    });
  }

  function boot() {
    initMap(); initSynth(); initDb(); initPhasor(); initVec(); initBayes(); initHist(); initAc(); initMarkov(); initGd(); initVoices(); initQuiz();
    $$(".clip").forEach(initClip);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
