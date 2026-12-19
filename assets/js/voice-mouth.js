/* voice-mouth.js — 발음 기호 옆에 입안(옆에서 자른 단면)의 혀·입술·턱·여린입천장 움직임을 그립니다.
   voice-tts.js(그리고 영어는 voice-en.js) 다음에 불러옵니다. 외부 라이브러리 없음.
   - K.mouth(el): 단면도 하나를 el 안에 만들고 { set(unit), play(s, sr), stop() } 를 돌려줍니다.
   - K.ARTIC[unit]: 소리 단위 → 조음 목표(혀 높이 h, 혀 앞뒤 f, 혀끝 올림 t, 턱 벌림 j, 입술 둥글게 r, 입술 닫힘 c, 코 n, 목청 울림 v)
   - K.IPA[unit]: 소리 단위 → [국제음성기호, 한글·영어 예, 조음 위치 설명]
   모음 목표는 단위의 포먼트에서 바로 얻습니다: F1이 낮을수록 혀가 높고, F2가 높을수록 혀가 앞. 단순화한 그림이며 실제 MRI 단면과는 차이가 있습니다. */
(function (W) {
  "use strict";
  var K = W.VK, PH = K.TTS_PH, NS = "http://www.w3.org/2000/svg";
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var ROUND = { o: 0.7, u: 1, w: 1, EUW: 1, EUH: 0.6, EOA: 0.75, EAO: 0.45, EW: 1, ER: 0.35, EER: 0.35 };
  function vowelTarget(F, key) {
    var h = clamp((820 - F[0]) / 520, 0, 1), f = clamp((F[1] - 750) / 1650, 0, 1);
    return { h: h, f: f, t: 0, j: clamp((F[0] - 250) / 600, 0.05, 1), r: ROUND[key] || 0, c: 0, n: 0, v: 1 };
  }
  var CONS = {
    bp: { h: 0.4, f: 0.5, t: 0, j: 0.1, r: 0, c: 1, n: 0, v: 0 }, m: { h: 0.4, f: 0.5, t: 0, j: 0.1, r: 0, c: 1, n: 1, v: 1 },
    bt: { h: 0.5, f: 0.75, t: 1, j: 0.15, r: 0, c: 0, n: 0, v: 0 }, n: { h: 0.5, f: 0.75, t: 1, j: 0.15, r: 0, c: 0, n: 1, v: 1 },
    bk: { h: 1, f: 0.15, t: 0, j: 0.2, r: 0, c: 0, n: 0, v: 0, back: 1 }, ng: { h: 1, f: 0.15, t: 0, j: 0.2, r: 0, c: 0, n: 1, v: 1, back: 1 },
    s: { h: 0.6, f: 0.8, t: 0.88, j: 0.1, r: 0, c: 0, n: 0, v: 0 }, ss: { h: 0.62, f: 0.8, t: 0.9, j: 0.08, r: 0, c: 0, n: 0, v: 0 },
    sh: { h: 0.85, f: 0.85, t: 0.7, j: 0.12, r: 0.2, c: 0, n: 0, v: 0 }, h: { h: 0.35, f: 0.5, t: 0, j: 0.45, r: 0, c: 0, n: 0, v: 0 },
    r: { h: 0.55, f: 0.7, t: 0.95, j: 0.25, r: 0, c: 0, n: 0, v: 1 }, l: { h: 0.5, f: 0.7, t: 1, j: 0.25, r: 0, c: 0, n: 0, v: 1 },
    ER: { h: 0.65, f: 0.45, t: 0.75, j: 0.25, r: 0.35, c: 0, n: 0, v: 1, curl: 1 }, EL: { h: 0.5, f: 0.7, t: 1, j: 0.25, r: 0, c: 0, n: 0, v: 1 },
    ELD: { h: 0.6, f: 0.3, t: 1, j: 0.25, r: 0, c: 0, n: 0, v: 1 },
    EF: { h: 0.4, f: 0.5, t: 0, j: 0.12, r: 0, c: 0, n: 0, v: 0, lab: 1 }, ETH: { h: 0.5, f: 0.95, t: 0.7, j: 0.2, r: 0, c: 0, n: 0, v: 0, dent: 1 },
    EZH: { h: 0.85, f: 0.8, t: 0.7, j: 0.12, r: 0.3, c: 0, n: 0, v: 1 },
    _: { h: 0.35, f: 0.5, t: 0, j: 0.12, r: 0, c: 0, n: 0, v: 0 }
  };
  var IPA = {
    a: ["a", "ㅏ (아)", "혀를 낮게, 입을 크게"], eo: ["ʌ", "ㅓ (어)", "혀 가운데·뒤, 입 중간"], o: ["o", "ㅗ (오)", "혀 뒤·중간, 입술 둥글게"],
    u: ["u", "ㅜ (우)", "혀 뒤를 높게, 입술 둥글게 내밀기"], eu: ["ɯ", "ㅡ (으)", "혀 뒤를 높게, 입술은 펴기"], i: ["i", "ㅣ (이)", "혀 앞을 높게, 입술 펴기"],
    e: ["e", "ㅔ (에)", "혀 앞·중간"], y: ["j", "ㅑ·ㅕ의 반모음", "ㅣ 자리에서 미끄러지기"], w: ["w", "ㅘ·ㅝ의 반모음", "ㅜ 자리에서 미끄러지기"],
    r: ["ɾ", "ㄹ (첫소리)", "혀끝으로 잇몸을 한 번 톡"], l: ["l", "ㄹ (받침)", "혀끝을 잇몸에 대고 양옆으로 숨"], m: ["m", "ㅁ", "두 입술을 닫고 코로"],
    n: ["n", "ㄴ", "혀끝을 잇몸에 대고 코로"], ng: ["ŋ", "ㅇ (받침)", "혀 뒤를 여린입천장에 대고 코로"], h: ["h", "ㅎ·거센 숨", "목청 사이로 숨만"],
    s: ["s", "ㅅ", "혀끝을 잇몸 가까이, 좁은 틈으로 숨"], ss: ["s͈", "ㅆ", "ㅅ보다 세고 길게"], sh: ["ɕ", "ㅈ·ㅊ의 뒷부분(마찰)", "혀 앞을 입천장 가까이. ㅈ 전체는 [tɕ]: 혀끝으로 막았다가(ㄷ 자리) 이 마찰로 풂"],
    bp: ["p", "ㅂ·ㅍ·ㅃ", "두 입술을 닫았다가 터뜨리기"], bt: ["t", "ㄷ·ㅌ·ㄸ", "혀끝을 잇몸에 댔다가 떼기"], bk: ["k", "ㄱ·ㅋ·ㄲ", "혀 뒤를 여린입천장에 댔다가 떼기"],
    _: ["", "쉼·막음", "입안을 막고 잠깐 멈춤"],
    EIY: ["i", "see", "혀 앞을 아주 높게"], EIH: ["ɪ", "sit", "혀 앞을 조금 덜 높게"], EEH: ["ɛ", "bed", "혀 앞·중간 아래"], EAE: ["æ", "cat", "혀 앞을 낮게, 입 크게"],
    EAH: ["ʌ", "cup", "혀 가운데"], EAA: ["ɑ", "father", "혀 뒤를 낮게"], EAO: ["ɔ", "thought", "혀 뒤·낮게, 입술 조금 둥글게"], EUH: ["ʊ", "book", "혀 뒤를 높게, 입술 조금 둥글게"],
    EUW: ["u", "food", "혀 뒤를 아주 높게, 입술 둥글게"], EER: ["ɝ", "bird", "혀를 말아 올림"], ESW: ["ə", "about", "힘을 뺀 가운데 모음"], EEI: ["e", "day의 앞", "혀 앞·중간"],
    EOA: ["o", "go의 앞", "혀 뒤·중간, 입술 둥글게"], ER: ["ɹ", "red", "혀를 말아 올리고 입술 조금 둥글게"], EL: ["l", "let", "혀끝을 잇몸에"], ELD: ["ɫ", "feel", "혀끝은 잇몸, 혀 뒤도 올림"],
    EW: ["w", "we", "입술 둥글게"], EY: ["j", "yes", "혀 앞을 높게"], EVB: ["", "울리는 막음", "막은 채로 목청만 울림"], EF: ["f", "fine (v도 같은 자리)", "아랫입술을 윗니에"],
    ETH: ["θ", "think", "혀끝을 윗니 사이에"], EZH: ["ʒ", "vision", "혀 앞을 입천장 가까이"]
  };
  K.IPA = IPA;
  K.articTarget = function (u) {
    if (CONS[u]) return CONS[u];
    var p = PH[u];
    if (p && p.F) return vowelTarget(p.F, u);
    return CONS._;
  };
  K.ARTIC = CONS;

  function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

  /* 단면도: 왼쪽이 입술, 오른쪽이 목. 좌표는 300×250 */
  K.mouth = function (box, opt) {
    opt = opt || {};
    var svg = el("svg", { viewBox: "0 0 300 250", role: "img", "aria-label": "입안 옆 단면: 혀·입술·턱·여린입천장의 움직임", style: "width:100%;max-width:" + (opt.max || 360) + "px;display:block;background:#fff" }, null);
    box.appendChild(svg);
    // 얼굴 옆선과 머리 바깥(고정)
    el("path", { d: "M70 40 C 60 70 58 85 62 98 L 52 112 L 62 118", fill: "none", stroke: "#c9ced6", "stroke-width": 3 }, svg);
    el("path", { d: "M215 60 C 250 70 268 120 262 170 L 258 250", fill: "none", stroke: "#e3e6eb", "stroke-width": 3 }, svg);
    // 코 안(빈 공간)과 입천장
    el("path", { d: "M78 72 C 120 66 170 66 212 80 L 212 92 C 170 84 120 84 82 88 Z", fill: "#f4f6f9", stroke: "#d0d5dd" }, svg);
    el("path", { d: "M82 96 C 100 88 120 86 150 87 C 170 88 185 90 196 96", fill: "none", stroke: "#8a94a6", "stroke-width": 5, "stroke-linecap": "round" }, svg); // 굳은입천장
    var velum = el("path", { fill: "#f3b7c3", stroke: "#d77a8f", "stroke-width": 2 }, svg); // 여린입천장
    el("path", { d: "M218 92 L 218 228", stroke: "#8a94a6", "stroke-width": 5, "stroke-linecap": "round" }, svg); // 인두 뒷벽
    // 윗니(고정), 아랫니·아래턱(움직임)
    el("path", { d: "M80 96 L 84 112 L 90 97 Z", fill: "#fff", stroke: "#8a94a6", "stroke-width": 1.5 }, svg);
    var jaw = el("g", {}, svg);
    el("path", { d: "M84 140 L 88 126 L 93 140 Z", fill: "#fff", stroke: "#8a94a6", "stroke-width": 1.5 }, jaw);
    el("path", { d: "M70 150 C 75 170 100 182 150 180 L 196 176", fill: "none", stroke: "#c9ced6", "stroke-width": 3 }, jaw);
    var tongue = el("path", { fill: "#f08ca0", stroke: "#c8506b", "stroke-width": 2, "stroke-linejoin": "round" }, svg);
    var upLip = el("path", { fill: "#f6a6a0", stroke: "#c8605a", "stroke-width": 2 }, svg);
    var loLip = el("path", { fill: "#f6a6a0", stroke: "#c8605a", "stroke-width": 2 }, svg);
    // 목청(울리면 물결)
    var glot = el("path", { fill: "none", stroke: "#0f8f84", "stroke-width": 3, "stroke-linecap": "round" }, svg);
    var air = el("path", { fill: "none", stroke: "#4c6ef5", "stroke-width": 2, "stroke-dasharray": "4 4", opacity: 0.0 }, svg);
    if (opt.labels !== false) [["입술", 26, 116], ["윗니", 70, 92], ["입천장", 120, 82], ["여린입천장", 196, 70], ["코안", 132, 64], ["혀", 140, 196], ["목청", 226, 214], ["목", 226, 160]].forEach(function (q) {
      var tx = el("text", { x: q[1], y: q[2], "font-size": 11, fill: "#5c6577", "font-family": "sans-serif" }, svg); tx.textContent = q[0]; });
    var cap = opt.caption === false ? null : document.createElement("div");
    if (cap) { cap.className = "mouth-cap"; cap.style.cssText = "font-size:14px;line-height:1.5;margin-top:4px;min-height:42px"; box.appendChild(cap); }

    var cur = { h: 0.35, f: 0.5, t: 0, j: 0.12, r: 0, c: 0, n: 0, v: 0, back: 0, lab: 0, dent: 0, curl: 0 }, goal = cur, raf = null, phase = 0;
    function draw() {
      var s = cur, jy = 26 * s.j;                                     // 턱이 내려가는 양
      jaw.setAttribute("transform", "translate(0," + jy.toFixed(1) + ")");
      // 혀: 바닥선 위에 혀등 봉우리(가우스 모양) + 혀끝 들림. 봉우리 위치 = 앞뒤(f), 높이 = 높낮이(h)
      var fl0 = 166 + jy * 0.7, dx = 178 - 62 * s.f, dy = 166 - 70 * s.h + jy * 0.45, wd = 40 + 12 * (1 - s.h);
      if (s.back > 0.01) { var bb = s.back; dx = dx * (1 - bb) + 176 * bb; dy = dy * (1 - bb) + 100 * bb; wd = wd * (1 - bb) + 30 * bb; }
      var tipX = 98 + 4 * s.f - 12 * s.dent + 12 * s.curl, tipTop = 100 + 8 * s.dent, pts = [];
      for (var x = tipX; x <= 206; x += 2) {
        var floor = fl0 + Math.max(0, x - 165) * 1.15, y = floor - (floor - dy) * Math.exp(-Math.pow((x - dx) / wd, 2));
        var lift = s.t * Math.exp(-Math.pow((x - tipX) / 14, 2)), ty = (fl0 - 4) - lift * ((fl0 - 4) - tipTop);
        if (x < tipX + 6) y = Math.min(y, fl0 - 4 + (tipX + 6 - x) * 0.6);
        pts.push([x, Math.min(y, ty + (x - tipX) * 0.15 * (1 - s.t) + 4 * (1 - s.t))]);
      }
      var d = "M" + pts.map(function (q) { return q[0].toFixed(1) + " " + q[1].toFixed(1); }).join(" L ") +
        " L 200 226 C 170 " + (196 + jy * 0.5) + " 130 " + (184 + jy * 0.8) + " " + (tipX + 4) + " " + (fl0 + 10) + " Q " + (tipX - 3) + " " + (fl0 + 4) + " " + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1) + " Z";
      tongue.setAttribute("d", d);
      // 입술: 둥글게(r)는 앞으로 내밀고 틈을 줄임, 닫힘(c)
      var px = 58 - 10 * s.r, gap = s.c ? 0 : Math.max(1.5, (6 + 20 * s.j) * (1 - 0.6 * s.r));
      var mid = 118 + jy * 0.5, uy = mid - gap / 2, ly = mid + gap / 2;
      if (s.lab > 0.01) { ly = ly * (1 - s.lab) + 110 * s.lab; uy = Math.min(uy, uy * (1 - s.lab) + 104 * s.lab); }
      upLip.setAttribute("d", "M76 100 C 66 102 " + (px - 2) + " " + (uy - 10) + " " + px + " " + uy + " L 80 " + (uy + 1) + " Z");
      loLip.setAttribute("d", "M" + px + " " + ly + " C " + (px - 2) + " " + (ly + 12) + " 70 " + (ly + 18) + " 80 " + (ly + 20) + " L 84 " + (ly - 1) + " Z");
      // 여린입천장: 코(n)면 내려가 코로 숨이 나감
      var vx = 214 - 6 * s.n, vy = 116 + 18 * s.n;
      velum.setAttribute("d", "M194 92 C 204 94 " + (vx + 2) + " " + (vy - 12) + " " + vx + " " + vy + " C " + (vx - 6) + " " + (vy - 4) + " 200 104 192 100 Z");
      // 목청
      var a = s.v > 0.5 ? 3 * Math.sin(phase) : 0;
      glot.setAttribute("d", "M206 214 Q 212 " + (210 + a) + " 218 214 M206 220 Q 212 " + (224 - a) + " 218 220");
      // 숨길
      air.setAttribute("opacity", (s.v < 0.5 && !s.c ? 0.7 : 0).toString());
      air.setAttribute("d", s.n > 0.5 ? "M212 210 L 212 120 C 205 95 180 80 120 78 L 74 78" : "M212 210 L 212 130 C 190 120 150 " + (112 + jy * 0.4) + " " + (px - 6) + " " + (118 + jy * 0.5));
    }
    function label(u) {
      if (!cap) return;
      var p = IPA[u]; if (!p) { cap.textContent = ""; return; }
      cap.innerHTML = (p[0] ? "<b style=\"font-size:20px;font-family:serif\">[" + p[0] + "]</b> " : "") + "<b>" + p[1] + "</b> · " + p[2] +
        (goal.v > 0.5 ? " · 목청 울림" : " · 목청 쉼") + (goal.n > 0.5 ? " · 코로 숨" : "");
    }
    function tick(stepTo) {
      var k = stepTo == null ? 0.35 : stepTo;
      for (var key in cur) cur[key] = cur[key] + ((goal[key] || 0) - cur[key]) * k;
      phase += 1.3; draw();
    }
    var still = W.matchMedia && W.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function settle() { cancelAnimationFrame(raf); if (still) { tick(1); return; } var n = 0; (function loop() { tick(); if (++n < 18) raf = requestAnimationFrame(loop); })(); }
    var api = {
      svg: svg,
      set: function (u) { goal = Object.assign({ back: 0, lab: 0, dent: 0, curl: 0 }, K.articTarget(u)); label(u); settle(); },
      /* s: K.speak / K.speakEnSync 결과(units·starts·lens), 소리를 K.play로 같이 틉니다 */
      play: function (s, sr, onUnit, endUnit) {
        cancelAnimationFrame(raf);
        var a = K.ctx(), t0 = a ? a.currentTime : 0, last = -1, units = s.units || [];
        K.play(s.y, sr);
        (function loop() {
          var t = a ? (a.currentTime - t0) * sr : 0, j = -1;
          for (var q = 0; q < units.length; q++) if (t >= s.starts[q] && t < s.starts[q] + s.lens[q]) { j = q; break; }
          if (j >= 0 && j !== last) {
            last = j; var u = units[j][0];
            if (u === "_" || u === "EVB") { for (var z = j + 1; z < units.length; z++) { var nk = units[z][0]; if (CONS[nk] && nk !== "_" && nk !== "h") { u = nk; break; } if (PH[nk] && PH[nk].F) break; } }
            goal = Object.assign({ back: 0, lab: 0, dent: 0, curl: 0 }, K.articTarget(u)); if (units[j][0] === "EVB") goal.v = 1; if (units[j][0] === "_" ) goal.v = 0;
            label(units[j][0] === "_" || units[j][0] === "EVB" ? units[j][0] : u); if (onUnit) onUnit(j, u);
          }
          tick(still ? 1 : 0.45);
          if (t < s.y.length) raf = requestAnimationFrame(loop); else { goal = Object.assign({ back: 0, lab: 0, dent: 0, curl: 0 }, endUnit ? K.articTarget(endUnit) : CONS._); label(endUnit || "_"); settle(); }
        })();
      },
      stop: function () { cancelAnimationFrame(raf); }
    };
    draw(); label("_");
    return api;
  };
})(window);
