/* 6회차 · 규칙으로 말하기 — 실험 패널 스크립트 (voice-kit.js · voice-tts.js 사용) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, fmt = K.fmt, SR = 16000, TAU = Math.PI * 2;
  function btnGroup(sel, cb) { $$(sel).forEach(function (b) { b.addEventListener("click", function () { $$(sel).forEach(function (x) { x.classList.toggle("on", x === b); }); cb(b); }); }); }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]; }); }
  var V4 = K.VOICES4, KO = { a: "아", e: "에", i: "이", o: "오", u: "우", eo: "어", eu: "으" }, ORDER = ["a", "e", "i", "o", "u", "eo", "eu"];
  function vowelVoice(f0) { return { f0: f0, range: 0.1, scale: 1, tilt: 1, breath: 0.05, breathAlpha: 1, speed: 1 }; }
  function flat(units) { var t = 0; units.forEach(function (u) { t += u[1]; }); return [[0, 1], [t, 1]]; }
  function spectro(k, x, x0, y0, W, H, title, top) {
    var S = K.stft(x, 400, 160, "hann", 512), cols = S.cols.map(function (m) { return Array.prototype.map.call(m, function (v) { return K.db(v, 1e-5); }); }), mx = -1e9;
    cols.forEach(function (c) { c.forEach(function (v) { if (v > mx) mx = v; }); });
    K.heat(k, cols, x0, y0, W, H, mx - 70, mx);
    if (title) K.txt(k, title, x0 + 6, y0 + 16, "#fff", 13);
    [0, 2000, 4000, 6000, 8000].forEach(function (f) { K.txt(k, f / 1000 + "k", x0 - 4, y0 + H - H * f / 8000 + 4, C.muted, 10, "right"); });
  }
  var KCOL = { v: C.teal, n: "#2b8a3e", h: "#4dabf7", f: "#845ef7", b: C.amber, q: "#ced4da" };

  /* ---------- 단계 1: 소스 × 필터 ---------- */
  function resMag(f, F, B) { var r = Math.exp(-Math.PI * B / SR), w = TAU * f / SR, c1 = 2 * r * Math.cos(TAU * F / SR), c2 = -r * r;
    var re = 1 - c1 * Math.cos(w) - c2 * Math.cos(2 * w), im = c1 * Math.sin(w) + c2 * Math.sin(2 * w); return (1 - r) / Math.hypot(re, im); }
  function filt(f, Fs) { var g = 1, BW = [80, 90, 120, 200]; for (var k = 0; k < 4; k++) g *= resMag(f, Fs[k], BW[k]); return g; }
  function initSf() {
    var k = K.cv("sfCv"); if (!k) return; var vw = "a", sl = $("#sfF0");
    function draw() { var f0 = +sl.value, Fs = K.TTS_PH[vw].F; $("#sfF0o").textContent = f0 + "Hz"; K.clear(k);
      var x0 = 50, W = k.w - 70, y0 = 14, H = k.h - 44, fmax = 5000, lo = -60, px = function (f) { return x0 + W * f / fmax; };
      var ref = 0, f; for (f = 50; f < fmax; f += 10) ref = Math.max(ref, filt(f, Fs));
      var py = function (db) { return y0 + H * (0 - Math.max(lo, db)) / (0 - lo); };
      for (var d = 0; d >= lo; d -= 20) { K.hline(k, x0, py(d), x0 + W, py(d)); K.txt(k, d + "", x0 - 6, py(d) + 4, C.muted, 10, "right"); }
      for (f = 0; f <= fmax; f += 1000) K.txt(k, f === 0 ? "0" : f / 1000 + "k", px(f), y0 + H + 14, C.muted, 11, "center");
      var hs = []; for (var h = 1; h * f0 < fmax; h++) { var a = filt(h * f0, Fs) / ref / h, db = 20 * Math.log10(a); hs.push([h * f0, db]); K.hline(k, px(h * f0), py(lo), px(h * f0), py(db), C.navy, 3); }
      var xs = [], ys = []; for (f = 20; f < fmax; f += 10) { xs.push(px(f)); ys.push(py(20 * Math.log10(filt(f, Fs) / ref))); } K.line(k, xs, ys, C.amber, 2);
      Fs.forEach(function (F, i) { if (F < fmax) K.txt(k, "F" + (i + 1), px(F), y0 + 12, C.amber, 12, "center"); });
      K.txt(k, "막대: 배음(소스 × 필터) · 곡선: 필터", x0 + W, y0 + 28, C.muted, 12, "right");
      function near(F) { var b = Math.max(1, Math.round(F / f0)); return b + "번째 배음 " + b * f0 + "Hz"; }
      $("#sfOut").innerHTML = "모음 <b>" + KO[vw] + "</b> · F1 = " + Fs[0] + "Hz, F2 = " + Fs[1] + "Hz · 높이 " + f0 + "Hz → 배음 " + hs.length + "개(5kHz 아래)<br>F1에 가장 가까운 배음: <b>" + near(Fs[0]) + "</b> · F2에 가장 가까운 배음: " + near(Fs[1]) + " · 배음 간격이 넓을수록 봉우리 모양을 덜 정밀하게 찍어 냅니다."; }
    btnGroup("[data-sv]", function (b) { vw = b.getAttribute("data-sv"); draw(); });
    sl.addEventListener("input", draw);
    $("#sfPlay").addEventListener("click", function () { var u = [[vw, 0.7, 0]]; K.play(K.synthUnits(u, flat(u), vowelVoice(+sl.value), SR, { seed: 2 }).y, SR); });
    draw();
  }

  /* ---------- 단계 2: 모음 지도 ---------- */
  function initVm() {
    var k = K.cv("vmCv"); if (!k) return; var who = "haru", pts = [], last = null;
    var x0 = 60, W = k.w - 90, y0 = 24, H = k.h - 60, F2a = 2700, F2b = 600, F1a = 200, F1b = 950;
    var px = function (f2) { return x0 + W * (F2a - f2) / (F2a - F2b); }, py = function (f1) { return y0 + H * (f1 - F1a) / (F1b - F1a); };
    function draw() { K.clear(k); var sc = V4[who].scale;
      [800, 1200, 1600, 2000, 2400].forEach(function (f) { K.hline(k, px(f), y0, px(f), y0 + H); K.txt(k, f + "", px(f), y0 + H + 14, C.muted, 11, "center"); });
      [300, 500, 700, 900].forEach(function (f) { K.hline(k, x0, py(f), x0 + W, py(f)); K.txt(k, f + "", x0 - 6, py(f) + 4, C.muted, 11, "right"); });
      K.txt(k, "← F2 큼(혀가 앞)        F2(Hz)        F2 작음(혀가 뒤) →", x0 + W / 2, y0 + H + 32, C.muted, 12, "center");
      K.txt(k, "F1(Hz) ↓ 입을 크게", x0, y0 - 8, C.muted, 12);
      pts = ORDER.map(function (v) { var F = K.TTS_PH[v].F, p = { v: v, F1: F[0] * sc, F2: F[1] * sc }; p.x = px(p.F2); p.y = py(p.F1); return p; });
      if (who !== "sia") ORDER.forEach(function (v) { var F = K.TTS_PH[v].F; K.dot(k, px(F[1]), py(F[0]), 4, "#dee2e6"); });
      pts.forEach(function (p) { K.dot(k, p.x, p.y, last === p.v ? 15 : 12, V4[who].col); K.txt(k, KO[p.v], p.x, p.y + 5, "#fff", 14, "center"); });
      if (who !== "sia") K.txt(k, "회색 점: 배율 1.0(시아) 자리", x0 + W, y0 + 12, C.muted, 12, "right"); }
    function info(p) { var best = null, bd = 1e9; pts.forEach(function (q) { if (q === p) return; var d = Math.hypot(p.F1 - q.F1, p.F2 - q.F2); if (d < bd) { bd = d; best = q; } });
      $("#vmOut").innerHTML = V4[who].name + "의 <b>" + KO[p.v] + "</b> · F1 = " + Math.round(p.F1) + "Hz, F2 = " + Math.round(p.F2) + "Hz · 가장 가까운 모음: <b>" + KO[best.v] + "</b> (거리 " + Math.round(bd) + "Hz)"; }
    function sayV(v) { var u = [[v, 0.55, 0]]; K.play(K.synthUnits(u, flat(u), V4[who], SR, { seed: 3, speed: 1 }).y, SR); }
    k.c.addEventListener("click", function (e) { var r = k.c.getBoundingClientRect(), x = (e.clientX - r.left) * k.w / r.width, y = (e.clientY - r.top) * k.h / r.height, best = null, bd = 40;
      pts.forEach(function (p) { var d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }); if (!best) return; last = best.v; draw(); info(best); sayV(best.v); });
    btnGroup("[data-vmw]", function (b) { who = b.getAttribute("data-vmw"); draw(); if (last) info(pts.filter(function (p) { return p.v === last; })[0]); });
    $("#vmAll").addEventListener("click", function () { var u = []; ORDER.forEach(function (v, i) { u.push([v, 0.4, i]); u.push(["_", 0.18, i]); }); K.play(K.synthUnits(u, flat(u), V4[who], SR, { seed: 3, speed: 1 }).y, SR); });
    last = "a"; draw(); var p0 = pts[0]; info(p0);
    var dEI = Math.hypot(500 - 300, 1900 - 2300), dOU = Math.hypot(450 - 320, 0); $("#vmOut").innerHTML += "<br>손계산 확인: 에–이 " + Math.round(dEI) + "Hz · 오–우 " + Math.round(dOU) + "Hz (배율 1.0)";
  }

  /* ---------- 단계 3: VOT ---------- */
  function initVt() {
    var k = K.cv("vtCv"); if (!k) return; var sl = $("#vtV"), burst = "bk", cur = null;
    function make() { var vot = +sl.value / 1000, u = [["_", 0.06, 0], [burst, 0.01, 0]]; if (vot > 0) u.push(["h", vot, 0]); u.push(["a", 0.3, 0]);
      var v = {}; for (var key in V4.sia) v[key] = V4.sia[key]; v.speed = 1; cur = K.synthUnits(u, [[0, 1.02], [0.4, 0.9]], v, SR, { seed: 4 }); cur.u = u; return cur; }
    function draw() { var vot = +sl.value; $("#vtVo").textContent = vot + "ms"; make(); K.clear(k);
      var s0 = cur.starts[0] - Math.round(SR * 0.02), s1 = cur.starts[cur.starts.length - 1] + Math.round(SR * 0.12), x0 = 20, W = k.w - 40, y0 = 30, H = k.h - 60;
      var px = function (s) { return x0 + W * (s - s0) / (s1 - s0); }, names = { q: "막음", b: "터짐", h: "숨(VOT)", v: "모음" };
      cur.u.forEach(function (u, j) { var kd = K.TTS_PH[u[0]].k, a = px(cur.starts[j]), b = px(cur.starts[j] + cur.lens[j]);
        k.g.fillStyle = kd === "q" ? "#f1f3f5" : kd === "b" ? "rgba(232,89,12,.18)" : kd === "h" ? "rgba(77,171,247,.18)" : "rgba(15,143,132,.10)"; k.g.fillRect(a, y0, b - a, H);
        K.txt(k, names[kd] + " " + Math.round(cur.lens[j] / SR * 1000) + "ms", (a + b) / 2, y0 - 8 - (kd === "b" ? 0 : 0), kd === "b" ? C.amber : C.muted, 11, kd === "b" ? "left" : "center"); });
      K.wave(k, cur.y, x0, y0, W, H, C.navy, s0, s1, 1);
      var kind = vot <= 15 ? "된소리(까) 쪽" : vot <= 45 ? "예사소리(가) 쪽" : vot >= 60 ? "거센소리(카) 쪽" : "가와 카 사이(애매함)";
      var place = { bk: "ㄱ·ㅋ·ㄲ", bt: "ㄷ·ㅌ·ㄸ", bp: "ㅂ·ㅍ·ㅃ" }[burst];
      $("#vtOut").innerHTML = "VOT <b>" + vot + "ms</b> = 16kHz에서 표본 <b>" + Math.round(vot / 1000 * SR).toLocaleString() + "개</b> · 터짐 자리 " + place + " · 들리는 쪽: <b>" + kind + "</b>"; }
    sl.addEventListener("input", draw);
    $$("[data-vt]").forEach(function (b) { b.addEventListener("click", function () { sl.value = b.getAttribute("data-vt"); draw(); K.play(cur.y, SR); }); });
    btnGroup("[data-vb]", function (b) { burst = b.getAttribute("data-vb"); draw(); });
    $("#vtPlay").addEventListener("click", function () { K.play(cur.y, SR); });
    draw();
  }

  /* ---------- 단계 4: G2P ---------- */
  var ONK = { k: "ㄱ", kk: "ㄲ", n: "ㄴ", t: "ㄷ", tt: "ㄸ", r: "ㄹ", m: "ㅁ", p: "ㅂ", pp: "ㅃ", s: "ㅅ", ss: "ㅆ", "": "ㅇ", c: "ㅈ", cc: "ㅉ", ch: "ㅊ", kh: "ㅋ", th: "ㅌ", ph: "ㅍ", h: "ㅎ" };
  var CSK = { K: "ㄱ", N: "ㄴ", T: "ㄷ", L: "ㄹ", M: "ㅁ", P: "ㅂ", NG: "ㅇ" };
  function said(s) { var L = K.JAMO.L.indexOf(ONK[s.on]), V = s.d.V, T = s.cs ? K.JAMO.T.indexOf(CSK[s.cs]) : 0; return String.fromCharCode(0xAC00 + (L * 21 + V) * 28 + T); }
  function skipped(text) { var out = []; for (var i = 0; i < text.length; i++) { var ch = text[i]; if (!K.decompose(ch) && !/[\s.,?!…~]/.test(ch)) out.push(ch); } return out; }
  function initG2p() {
    var inp = $("#g2pIn"); if (!inp) return;
    function run() { var t = inp.value, g = K.g2p(t), u = K.units(g), J = K.JAMO;
      var rows = g.syl.map(function (s) { var c = s.d.code - 0xAC00;
        return "<tr><td><b>" + s.ch + "</b></td><td class='mono'>" + s.d.code.toLocaleString() + " − 44,032 = " + c.toLocaleString() + "</td><td>" + J.L[s.d.L] + " · " + J.V[s.d.V] + " · " + (J.T[s.d.T] || "없음") + "</td><td><b>" + said(s) + "</b></td><td class='mono'>" + esc((s.on || "∅") + " " + s.nuc.join("") + (s.cs ? " " + s.cs.toLowerCase() : "")) + "</td></tr>"; });
      var sk = skipped(t), pron = g.syl.map(function (s) { return said(s) + (s.brk && s.brk !== " " ? s.brk : s.brk ? " " : ""); }).join("");
      $("#g2pOut").innerHTML = '<div class="scroll"><table class="t"><tr><th>글자</th><th>번호 계산</th><th>첫·가운데·끝</th><th>소리</th><th>합성 기호</th></tr>' + rows.join("") + "</table></div>" +
        "소리 나는 대로: <b>[" + esc(pron.trim()) + "]</b> · 합성 단위 " + u.length + "개<br>적용한 규칙: " + (g.rules.length ? g.rules.map(esc).join(" · ") : "없음") +
        (sk.length ? '<br><span style="color:#c92a2a">읽지 못하고 건너뛴 글자: ' + sk.map(esc).join(", ") + "</span> (숫자·로마자 읽기 규칙이 없음)" : ""); }
    $("#g2pGo").addEventListener("click", run); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") run(); });
    $$("[data-gx]").forEach(function (b) { b.addEventListener("click", function () { inp.value = b.getAttribute("data-gx"); run(); }); });
    $("#g2pPlay").addEventListener("click", function () { K.play(K.speak(inp.value, "sia", { seed: 5 }).y, SR); });
    run();
  }

  /* ---------- 단계 5: 운율 ---------- */
  function initPr() {
    var k = K.cv("prCv"); if (!k) return; var pe = ".", isFlat = false, cur = null;
    function draw() { cur = K.speak("하루가 왔어요" + pe, "haru", { seed: 6, flat: isFlat }); K.clear(k);
      var n = cur.y.length, x0 = 50, W = k.w - 70, px = function (s) { return x0 + W * s / n; }, sp = V4.haru.speed, syl = cur.g.syl;
      var yb = 30, hb = 34; K.txt(k, "소리 단위의 길이", x0, yb - 10, C.muted, 12);
      cur.units.forEach(function (u, j) { var kd = K.TTS_PH[u[0]].k, a = px(cur.starts[j]), b = px(cur.starts[j] + cur.lens[j]); k.g.fillStyle = KCOL[kd]; k.g.fillRect(a, yb, Math.max(1, b - a - 1), hb);
        if (kd === "v" && b - a > 26) K.txt(k, u[0], (a + b) / 2, yb + hb / 2 + 5, "#fff", 12, "center"); });
      var seen = {}; cur.units.forEach(function (u, j) { if (seen[u[2]]) return; seen[u[2]] = 1; K.txt(k, syl[u[2]].ch, px(cur.starts[j]) + 2, yb + hb + 16, C.ink, 14); });
      var y0 = 110, H = k.h - y0 - 28, lo = 140, hi = 360, py = function (f) { return y0 + H * (hi - f) / (hi - lo); };
      [150, 200, 250, 300, 350].forEach(function (f) { K.hline(k, x0, py(f), x0 + W, py(f)); K.txt(k, f + "", x0 - 6, py(f) + 4, C.muted, 10, "right"); });
      var xs = [], ys = [], vxs = [], f0 = cur.f0, off = cur.off; for (var i = 0; i < f0.length; i += 40) { xs.push(px(i + off)); ys.push(py(f0[i])); } K.line(k, xs, ys, "#adb5bd", 1.5);
      cur.units.forEach(function (u, j) { var kd = K.TTS_PH[u[0]].k; if (kd !== "v" && kd !== "n") return; var a = [], b = []; for (var q = cur.starts[j] - off; q < cur.starts[j] - off + cur.lens[j]; q += 40) { a.push(px(q + off)); b.push(py(f0[q])); } K.line(k, a, b, V4.haru.col, 3); });
      K.txt(k, "높이(Hz) · 진한 선: 실제로 소리 나는(성대가 떠는) 곳", x0, y0 - 8, C.muted, 12);
      var t0 = 0, vf = []; cur.units.forEach(function (u, j) { var kd = K.TTS_PH[u[0]].k; if (kd === "v") vf.push(f0[cur.starts[j] - off + Math.floor(cur.lens[j] / 2)]); });
      var endF = f0[f0.length - Math.round(SR * 0.03)], startF = vf[0];
      $("#prOut").innerHTML = "길이 <b>" + fmt(cur.y.length / SR - 0.24, 2) + "초</b>(앞뒤 무음 제외) · 음절 " + syl.length + "개 · 높이 " + Math.round(Math.min.apply(null, vf)) + "~" + Math.round(Math.max.apply(null, vf)) + "Hz(모음 가운데) · 끝 높이 <b>" + Math.round(endF) + "Hz</b> (첫 모음 " + Math.round(startF) + "Hz의 " + fmt(endF / startF, 2) + "배)" +
        "<br>마지막 모음 길이 " + Math.round(cur.lens[cur.lens.length - 1] / SR * 1000) + "ms (110ms × 1.6 ÷ 빠르기 " + sp + ")" + (isFlat ? " · 높낮이 꺼짐: 모든 곳이 기준 높이 " + V4.haru.f0 + "Hz" : ""); }
    btnGroup("[data-pe]", function (b) { pe = b.getAttribute("data-pe"); draw(); });
    $("#prFlat").addEventListener("click", function () { isFlat = !isFlat; this.textContent = "높낮이 끄기: " + (isFlat ? "켜짐" : "꺼짐"); this.classList.toggle("on", isFlat); draw(); });
    $("#prPlay").addEventListener("click", function () { K.play(cur.y, SR); });
    draw();
  }

  /* ---------- 단계 6: 문장 말하기 ---------- */
  function initSay() {
    var k = K.cv("sayCv"); if (!k) return; var who = "haru", inp = $("#sayIn"), cur = null;
    function run(play) { var t = inp.value; cur = K.speak(t, who, { seed: 7 }); K.clear(k);
      var x0 = 36, W = k.w - 46, y0 = 22, H = k.h - 30, n = cur.y.length; spectro(k, cur.y, x0, y0, W, H);
      var seen = {}; cur.units.forEach(function (u, j) { if (seen[u[2]]) return; seen[u[2]] = 1; var x = x0 + W * cur.starts[j] / n; K.hline(k, x, y0, x, y0 + 10, "#fff", 1); K.txt(k, cur.g.syl[u[2]].ch, x + 1, y0 - 6, C.ink, 12); });
      var dur = n / SR - 0.24, sk = skipped(t);
      $("#sayOut").innerHTML = V4[who].name + " · 음절 " + cur.g.syl.length + "개 · 합성 단위 " + cur.units.length + "개 · 길이 " + fmt(dur, 2) + "초 · 초당 " + fmt(cur.g.syl.length / dur, 1) + "음절" +
        "<br>적용한 규칙: " + (cur.g.rules.length ? cur.g.rules.map(esc).join(" · ") : "없음") + (sk.length ? ' · <span style="color:#c92a2a">건너뛴 글자: ' + sk.map(esc).join(", ") + "</span>" : "");
      if (play) K.play(cur.y, SR); }
    btnGroup("[data-sw]", function (b) { who = b.getAttribute("data-sw"); run(true); });
    $("#sayGo").addEventListener("click", function () { run(true); }); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") run(true); });
    $$("[data-sx]").forEach(function (b) { b.addEventListener("click", function () { inp.value = b.getAttribute("data-sx"); run(true); }); });
    run(false);
  }

  /* ---------- 단계 7: Griffin-Lim ---------- */
  var NF = 512, HOP = 128, WIN = K.window("hann", NF);
  function stftC(x) { var fr = []; for (var s = 0; s + NF <= x.length; s += HOP) { var re = new Float64Array(NF), im = new Float64Array(NF); for (var i = 0; i < NF; i++) re[i] = x[s + i] * WIN[i]; K.fft(re, im); fr.push({ re: re, im: im }); } return fr; }
  function istft(fr, n) { var y = new Float64Array(n), wsum = new Float64Array(n);
    fr.forEach(function (f, t) { var re = Float64Array.from(f.re), im = Float64Array.from(f.im), i; for (i = 0; i < NF; i++) im[i] = -im[i]; K.fft(re, im); var s = t * HOP;
      for (i = 0; i < NF; i++) { y[s + i] += re[i] / NF * WIN[i]; wsum[s + i] += WIN[i] * WIN[i]; } });
    for (var i = 0; i < n; i++) if (wsum[i] > 1e-6) y[i] /= wsum[i]; return y; }
  function initGl() {
    var k = K.cv("glCv"); if (!k) return; var x = null, snaps = {}, sc = [];
    function base() { if (x) return; var s = K.speak("시아", "sia", { seed: 8 }); x = s.y; }
    function mags(fr) { return fr.map(function (f) { var m = new Float64Array(NF / 2 + 1); for (var i = 0; i <= NF / 2; i++) m[i] = Math.hypot(f.re[i], f.im[i]); return m; }); }
    function scOf(M, y) { var Y = mags(stftC(y)), num = 0, den = 0; M.forEach(function (m, t) { for (var i = 0; i < m.length; i++) { var d = m[i] - (Y[t] ? Y[t][i] : 0); num += d * d; den += m[i] * m[i]; } }); return Math.sqrt(num / den); }
    function run() { base(); var n = x.length, M = mags(stftC(x)), rnd = K.mulberry(9), ph = M.map(function () { var p = new Float64Array(NF / 2 + 1); for (var i = 0; i <= NF / 2; i++) p[i] = rnd() * TAU; return p; }); sc = [];
      function build() { return M.map(function (m, t) { var re = new Float64Array(NF), im = new Float64Array(NF); for (var i = 0; i <= NF / 2; i++) { re[i] = m[i] * Math.cos(ph[t][i]); im[i] = m[i] * Math.sin(ph[t][i]); if (i > 0 && i < NF / 2) { re[NF - i] = re[i]; im[NF - i] = -im[i]; } } return { re: re, im: im }; }); }
      for (var it = 0; it <= 100; it++) { var y = istft(build(), n);
        if (it === 0 || it === 10 || it === 100) snaps[it] = Float32Array.from(y);
        var F = stftC(y), num = 0, den = 0;
        F.forEach(function (f, t) { for (var i = 0; i <= NF / 2; i++) { var a = Math.hypot(f.re[i], f.im[i]), d = M[t][i] - a; num += d * d; den += M[t][i] * M[t][i]; ph[t][i] = Math.atan2(f.im[i], f.re[i]); } });
        sc.push(Math.sqrt(num / den)); }
      draw(); }
    function draw(which) { K.clear(k); var x0 = 50, W = k.w - 70, y0 = 16, H = 140;
      if (sc.length) { var top = Math.max(sc[0], 0.1) * 1.05, px = function (i) { return x0 + W * i / 100; }, py = function (v) { return y0 + H * (1 - v / top); };
        [0, 0.25, 0.5, 0.75, 1].forEach(function (f) { var v = top * f; K.hline(k, x0, py(v), x0 + W, py(v)); K.txt(k, fmt(v, 2), x0 - 6, py(v) + 4, C.muted, 10, "right"); });
        [0, 10, 25, 50, 75, 100].forEach(function (i) { K.txt(k, "" + i, px(i), y0 + H + 14, C.muted, 11, "center"); });
        K.line(k, sc.map(function (v, i) { return px(i); }), sc.map(py), C.teal, 2.2); [0, 10, 100].forEach(function (i) { K.dot(k, px(i), py(sc[i]), 4, C.amber); });
        K.txt(k, "SC(스펙트럼 수렴 오차) · 가로: 되풀이 횟수", x0 + W, y0 + 12, C.muted, 12, "right"); }
      else K.txt(k, "단추를 누르면 100번 되풀이합니다(1초 안팎).", x0, y0 + 60, C.muted, 14);
      var wy = 190, wh = k.h - wy - 6; if (x) { K.wave(k, x, x0, wy, W / 2 - 10, wh, "#adb5bd"); K.txt(k, "원래 파형", x0, wy - 4, C.muted, 11); }
      if (which != null && snaps[which]) { K.wave(k, snaps[which], x0 + W / 2 + 10, wy, W / 2 - 10, wh, C.teal); K.txt(k, which + "번 되풀이한 파형", x0 + W / 2 + 10, wy - 4, C.muted, 11); }
      if (sc.length) $("#glOut").innerHTML = "SC: 0번 <b>" + fmt(sc[0], 3) + "</b> → 10번 <b>" + fmt(sc[10], 3) + "</b> → 100번 <b>" + fmt(sc[100], 3) + "</b> · 매번 줄거나 같음: " + (sc.every(function (v, i) { return i === 0 || v <= sc[i - 1] + 1e-6; }) ? "예" : "거의(계산 반올림 차이)") +
        " · 파형 모양(위상)은 원래와 달라도 크기 스펙트로그램은 가까워집니다."; }
    $("#glRun").addEventListener("click", function () { $("#glOut").textContent = "계산 중…"; setTimeout(run, 20); });
    $$("[data-gl]").forEach(function (b) { b.addEventListener("click", function () { var w = b.getAttribute("data-gl"); base();
      if (w === "orig") { K.play(x, SR); return; } if (!sc.length) run(); var y = Float32Array.from(snaps[+w]); K.normalize(y, 0.9); K.play(y, SR); draw(+w); }); });
    base(); draw();
  }

  /* ---------- 단계 8: Tacotron 어텐션 정렬 ---------- */
  function initTc() {
    var k = K.cv("tcCv"); if (!k) return; var mode = "ok", text = "하루와 시아와 모아가 왔어요.", cur = null;
    var g0 = K.g2p(text);
    function build() { var syl = [];
      g0.syl.forEach(function (s, i) { var c = Object.assign({}, s, { _o: i });
        if (mode === "skip" && s.word === 1) return;
        syl.push(c); if (mode === "rep" && s.word === 0 && i === 2) { g0.syl.slice(0, 3).forEach(function (q, qi) { syl.push(Object.assign({}, q, { _o: qi, word: 0.5 })); }); } });
      var g = { syl: syl, rules: [] }, u = K.units(g), pr = K.prosody(g, u, {}), s = K.synthUnits(u, pr.keys, V4.moa, SR, { seed: 10 }), rows = [];
      u.forEach(function (q) { rows.push(syl[q[2]]._o); });
      s.rows = rows; s.syl = syl; return s; }
    function draw() { cur = build(); K.clear(k); var hop = Math.round(SR * 0.0125), off = cur.off, n = cur.y.length - 2 * off, T = Math.ceil(n / hop), R = g0.syl.length;
      var x0 = 70, W = k.w - 90, y0 = 10, H = k.h - 40, path = [];
      for (var f = 0; f < T; f++) { var s = f * hop + off, j = 0; while (j < cur.starts.length - 1 && cur.starts[j + 1] <= s) j++; path.push(cur.rows[j]); }
      var cols = []; for (f = 0; f < T; f++) { var col = new Float64Array(R); for (var r = 0; r < R; r++) col[R - 1 - r] = Math.exp(-Math.pow(r - path[f], 2) / 0.15); cols.push(col); }
      K.heat(k, cols, x0, y0, W, H, 0, 1);
      g0.syl.forEach(function (s, j) { K.txt(k, s.ch, x0 - 8, y0 + H * (j + 0.5) / R + 5, C.ink, 13, "right"); });
      K.txt(k, "0", x0, y0 + H + 14, C.muted, 11, "center"); K.txt(k, T + "조각 (" + fmt(T * 0.0125, 2) + "초)", x0 + W, y0 + H + 14, C.muted, 11, "right");
      var back = 0, jump = 0, skippedRows = 0; for (f = 1; f < T; f++) { var d = path[f] - path[f - 1]; if (d < 0) back++; if (d > 1) { jump++; skippedRows += d - 1; } }
      var words0 = text.replace(/[.]/g, "").split(" "), said = cur.syl.map(function (s) { return s.ch; }).join(""), msg = mode === "ok" ? "원문 그대로" : mode === "skip" ? "빠진 말: \"시아와\" (원문 4어절 중 1어절 빠짐 → WER 0.25)" : "더해진 말: \"하루와\" 한 번 더 (원문 4어절에 1어절 더함 → WER 0.25)";
      $("#tcOut").innerHTML = "조각 " + T + "개 · 되돌아감 <b>" + back + "번</b> · 두 칸 이상 뜀 <b>" + jump + "번</b>(건너뛴 글자 " + skippedRows + "개) · " + msg + " · 대각선 검사: " + (back === 0 && jump === 0 ? "<b style='color:#2b8a3e'>통과</b>" : "<b style='color:#c92a2a'>실패</b>") + "<br>실제로 읽은 글자: " + esc(said) + " · 원문 어절 수 " + words0.length; }
    btnGroup("[data-tc]", function (b) { mode = b.getAttribute("data-tc"); draw(); });
    $("#tcPlay").addEventListener("click", function () { K.play(cur.y, SR); });
    draw();
  }

  /* ---------- 오늘의 목소리 ---------- */
  var INTRO = { haru: "안녕하세요! 저는 하루예요. 오늘도 신나게 해 봐요!", sia: "안녕하세요. 저는 시아입니다. 차근차근 설명할게요.", moa: "안녕하세요… 저는 모아예요. 잘 부탁해요." };
  function initIv() {
    var k = K.cv("ivCv"); if (!k) return; var res = {};
    function drawAll(sel) { K.clear(k); var x0 = 50, W = k.w - 70, y0 = 14, H = k.h - 40, lo = 130, hi = 330, tmax = 4.6, py = function (f) { return y0 + H * (hi - f) / (hi - lo); };
      [150, 200, 250, 300].forEach(function (f) { K.hline(k, x0, py(f), x0 + W, py(f)); K.txt(k, f + "Hz", x0 - 6, py(f) + 4, C.muted, 10, "right"); });
      for (var t = 0; t <= 4; t++) K.txt(k, t + "초", x0 + W * t / tmax, y0 + H + 14, C.muted, 11, "center");
      Object.keys(res).forEach(function (w) { var s = res[w], xs = [], ys = []; s.units.forEach(function (u, j) { var kd = K.TTS_PH[u[0]].k; if (kd !== "v" && kd !== "n") { if (xs.length) { K.line(k, xs, ys, V4[w].col, w === sel ? 3 : 1.5); xs = []; ys = []; } return; }
        for (var q = s.starts[j] - s.off; q < s.starts[j] - s.off + s.lens[j]; q += 60) { xs.push(x0 + W * (q / SR) / tmax); ys.push(py(s.f0[q])); } }); if (xs.length) K.line(k, xs, ys, V4[w].col, w === sel ? 3 : 1.5); });
      var rows = Object.keys(res).map(function (w) { var s = res[w], d = s.y.length / SR - 0.24, vf = []; s.units.forEach(function (u, j) { if (K.TTS_PH[u[0]].k === "v") vf.push(s.f0[s.starts[j] - s.off + Math.floor(s.lens[j] / 2)]); });
        vf.sort(function (a, b) { return a - b; }); return '<b style="color:' + V4[w].col + '">' + V4[w].name + "</b> " + fmt(d, 2) + "초 · 초당 " + fmt(s.g.syl.length / d, 1) + "음절 · 모음 높이 " + Math.round(vf[0]) + "~" + Math.round(vf[vf.length - 1]) + "Hz"; });
      $("#ivOut").innerHTML = rows.join("<br>"); }
    $$("[data-iv]").forEach(function (b) { b.addEventListener("click", function () { var w = b.getAttribute("data-iv"); res[w] = K.speak(INTRO[w], w, { seed: 11 }); K.play(res[w].y, SR); drawAll(w); }); });
    K.clear(k);
  }


  /* ---------- 더 보기: 발음 기호와 혀 ---------- */
  function initMouth() {
    var box = $("#moBox"); if (!box || !K.mouth) return;
    var m = K.mouth(box, { max: 360 }), who = "haru", lang = "ko";
    var voice = function () { return (K.VOICES7 || K.VOICES6)[who]; };
    var KV = [["a", "ㅏ", "아"], ["eo", "ㅓ", "어"], ["o", "ㅗ", "오"], ["u", "ㅜ", "우"], ["eu", "ㅡ", "으"], ["i", "ㅣ", "이"], ["e", "ㅔ", "에"]];
    var KC = [["bp", "ㅂ", "바"], ["m", "ㅁ", "마"], ["bt", "ㄷ", "다"], ["n", "ㄴ", "나"], ["bk", "ㄱ", "가"], ["ng", "ㅇ", "앙"], ["s", "ㅅ", "사"], ["ss", "ㅆ", "싸"], ["sh", "ㅈ", "자"], ["h", "ㅎ", "하"], ["l", "ㄹ", "알"]];
    var KE = [["EIY", "see"], ["EIH", "sit"], ["EAE", "cat"], ["EAA", "father"], ["EUW", "food"], ["EER", "bird"], ["ETH", "think"], ["EF", "fine"], ["ER", "red"]];
    function strip(s) {
      var el = $("#moStrip"); el.innerHTML = "";
      return (s.units || []).map(function (u) { var sp = document.createElement("span"), ip = K.IPA[u[0]]; sp.textContent = ip && ip[0] ? ip[0] : u[0] === "_" ? "·" : ""; if (sp.textContent) el.appendChild(sp); return sp; });
    }
    function run(s, endUnit) {
      var spans = strip(s);
      m.play(s, SR, function (jj) { spans.forEach(function (x, q) { x.classList.toggle("on", q === jj); }); }, endUnit);
    }
    var FACE = { a: ["a", "아"], e: ["e", "에"], i: ["i", "이"], o: ["o", "오"], u: ["u", "우"], EIY: ["i", "이"], EAA: ["a", "아"], EUW: ["u", "우"] };
    function face(unit) { var f = FACE[unit], im = $("#moFace img"); if (!f || !im) return; im.src = "../../assets/img/mouth_" + f[0] + ".webp"; im.alt = "하루가 모음 " + f[1] + "를 발음하는 입 모양"; }
    function key(row, unit, label, sub, say) {
      var b = document.createElement("button"); b.type = "button"; var ip = K.IPA[unit];
      b.innerHTML = label + "<small>[" + (ip ? ip[0] : "") + "]</small>"; if (sub) b.title = sub;
      b.addEventListener("click", function () {
        m.set(unit); K.ctx(); face(unit);
        if (say.en) K.speakEn(say.en, voice()).then(function (s) { run(s, unit); }); else run(K.speak(say.ko, voice()), unit);
      });
      $(row).appendChild(b);
    }
    KV.forEach(function (r) { key("#moV", r[0], r[1], r[2], { ko: r[2] }); });
    KC.forEach(function (r) { key("#moC", r[0], r[1], r[2], { ko: r[2] }); });
    KE.forEach(function (r) { key("#moE", r[0], r[1], r[1], { en: r[1] }); });
    btnGroup("[data-mw]", function (b) { who = b.getAttribute("data-mw"); });
    btnGroup("[data-ml]", function (b) { lang = b.getAttribute("data-ml"); var t = $("#moText");
      if (lang === "en" && /[가-힣]/.test(t.value)) t.value = "Hello! I'm Haru."; if (lang === "ko" && /^[\x00-\x7F]*$/.test(t.value)) t.value = "안녕하세요, 하루예요."; });
    function speakIt(slow) { K.ctx(); var txt = $("#moText").value || "아", v = voice(), o = {}, k;
      for (k in v) o[k] = v[k]; if (slow) o.speed = (v.speed || 1) * 0.5;
      if (lang === "en") K.speakEn(txt, o).then(function (s) { run(s); }); else run(K.speak(txt, o)); }
    $("#moGo").addEventListener("click", function () { speakIt(false); });
    $("#moSlow").addEventListener("click", function () { speakIt(true); });
    m.set("a");
  }

  function boot() { initSf(); initVm(); initVt(); initG2p(); initPr(); initSay(); initMouth(); initGl(); initTc(); initIv(); K.initQuiz(); $$(".clip").forEach(K.initClip); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
