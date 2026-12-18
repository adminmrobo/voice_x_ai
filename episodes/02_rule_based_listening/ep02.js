/* 2회차 · 사람이 짠 규칙으로 듣기 — 실험 패널 스크립트 (assets/js/voice-kit.js 사용) */
(function () {
  "use strict";
  var K = window.VK, $ = K.$, $$ = K.$$, C = K.C, TAU = K.TAU, fmt = K.fmt;
  var SR = 16000, WORDS = ["haru", "sia", "moa"], KO = K.WORD_KO;
  var cache = {};
  function say(w, who, speed, seed) { var key = [w, who, speed, seed].join("|"); if (!cache[key]) cache[key] = K.word(w, SR, who, speed, seed); return cache[key]; }
  var mcache = {};
  function feat(w, who, speed, seed) { var key = [w, who, speed, seed].join("|"); if (!mcache[key]) mcache[key] = K.mfccSeq(say(w, who, speed, seed), SR); return mcache[key]; }
  function addNoise(x, snr, seed) {
    if (snr == null) return x; var ps = 0, c = 0, i; for (i = 0; i < x.length; i++) if (Math.abs(x[i]) > 0.01) { ps += x[i] * x[i]; c++; } ps /= Math.max(1, c);
    var sd = Math.sqrt(ps / Math.pow(10, snr / 10)), r = K.mulberry(seed || 3), y = new Float32Array(x.length); for (i = 0; i < x.length; i++) y[i] = x[i] + K.gauss(r) * sd; return y;
  }
  var TPL = null;
  function templates() { if (!TPL) { TPL = {}; WORDS.forEach(function (w) { TPL[w] = feat(w, "haru", 1, 1); }); } return TPL; }
  function recognize(q) { var t = templates(), d = {}; WORDS.forEach(function (w) { d[w] = K.dtw(q, t[w]).dist; }); var best = WORDS.slice().sort(function (a, b) { return d[a] - d[b]; })[0]; return { d: d, best: best }; }
  function mfccRows(seq) { var lo = 1e9, hi = -1e9; seq.forEach(function (r) { r.forEach(function (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); }); }); return seq.map(function (r) { return r.map(function (v) { return (v - lo) / (hi - lo + 1e-9); }); }); }

  /* ---------- 단계 1: 길이 ---------- */
  function initLen() {
    var k = K.cv("lenCv"); if (!k) return;
    var a = feat("haru", "haru", 1.4, 5), b = feat("haru", "haru", 0.7, 5), res = K.dtw(a, b);
    K.clear(k); var x0 = 60, W = k.w - 80, wa = W * a.length / b.length;
    K.heat(k, mfccRows(a), x0, 20, wa, 90, 0, 1); K.heat(k, mfccRows(b), x0, 210, W, 90, 0, 1);
    K.txt(k, "빠르게 " + a.length + "조각", 4, 70, C.navy, 12); K.txt(k, "느리게 " + b.length + "조각", 4, 260, C.navy, 12);
    var dev = 0;
    for (var i = 0; i < a.length; i += 4) { var jl = Math.round(i * (b.length - 1) / (a.length - 1)), xa = x0 + wa * (i + 0.5) / a.length;
      k.g.setLineDash([3, 4]); K.hline(k, xa, 112, x0 + W * (jl + 0.5) / b.length, 208, "#9aa5b1", 1.2); k.g.setLineDash([]);
      var js = res.path.filter(function (p) { return p[0] === i; }).map(function (p) { return p[1]; }), jd = js.length ? js[Math.floor(js.length / 2)] : jl;
      K.hline(k, xa, 112, x0 + W * (jd + 0.5) / b.length, 208, C.amber, 1.6); }
    res.path.forEach(function (p) { dev += Math.abs(p[1] - p[0] * (b.length - 1) / (a.length - 1)); }); dev /= res.path.length;
    $("#lenOut").innerHTML = "빠른 '하루' <b>" + a.length + "조각</b>, 느린 '하루' <b>" + b.length + "조각</b>(앞뒤 무음 뺀 수). 소리를 보고 맞춘 짝은 고르게 늘인 짝에서 평균 <b>" + fmt(dev, 1) + "조각</b>(" + fmt(dev * 10, 0) + "ms) 벗어납니다.";
  }

  /* ---------- 단계 2: 거리표 ---------- */
  function initCost() {
    var k = K.cv("costCv"); if (!k) return;
    var cmp = "haru", showPath = false, base = feat("haru", "haru", 0.7, 5);
    function draw() {
      var q = cmp === "haru" ? feat("haru", "haru", 1.4, 5) : feat(cmp, "haru", 1, 1), res = K.dtw(q, base), Cm = res.C, hi = 0;
      Cm.forEach(function (r) { r.forEach(function (v) { hi = Math.max(hi, v); }); });
      var cols = []; for (var j = 0; j < base.length; j++) { var col = []; for (var i = 0; i < q.length; i++) col.push(1 - Cm[i][j] / hi); cols.push(col); }
      K.clear(k); var x0 = 70, y0 = 10, W = k.w - 90, H = k.h - 50;
      K.heat(k, cols, x0, y0, W, H, 0.2, 1);
      if (showPath) { var xs = [], ys = []; res.path.forEach(function (p) { xs.push(x0 + W * (p[1] + 0.5) / base.length); ys.push(y0 + H - H * (p[0] + 0.5) / q.length); }); K.line(k, xs, ys, C.red, 3); }
      K.txt(k, "느린 '하루' 조각 →", x0 + W, k.h - 14, C.muted, 12, "right"); K.txt(k, (cmp === "haru" ? "빠른 '하루'" : "'" + KO[cmp] + "'") + " ↑", 4, y0 + 14, C.muted, 12);
      $("#costOut").innerHTML = "표 크기 " + q.length + " × " + base.length + " = " + q.length * base.length + "칸 · DTW 거리(길이로 나눈 합) <b>" + fmt(res.dist, 2) + "</b>" + (showPath ? " · 빨간 선: 가장 싼 길" : "") + " · 칸이 밝을수록 두 조각이 닮았습니다.";
    }
    $$("[data-cmp]").forEach(function (b) { b.addEventListener("click", function () { cmp = b.dataset.cmp; $$("[data-cmp]").forEach(function (o) { o.classList.toggle("on", o === b); }); draw(); }); });
    $("#costPath").addEventListener("click", function () { showPath = !showPath; this.classList.toggle("on", showPath); draw(); });
    draw();
  }

  /* ---------- 단계 3: DTW 손으로 그리기 ---------- */
  function initToy() {
    var box = $("#toyGrid"); if (!box) return;
    var a = [1, 3, 4, 2, 1], b = [1, 1, 3, 3, 4, 2, 2, 1], I = a.length, J = b.length, path = [[0, 0]], showBest = false;
    var c = a.map(function (ai) { return b.map(function (bj) { return Math.abs(ai - bj); }); });
    var D = []; for (var i = 0; i < I; i++) { D.push([]); for (var j = 0; j < J; j++) { var m = (i || j) ? Math.min(i ? D[i - 1][j] : Infinity, j ? D[i][j - 1] : Infinity, i && j ? D[i - 1][j - 1] : Infinity) : 0; D[i][j] = c[i][j] + m; } }
    var best = [], pi = I - 1, pj = J - 1; best.push([pi, pj]);
    while (pi || pj) { var cand = []; if (pi && pj) cand.push([pi - 1, pj - 1]); if (pi) cand.push([pi - 1, pj]); if (pj) cand.push([pi, pj - 1]); cand.sort(function (u, v) { return D[u[0]][u[1]] - D[v[0]][v[1]]; }); pi = cand[0][0]; pj = cand[0][1]; best.push([pi, pj]); }
    function has(arr, i, j) { return arr.some(function (p) { return p[0] === i && p[1] === j; }); }
    function sum(arr) { return arr.reduce(function (s, p) { return s + c[p[0]][p[1]]; }, 0); }
    box.style.gridTemplateColumns = "34px repeat(" + J + ", " + (innerWidth < 520 ? 32 : 44) + "px)";
    function render() {
      box.innerHTML = "";
      for (var i = I - 1; i >= 0; i--) {
        var hd = document.createElement("div"); hd.className = "hd"; hd.textContent = "a=" + a[i]; box.appendChild(hd);
        for (var j = 0; j < J; j++) (function (i, j) {
          var btn = document.createElement("button"); btn.type = "button"; btn.textContent = c[i][j];
          btn.setAttribute("aria-label", "a" + (i + 1) + ", b" + (j + 1) + " 거리 " + c[i][j]);
          if (has(path, i, j)) btn.className = "path"; if (showBest && has(best, i, j)) btn.className += " best";
          btn.addEventListener("click", function () { var l = path[path.length - 1], di = i - l[0], dj = j - l[1];
            if ((di === 0 || di === 1) && (dj === 0 || dj === 1) && (di || dj)) { path.push([i, j]); render(); } });
          box.appendChild(btn); })(i, j);
      }
      var e = document.createElement("div"); box.appendChild(e);
      b.forEach(function (v) { var h = document.createElement("div"); h.className = "hd"; h.textContent = "b=" + v; box.appendChild(h); });
      var l = path[path.length - 1], done = l[0] === I - 1 && l[1] === J - 1;
      $("#toyOut").innerHTML = "내 길: " + path.length + "칸, 합 <b>" + sum(path) + "</b>" + (done ? " (도착!)" : " · 마지막 칸의 오른쪽·위·오른쪽 위 칸만 누를 수 있습니다.") +
        (showBest ? "<br>정답 길(주황 테두리): 합 <b>" + D[I - 1][J - 1] + "</b>" + (done ? (sum(path) === D[I - 1][J - 1] ? " — 정답과 같은 합입니다!" : " — 내 길보다 " + (sum(path) - D[I - 1][J - 1]) + " 쌉니다.") : "") : "");
    }
    $("#toyUndo").addEventListener("click", function () { if (path.length > 1) path.pop(); render(); });
    $("#toyReset").addEventListener("click", function () { path = [[0, 0]]; showBest = false; render(); });
    $("#toyBest").addEventListener("click", function () { showBest = !showBest; render(); });
    render();
  }

  /* ---------- 단계 4: 이름 인식기 ---------- */
  function initRec() {
    var k = K.cv("recCv"); if (!k) return;
    var who = "haru", wd = "sia", Sp = $("#recSp");
    function draw() {
      var sp = +Sp.value; $("#recSpo").textContent = "×" + fmt(sp, 1);
      var r = recognize(feat(wd, who, sp, 5)); K.clear(k);
      var mx = Math.max.apply(null, WORDS.map(function (w) { return r.d[w]; }));
      WORDS.forEach(function (w, i) { var y = 30 + i * 62, len = (k.w - 260) * r.d[w] / mx;
        k.g.fillStyle = w === r.best ? K.VOICES[w].col : "#ced4da"; k.g.fillRect(180, y, len, 40);
        K.txt(k, "본보기 '" + KO[w] + "'", 170, y + 26, C.navy, 15, "right"); K.txt(k, fmt(r.d[w], 2) + (w === r.best ? "  ← 가장 가까움" : ""), 190 + len, y + 26, C.ink, 14); });
      var ok = r.best === wd;
      $("#recOut").innerHTML = K.VOICES[who].name + "가 ×" + fmt(sp, 1) + " 빠르기로 말한 '" + KO[wd] + "' → 인식 결과 <b>'" + KO[r.best] + "'</b> " + (ok ? "(맞음)" : "(틀림)");
    }
    $$("[data-who]").forEach(function (b) { b.addEventListener("click", function () { who = b.dataset.who; $$("[data-who]").forEach(function (o) { o.classList.toggle("on", o === b); }); draw(); }); });
    $$("[data-wd]").forEach(function (b) { b.addEventListener("click", function () { wd = b.dataset.wd; $$("[data-wd]").forEach(function (o) { o.classList.toggle("on", o === b); }); draw(); }); });
    Sp.addEventListener("input", draw);
    $("#recPlay").addEventListener("click", function () { K.play(say(wd, who, +Sp.value, 5), SR, 0.6); });
    $("#recAll").addEventListener("click", function () {
      var rows = [], ok = 0;
      ["haru", "sia", "moa"].forEach(function (p) { [0.7, 1, 1.4].forEach(function (s) { WORDS.forEach(function (w) { var g = recognize(feat(w, p, s, 5)).best; if (g === w) ok++; else rows.push(K.VOICES[p].name + " ×" + s + " '" + KO[w] + "' → '" + KO[g] + "'"); }); }); });
      $("#recOut").innerHTML = "깨끗한 녹음 27가지 중 <b>" + ok + "개</b> 맞힘(" + fmt(ok / 27 * 100, 1) + "%)." + (rows.length ? "<br>틀린 것: " + rows.join(", ") : " 하나도 틀리지 않았습니다.");
    });
    draw();
  }

  /* ---------- 단계 5: HMM 그림 ---------- */
  function initHmmSvg() {
    var svg = $("#hmmSvg"); if (!svg) return;
    var NS = "http://www.w3.org/2000/svg";
    function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; }
    function text(x, y, s, size, col, anchor, weight) { var t = el("text", { x: x, y: y, "font-size": size || 14, fill: col || C.navy, "text-anchor": anchor || "middle", "font-family": K.FONT, "font-weight": weight || 400 }); t.textContent = s; return t; }
    var defs = el("defs", {}), m = el("marker", { id: "arr", markerWidth: 10, markerHeight: 10, refX: 8, refY: 5, orient: "auto" }, defs); el("path", { d: "M0,0 L10,5 L0,10 z", fill: C.navy }, m);
    text(20, 26, "\"하루\" 낱말 HMM (왼쪽 → 오른쪽)", 15, C.navy, "start", 700);
    var st = [["ㅎ", 0.6], ["ㅏ", 0.8], ["ㄹ", 0.5], ["ㅜ", 0.8]], xs = [140, 330, 520, 710];
    st.forEach(function (s, i) {
      var x = xs[i], y = 120;
      el("path", { d: "M" + (x - 18) + " " + (y - 34) + " C " + (x - 40) + " " + (y - 95) + ", " + (x + 40) + " " + (y - 95) + ", " + (x + 18) + " " + (y - 34), fill: "none", stroke: C.navy, "stroke-width": 1.8, "marker-end": "url(#arr)" });
      text(x, y - 78, fmt(s[1], 1), 13, C.teal);
      el("circle", { cx: x, cy: y, r: 36, fill: "#eef6f5", stroke: C.teal, "stroke-width": 2.5 }); text(x, y + 8, s[0], 24, C.navy, "middle", 700);
      if (i < 3) { el("line", { x1: x + 38, y1: y, x2: xs[i + 1] - 42, y2: y, stroke: C.navy, "stroke-width": 1.8, "marker-end": "url(#arr)" }); text((x + xs[i + 1]) / 2, y - 8, fmt(1 - s[1], 1), 13, C.amber); }
      text(x, y + 60, "MFCC 분포 b", 11, C.muted);
    });
    el("line", { x1: 20, y1: 200, x2: 880, y2: 200, stroke: C.line });
    text(20, 232, "오늘 계산에 쓸 장난감 HMM: 모음 V · 자음 C, 관측은 영교차율 낮음 L · 높음 H", 15, C.navy, "start", 700);
    var V = [250, 330], Cc = [560, 330];
    [[V, "V 모음", "#eef6f5", C.teal], [Cc, "C 자음", "#fff4e6", C.amber]].forEach(function (p) { el("circle", { cx: p[0][0], cy: p[0][1], r: 44, fill: p[2], stroke: p[3], "stroke-width": 2.5 }); text(p[0][0], p[0][1] + 6, p[1], 17, C.navy, "middle", 700); });
    el("path", { d: "M 295 315 Q 405 270 515 315", fill: "none", stroke: C.navy, "stroke-width": 1.8, "marker-end": "url(#arr)" }); text(405, 282, "a_VC 0.3", 13, C.amber);
    el("path", { d: "M 515 348 Q 405 395 295 348", fill: "none", stroke: C.navy, "stroke-width": 1.8, "marker-end": "url(#arr)" }); text(405, 392, "a_CV 0.6", 13, C.amber);
    text(150, 300, "a_VV 0.7", 13, C.teal); text(660, 300, "a_CC 0.4", 13, C.teal);
    text(250, 410, "b_V: L 0.9 · H 0.1", 13, C.muted); text(560, 410, "b_C: L 0.2 · H 0.8", 13, C.muted);
    text(790, 300, "처음 π", 13, C.navy); text(790, 320, "V 0.4 · C 0.6", 13, C.muted);
  }

  /* ---------- 장난감 HMM: Forward · Viterbi ---------- */
  var PI = [0.4, 0.6], A = [[0.7, 0.3], [0.6, 0.4]], B = [[0.9, 0.1], [0.2, 0.8]], SN = ["V", "C"], OB = { L: 0, H: 1 };
  var obs = ["H", "L", "L"];
  function forward(o) { var al = [[PI[0] * B[0][OB[o[0]]], PI[1] * B[1][OB[o[0]]]]];
    for (var t = 1; t < o.length; t++) { var p = al[t - 1]; al.push([0, 1].map(function (j) { return (p[0] * A[0][j] + p[1] * A[1][j]) * B[j][OB[o[t]]]; })); } return al; }
  function viterbi(o) { var d = [[PI[0] * B[0][OB[o[0]]], PI[1] * B[1][OB[o[0]]]]], bp = [[-1, -1]];
    for (var t = 1; t < o.length; t++) { var p = d[t - 1], row = [], br = []; [0, 1].forEach(function (j) { var c0 = p[0] * A[0][j], c1 = p[1] * A[1][j]; row.push(Math.max(c0, c1) * B[j][OB[o[t]]]); br.push(c0 >= c1 ? 0 : 1); }); d.push(row); bp.push(br); }
    var last = d[d.length - 1][0] >= d[d.length - 1][1] ? 0 : 1, path = [last]; for (t = o.length - 1; t > 0; t--) { last = bp[t][last]; path.unshift(last); } return { d: d, bp: bp, path: path }; }
  function sci(x) { return x >= 0.001 ? fmt(x, 4) : x.toExponential(2); }
  var vitDraw = null;
  function initForward() {
    var box = $("#fwObs"); if (!box) return;
    function render() {
      box.innerHTML = "";
      obs.forEach(function (o, t) { var b = document.createElement("button"); b.type = "button"; b.textContent = "t" + (t + 1) + ": " + o; b.className = o === "H" ? "on" : "";
        b.setAttribute("aria-label", (t + 1) + "번째 관측 " + (o === "H" ? "높음" : "낮음") + ", 눌러서 바꾸기"); b.addEventListener("click", function () { obs[t] = obs[t] === "H" ? "L" : "H"; render(); }); box.appendChild(b); });
      var al = forward(obs), P = al[al.length - 1][0] + al[al.length - 1][1];
      var html = "<tr><th>상태</th>" + obs.map(function (o, t) { return "<th>t" + (t + 1) + " (" + o + ")</th>"; }).join("") + "</tr>";
      [0, 1].forEach(function (s) { html += "<tr><td>α(" + SN[s] + ")</td>" + al.map(function (r) { return "<td>" + sci(r[s]) + "</td>"; }).join("") + "</tr>"; });
      $("#fwTable").innerHTML = html;
      $("#fwOut").innerHTML = "P(관측 | 모델) = α(V) + α(C) = <b>" + sci(P) + "</b> · 관측 " + obs.length + "개, 가능한 상태 길 2<sup>" + obs.length + "</sup> = " + Math.pow(2, obs.length) + "가지를 칸 " + obs.length * 2 + "개로 계산했습니다.";
      if (vitDraw) vitDraw(obs.length);
    }
    $("#fwAdd").addEventListener("click", function () { if (obs.length < 8) obs.push("L"); render(); });
    $("#fwDel").addEventListener("click", function () { if (obs.length > 1) obs.pop(); render(); });
    render();
  }
  function initViterbi() {
    var k = K.cv("vitCv"); if (!k) return;
    vitDraw = function (upto) {
      var v = viterbi(obs), T = obs.length; upto = upto == null ? T : upto; K.clear(k);
      var x0 = 90, x1 = k.w - 60, ys = [90, 210], X = function (t) { return T === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * t / (T - 1); };
      K.txt(k, "V 모음", 10, ys[0] + 5, C.teal, 14); K.txt(k, "C 자음", 10, ys[1] + 5, C.amber, 14);
      for (var t = 0; t < upto; t++) { K.txt(k, "t" + (t + 1) + " " + obs[t], X(t), 30, C.navy, 13, "center");
        if (t) [0, 1].forEach(function (j) { [0, 1].forEach(function (i) { var on = v.bp[t][j] === i; K.hline(k, X(t - 1) + 22, ys[i], X(t) - 22, ys[j], on ? C.navy : "#e1e6ec", on ? 2.5 : 1); }); }); }
      var done = upto >= T;
      if (done) for (t = 1; t < T; t++) K.hline(k, X(t - 1), ys[v.path[t - 1]], X(t), ys[v.path[t]], C.red, 5);
      for (t = 0; t < upto; t++) [0, 1].forEach(function (s) { var onp = done && v.path[t] === s; K.dot(k, X(t), ys[s], 22, onp ? C.red : "#fff"); k.g.strokeStyle = s ? C.amber : C.teal; k.g.lineWidth = 2; k.g.beginPath(); k.g.arc(X(t), ys[s], 22, 0, TAU); k.g.stroke(); K.txt(k, sci(v.d[t][s]), X(t), ys[s] + 42, C.ink, 12, "center"); });
      var al = forward(obs), greedy = al.map(function (r) { return r[0] >= r[1] ? 0 : 1; }), same = greedy.join() === v.path.join();
      $("#vitOut").innerHTML = done ? "가장 그럴듯한 상태 순서(빨간 길): <b>" + v.path.map(function (s) { return SN[s]; }).join(" → ") + "</b>, 그 확률 " + sci(Math.max.apply(null, v.d[T - 1])) +
        "<br>시각마다 α가 큰 상태만 따로 고르면: " + greedy.map(function (s) { return SN[s]; }).join(" → ") + (same ? " (이번엔 Viterbi와 같습니다. 관측을 바꿔 보세요.)" : " — <b>Viterbi와 다릅니다.</b>") : "격자를 왼쪽부터 채우는 중… (굵은 선: 각 칸으로 오는 가장 그럴듯한 직전 상태)";
    };
    $("#vitRun").addEventListener("click", function () { var T = obs.length, n = 1; if (K.REDUCED) { vitDraw(T); return; } (function f() { vitDraw(n); if (n++ < T) setTimeout(f, 700); })(); });
    vitDraw();
  }

  /* ---------- 단계 8: Baum-Welch ---------- */
  function initBW() {
    var k = K.cv("bwCv"); if (!k) return;
    var x = say("sia", "sia", 1, 5), n = 400, hop = 160, data = [], es = [];
    for (var s = 0; s + n <= x.length; s += hop) { var e = 0, z = 0; for (var i = 0; i < n; i++) { e += x[s + i] * x[s + i]; if (i && (x[s + i] >= 0) !== (x[s + i - 1] >= 0)) z++; } es.push(10 * Math.log10(e / n + 1e-12)); data.push(z / (n - 1)); }
    var mxE = Math.max.apply(null, es); data = data.filter(function (v, i) { return es[i] > mxE - 35; });
    var M, hist;
    function reset() { M = { pi: [0.5, 0.5], A: [[0.5, 0.5], [0.5, 0.5]], mu: [0.30, 0.36], v: [0.05, 0.05] }; hist = [step(true)]; draw(); }
    function gpdf(o, j) { return Math.exp(-(o - M.mu[j]) * (o - M.mu[j]) / (2 * M.v[j])) / Math.sqrt(TAU * M.v[j]); }
    function step(evalOnly) {
      var T = data.length, al = [], be = [], c = [], t, i, j;
      for (t = 0; t < T; t++) { var row = [0, 1].map(function (j) { return (t ? (al[t - 1][0] * M.A[0][j] + al[t - 1][1] * M.A[1][j]) : M.pi[j]) * gpdf(data[t], j); }); var sc = row[0] + row[1] || 1e-300; c.push(sc); al.push([row[0] / sc, row[1] / sc]); }
      var ll = c.reduce(function (s, v) { return s + Math.log(v); }, 0);
      if (evalOnly) return ll;
      be[T - 1] = [1, 1];
      for (t = T - 2; t >= 0; t--) be[t] = [0, 1].map(function (i) { return (M.A[i][0] * gpdf(data[t + 1], 0) * be[t + 1][0] + M.A[i][1] * gpdf(data[t + 1], 1) * be[t + 1][1]) / c[t + 1]; });
      var gam = al.map(function (a, t) { var g0 = a[0] * be[t][0], g1 = a[1] * be[t][1], s = g0 + g1; return [g0 / s, g1 / s]; });
      var xi = [[0, 0], [0, 0]];
      for (t = 0; t < T - 1; t++) { var tmp = [[0, 0], [0, 0]], sum = 0; for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) { tmp[i][j] = al[t][i] * M.A[i][j] * gpdf(data[t + 1], j) * be[t + 1][j]; sum += tmp[i][j]; } for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) xi[i][j] += tmp[i][j] / sum; }
      M.pi = gam[0].slice();
      for (i = 0; i < 2; i++) { var r = xi[i][0] + xi[i][1]; M.A[i] = [xi[i][0] / r, xi[i][1] / r]; }
      for (j = 0; j < 2; j++) { var gs = 0, ms = 0, vs = 0; gam.forEach(function (g, t) { gs += g[j]; ms += g[j] * data[t]; }); M.mu[j] = ms / gs; gam.forEach(function (g, t) { vs += g[j] * (data[t] - M.mu[j]) * (data[t] - M.mu[j]); }); M.v[j] = Math.max(1e-4, vs / gs); }
      M.gam = gam;
      return step(true);
    }
    function draw() {
      K.clear(k); var x0 = 40, x1 = 560, y0 = 20, y1 = k.h - 30, T = data.length;
      K.hline(k, x0, y1, x1, y1, C.muted); K.txt(k, "영교차율", x0, 14, C.navy, 12); K.txt(k, "조각 →", x1, k.h - 10, C.muted, 11, "right");
      var hi = M.mu[0] > M.mu[1] ? 0 : 1;
      data.forEach(function (v, t) { var g = M.gam ? M.gam[t][hi] : 0.5; K.dot(k, x0 + (x1 - x0) * t / (T - 1), y1 - (y1 - y0) * v, 4, g > 0.5 ? C.amber : g < 0.5 ? C.teal : "#adb5bd"); });
      [0, 1].forEach(function (j) { k.g.setLineDash([5, 4]); var yy = y1 - (y1 - y0) * M.mu[j]; K.hline(k, x0, yy, x1, yy, j === hi ? C.amber : C.teal, 1.5); k.g.setLineDash([]); K.txt(k, "μ " + fmt(M.mu[j], 2), x1 + 4, yy + 4, j === hi ? C.amber : C.teal, 12); });
      var X0 = 640, X1 = k.w - 20, lo = Math.min.apply(null, hist), top = Math.max.apply(null, hist);
      K.txt(k, "로그 우도", X0, 14, C.navy, 12); K.hline(k, X0, y1, X1, y1, C.muted);
      var xs = [], ys = []; hist.forEach(function (v, i) { xs.push(X0 + (X1 - X0) * i / Math.max(10, hist.length - 1)); ys.push(y1 - (y1 - y0) * (v - lo) / (top - lo + 1e-9)); });
      K.line(k, xs, ys, C.navy, 2); xs.forEach(function (xx, i) { K.dot(k, xx, ys[i], 3.5, C.navy); }); K.txt(k, "되풀이 →", X1, k.h - 10, C.muted, 11, "right");
      var other = 1 - hi;
      $("#bwOut").innerHTML = (hist.length - 1) + "번 배움 · 로그 우도 " + fmt(hist[0], 1) + " → <b>" + fmt(hist[hist.length - 1], 1) + "</b><br>" +
        "주황 상태(영교차율 높음, 'ㅅ' 쪽): 평균 " + fmt(M.mu[hi], 2) + ", 머무를 확률 " + fmt(M.A[hi][hi], 2) + " · 청록 상태(낮음, 모음 쪽): 평균 " + fmt(M.mu[other], 2) + ", 머무를 확률 " + fmt(M.A[other][other], 2);
    }
    $("#bwStep").addEventListener("click", function () { hist.push(step()); draw(); });
    $("#bwAuto").addEventListener("click", function () { var c = 0; (function f() { hist.push(step()); draw(); if (++c < 10) setTimeout(f, K.REDUCED ? 0 : 150); })(); });
    $("#bwReset").addEventListener("click", reset);
    reset();
  }

  /* ---------- 단계 9: 잡음 ---------- */
  function initNoise() {
    var k = K.cv("noiseCv"); if (!k) return;
    var SNRS = [null, 40, 20, 10, 5, 0], res = {};
    function draw() {
      K.clear(k); var x0 = 60, x1 = k.w - 20, y0 = 20, y1 = k.h - 40, bw = (x1 - x0) / SNRS.length;
      [0, 33.3, 50, 100].forEach(function (p) { var y = y1 - (y1 - y0) * p / 100; k.g.setLineDash(p === 33.3 ? [5, 4] : []); K.hline(k, x0, y, x1, y, p === 33.3 ? C.red : C.line); k.g.setLineDash([]); K.txt(k, p === 33.3 ? "우연 33%" : p + "%", x0 - 6, y + 4, p === 33.3 ? C.red : C.muted, 11, "right"); });
      SNRS.forEach(function (s, i) { var key = String(s), x = x0 + bw * i + bw * 0.2; K.txt(k, s == null ? "깨끗함" : s + "dB", x + bw * 0.3, k.h - 18, C.navy, 13, "center");
        if (res[key] != null) { var h = (y1 - y0) * res[key].acc; k.g.fillStyle = C.teal; k.g.fillRect(x, y1 - h, bw * 0.6, h); K.txt(k, fmt(res[key].acc * 100, 0) + "%", x + bw * 0.3, y1 - h - 6, C.ink, 13, "center"); } });
    }
    function runOne(s) {
      var ok = 0, err = {};
      ["haru", "sia", "moa"].forEach(function (p, pi) { [0.7, 1, 1.4].forEach(function (sp, si) { WORDS.forEach(function (w, wi) {
        var x = addNoise(say(w, p, sp, 5), s, 100 + pi * 9 + si * 3 + wi), g = recognize(K.mfccSeq(x, SR)).best; if (g === w) ok++; else { var kk = KO[w] + "→" + KO[g]; err[kk] = (err[kk] || 0) + 1; } }); }); });
      return { acc: ok / 27, ok: ok, err: err };
    }
    $("#noiseRun").addEventListener("click", function () {
      var btn = this; btn.disabled = true; res = {}; var i = 0;
      (function next() {
        if (i >= SNRS.length) { btn.disabled = false;
          var lines = SNRS.map(function (s) { var r = res[String(s)], e = Object.keys(r.err).map(function (k2) { return k2 + " " + r.err[k2] + "번"; }).join(", "); return (s == null ? "깨끗함" : s + "dB") + ": " + r.ok + "/27" + (e ? " (" + e + ")" : ""); });
          $("#noiseOut").innerHTML = lines.join("<br>"); draw(); return; }
        $("#noiseOut").textContent = (SNRS[i] == null ? "깨끗한 소리" : SNRS[i] + "dB") + " 시험 중…";
        setTimeout(function () { res[String(SNRS[i])] = runOne(SNRS[i]); draw(); i++; next(); }, 30);
      })();
    });
    draw();
  }

  /* ---------- 오늘의 목소리: F0 상자그림 ---------- */
  function f0Frames(x) { var n = 640, hop = 160, out = [];
    for (var s = 0; s + n <= x.length; s += hop) { var r0 = 0, i; for (i = 0; i < n; i++) r0 += x[s + i] * x[s + i]; if (r0 / n < 0.002) continue;
      var best = 0, bl = 0; for (var L = 40; L <= 160; L++) { var r = 0; for (i = 0; i + L < n; i++) r += x[s + i] * x[s + i + L]; r /= r0; if (r > best) { best = r; bl = L; } }
      if (best > 0.5) out.push(SR / bl); } return out; }
  function q(arr, p) { var a = arr.slice().sort(function (u, v) { return u - v; }), i = (a.length - 1) * p, lo = Math.floor(i); return a[lo] + (a[Math.min(a.length - 1, lo + 1)] - a[lo]) * (i - lo); }
  function initVoice() {
    var cl = $("#voiceClips");
    if (cl) ["haru", "sia", "moa"].forEach(function (p) { WORDS.forEach(function (w) { var d = document.createElement("div"); d.className = "clip"; d.setAttribute("data-src", "../../audio/ep02/" + p + "_says_" + w + ".wav"); d.setAttribute("data-label", K.VOICES[p].name + "가 '" + KO[w] + "'"); cl.appendChild(d); }); });
    var k = K.cv("boxCv"); if (!k) return;
    var who = ["haru", "sia", "moa"], dist = {}, med = {};
    who.forEach(function (p) { var all = []; WORDS.forEach(function (w) { [1, 2, 3].forEach(function (sd) { all = all.concat(f0Frames(say(w, p, 1, sd))); }); }); dist[p] = all; med[p] = q(all, 0.5); });
    var order = who.slice().sort(function (a, b) { return med[a] - med[b]; }), cuts = [(med[order[0]] + med[order[1]]) / 2, (med[order[1]] + med[order[2]]) / 2];
    K.clear(k); var x0 = 120, x1 = k.w - 30, F0 = [140, 340]; function X(f) { return x0 + (x1 - x0) * (f - F0[0]) / (F0[1] - F0[0]); }
    for (var f = 150; f <= 340; f += 25) { K.hline(k, X(f), 10, X(f), k.h - 30); K.txt(k, f + "Hz", X(f), k.h - 12, C.muted, 11, "center"); }
    who.forEach(function (p, i) { var y = 50 + i * 80, a = dist[p], v = K.VOICES[p], q1 = q(a, 0.25), q3 = q(a, 0.75), lo = q(a, 0.05), hi = q(a, 0.95);
      K.txt(k, v.name, x0 - 14, y + 5, v.col, 15, "right");
      K.hline(k, X(lo), y, X(q1), y, v.col, 2); K.hline(k, X(q3), y, X(hi), y, v.col, 2); K.hline(k, X(lo), y - 10, X(lo), y + 10, v.col, 2); K.hline(k, X(hi), y - 10, X(hi), y + 10, v.col, 2);
      k.g.fillStyle = v.col + "33"; k.g.fillRect(X(q1), y - 20, X(q3) - X(q1), 40); k.g.strokeStyle = v.col; k.g.lineWidth = 2; k.g.strokeRect(X(q1), y - 20, X(q3) - X(q1), 40);
      K.hline(k, X(med[p]), y - 20, X(med[p]), y + 20, C.ink, 3); });
    cuts.forEach(function (c) { k.g.setLineDash([6, 4]); K.hline(k, X(c), 14, X(c), k.h - 34, C.red, 2); k.g.setLineDash([]); K.txt(k, fmt(c, 0) + "Hz", X(c) + 4, 24, C.red, 12); });
    var ok = 0, tot = 0;
    who.forEach(function (p) { WORDS.forEach(function (w) { [4, 5, 6].forEach(function (sd) { var fr = f0Frames(say(w, p, 1, sd)); if (!fr.length) return; var m = q(fr, 0.5), g = m < cuts[0] ? order[0] : m < cuts[1] ? order[1] : order[2]; if (g === p) ok++; tot++; }); }); });
    $("#boxOut").innerHTML = "중앙값(검은 선): " + who.map(function (p) { return K.VOICES[p].name + " " + fmt(med[p], 0) + "Hz"; }).join(" · ") + "<br>구분 기준(빨간 점선): " + fmt(cuts[0], 0) + "Hz 아래는 " + K.VOICES[order[0]].name + ", " + fmt(cuts[1], 0) + "Hz 위는 " + K.VOICES[order[2]].name + ", 사이는 " + K.VOICES[order[1]].name +
      ".<br>새 낱말 " + tot + "개를 낱말별 F0 중앙값으로 가르면 <b>" + ok + "개</b> 맞힘(" + fmt(ok / tot * 100, 0) + "%). 상자 수염이 겹치는 만큼 높이 하나로는 틀릴 때가 있습니다.";
  }

  function boot() {
    initLen(); initCost(); initToy(); initRec(); initHmmSvg(); initForward(); initViterbi(); initBW(); initNoise(); initVoice();
    K.initQuiz(); $$(".clip").forEach(K.initClip);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
