/* voice-en.js — 영어 말하기(규칙 기반). tools/voice_en.py 와 같은 표·규칙. voice-tts.js 다음에 불러옵니다.
   발음 사전: CMU Pronouncing Dictionary (assets/data/cmudict.txt, 허가 assets/data/CMUDICT_LICENSE.txt). 처음 쓸 때 한 번 내려받습니다. */
(function (W) {
  "use strict";
  var K = W.VK, PH = K.TTS_PH;
  var EN = {
    EIY: ["v", [342, 2322, 3000, 3700], 0.9], EIH: ["v", [427, 2034, 2684, 3600], 0.9], EEH: ["v", [580, 1799, 2605, 3500], 0.95],
    EAE: ["v", [650, 1900, 2600, 3500], 1.0], EAH: ["v", [623, 1200, 2550, 3400], 0.95], EAA: ["v", [768, 1333, 2522, 3400], 1.0],
    EAO: ["v", [652, 997, 2538, 3400], 0.95], EUH: ["v", [469, 1122, 2434, 3300], 0.9], EUW: ["v", [378, 997, 2343, 3300], 0.9],
    EER: ["v", [474, 1379, 1710, 3300], 0.9], ESW: ["v", [500, 1450, 2500, 3400], 0.7], EEI: ["v", [476, 2089, 2691, 3600], 0.95], EOA: ["v", [497, 910, 2459, 3300], 0.95],
    ER: ["v", [420, 1250, 1650, 3200], 0.5], EL: ["v", [380, 1100, 2600, 3400], 0.5], ELD: ["v", [450, 850, 2600, 3300], 0.5],
    EW: ["v", [320, 750, 2300, 3300], 0.55], EY: ["v", [300, 2300, 3000, 3700], 0.55], EVB: ["n", [200, 1000, 2400, 3300], 0.12],
    EF: ["f", [4500, 4000], 0.16], ETH: ["f", [5000, 4000], 0.12], EZH: ["f", [3000, 2000], 0.2]
  };
  Object.keys(EN).forEach(function (k) { var e = EN[k]; PH[k] = e[0] === "f" ? { k: "f", fc: e[1][0], bw: e[1][1], A: e[2] } : { k: e[0], F: e[1], A: e[2] }; });
  var DIPH = { AY: ["EAA", "EIH"], AW: ["EAA", "EUH"], OY: ["EAO", "EIY"], EY: ["EEI", "EIY"], OW: ["EOA", "EUH"] };
  var MONO = { IY: "EIY", IH: "EIH", EH: "EEH", AE: "EAE", AH: "EAH", AA: "EAA", AO: "EAO", UH: "EUH", UW: "EUW", ER: "EER" };
  var FUNC = {}; "a an the to of in on at for and or but is am are was were be been i i'm you we he she it they my your our me us him her them this that with as from by do does did can will just so not no".split(" ").forEach(function (w) { FUNC[w] = 1; });
  var LEX = { haru: "HH AA1 R UW0", sia: "S IY1 AH0", moa: "M OW1 AH0", ahnboat: "AA1 N B OW2 T" };
  var L2S = [["tion", "SH AH0 N"], ["ch", "CH"], ["sh", "SH"], ["th", "TH"], ["ph", "F"], ["ck", "K"], ["ng", "NG"], ["ee", "IY1"], ["oo", "UW1"], ["ou", "AW1"], ["ai", "EY1"], ["ay", "EY1"],
    ["a", "AE1"], ["e", "EH1"], ["i", "IH1"], ["o", "AA1"], ["u", "AH1"], ["y", "IY0"], ["b", "B"], ["c", "K"], ["d", "D"], ["f", "F"], ["g", "G"], ["h", "HH"], ["j", "JH"], ["k", "K"],
    ["l", "L"], ["m", "M"], ["n", "N"], ["p", "P"], ["q", "K"], ["r", "R"], ["s", "S"], ["t", "T"], ["v", "V"], ["w", "W"], ["x", "K S"], ["z", "Z"]];
  var DICT = null, loading = null;
  var base = (function () { var s = document.currentScript && document.currentScript.src; return s ? s.replace(/js\/voice-en\.js.*$/, "") : "../../assets/"; })();
  K.loadEnDict = function () {
    if (DICT) return Promise.resolve(DICT);
    if (!loading) loading = fetch(base + "data/cmudict.txt").then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (t) {
      DICT = {}; t.split("\n").forEach(function (line) { var i = line.indexOf(" "); if (i > 0) { var w = line.slice(0, i); if (!DICT[w]) DICT[w] = line.slice(i + 1); } }); return DICT; });
    return loading;
  };
  function isDigitEnd(p) { var c = p.charAt(p.length - 1); return c >= "0" && c <= "9"; }
  function guess(word) { var out = [], i = 0; while (i < word.length) { var hit = false; for (var j = 0; j < L2S.length; j++) { var g = L2S[j][0]; if (word.substr(i, g.length) === g) { out.push(L2S[j][1]); i += g.length; hit = true; break; } } if (!hit) i++; }
    var ph = out.join(" ").split(" ").filter(Boolean), seen = false; for (var k = 0; k < ph.length; k++) if (isDigitEnd(ph[k])) { ph[k] = ph[k].slice(0, -1) + (seen ? "0" : "1"); seen = true; } return ph.join(" "); }
  var NUM = "zero one two three four five six seven eight nine ten".split(" ");
  K.g2pEn = function (text) {
    var toks = text.replace(/—/g, ",").match(/[A-Za-z']+|\d+|[.,!?;:…]/g) || [], words = [];
    toks.forEach(function (t) { if (/^\d+$/.test(t)) t.split("").forEach(function (c) { words.push(NUM[+c]); }); else if (/^[.,!?;:…]$/.test(t)) { if (words.length) words.push(t); } else words.push(t.toLowerCase()); });
    var out = [];
    words.forEach(function (t) {
      if (/^[.,!?;:…]$/.test(t)) { var b = { ";": ",", ":": ",", "…": "," }[t] || t; if (out.length) out[out.length - 1][2] = b; return; }
      var ph = (LEX[t] || (DICT && (DICT[t] || DICT[t.replace(/'/g, "")])) || guess(t)).split(" ");
      if (FUNC[t]) ph = ph.map(function (p) { return p.charAt(p.length - 1) === "1" ? p.slice(0, -1) + "0" : p; });
      out.push([t, ph, ""]); });
    if (out.length && !out[out.length - 1][2]) out[out.length - 1][2] = ".";
    return out;
  };
  K.unitsEn = function (words) {
    var us = [], acc = [];
    function add(p, d, wi) { us.push([p, d, wi]); }
    words.forEach(function (wd, wi) { var ph = wd[1], brk = wd[2], fin = brk === "." || brk === "?" || brk === "!", n = ph.length;
      ph.forEach(function (p, k) {
        var dg = isDigitEnd(p), bs = dg ? p.slice(0, -1) : p, st = dg ? +p.slice(-1) : null, nxt = k + 1 < n ? ph[k + 1] : null;
        var lastV = st !== null && !ph.slice(k + 1).some(isDigitEnd), stretch = lastV ? (fin ? 1.5 : brk === "," ? 1.2 : 1) : 1;
        var prevV = us.length && (PH[us[us.length - 1][0]].k === "v" || PH[us[us.length - 1][0]].k === "n");
        if (st !== null) { var dur = (st === 1 ? 0.14 : st === 2 ? 0.11 : 0.065) * stretch;
          if (st && ["B", "D", "G", "V", "Z", "DH", "M", "N", "NG", "L"].indexOf(nxt) >= 0) dur *= 1.15;
          if (bs === "AH" && st === 0) { acc.push([us.length, 0, wi]); add("ESW", dur, wi); }
          else if (DIPH[bs]) { acc.push([us.length, st, wi]); add(DIPH[bs][0], dur * 0.55, wi); add(DIPH[bs][1], dur * 0.45, wi); }
          else { acc.push([us.length, st, wi]); add(MONO[bs], dur, wi); }
          return; }
        var strNext = nxt !== null && /[12]$/.test(nxt);
        if (bs === "P" || bs === "T" || bs === "K") { var b = { P: "bp", T: "bt", K: "bk" }[bs], afterS = k > 0 && ph[k - 1] === "S";
          if (nxt === null || !isDigitEnd(nxt)) { add("_", 0.05, wi); add(b, 0.006, wi); }
          else if (strNext && !afterS) { add("_", 0.05, wi); add(b, 0.01, wi); add("h", 0.06, wi); }
          else { add("_", 0.035, wi); add(b, 0.008, wi); add("h", 0.015, wi); } }
        else if (bs === "B" || bs === "D" || bs === "G") { add("EVB", prevV ? 0.04 : 0.03, wi); add({ B: "bp", D: "bt", G: "bk" }[bs], 0.007, wi); }
        else if (bs === "CH") { add("_", 0.045, wi); add("bt", 0.008, wi); add("sh", 0.06, wi); }
        else if (bs === "JH") { add("EVB", 0.035, wi); add("bt", 0.007, wi); add("EZH", 0.04, wi); }
        else if (bs === "S") add("s", 0.09, wi);
        else if (bs === "Z") { add("EVB", 0.02, wi); add("s", 0.06, wi); }
        else if (bs === "SH") add("sh", 0.09, wi);
        else if (bs === "ZH") { add("EVB", 0.02, wi); add("EZH", 0.06, wi); }
        else if (bs === "F") add("EF", 0.08, wi);
        else if (bs === "V") { add("EVB", 0.03, wi); add("EF", 0.035, wi); }
        else if (bs === "TH") add("ETH", 0.07, wi);
        else if (bs === "DH") { add("EVB", 0.035, wi); add("ETH", 0.02, wi); }
        else if (bs === "HH") add("h", 0.06, wi);
        else if (bs === "M" || bs === "N" || bs === "NG") add({ M: "m", N: "n", NG: "ng" }[bs], nxt && isDigitEnd(nxt) ? 0.065 : 0.08, wi);
        else if (bs === "L") add(nxt === null || !isDigitEnd(nxt) ? "ELD" : "EL", 0.06, wi);
        else if (bs === "R") add("ER", 0.05, wi);
        else if (bs === "W") add("EW", 0.05, wi);
        else if (bs === "Y") add("EY", 0.045, wi);
      });
      if (brk === ",") add("_", 0.16, wi); else if (fin && wi + 1 < words.length) add("_", 0.3, wi); });
    return { us: us, acc: acc };
  };
  K.prosodyEn = function (words, us, acc, ending) {
    var t = 0, start = us.map(function (u) { var s = t; t += u[1]; return s; }), total = t, keys = [], first = true;
    acc.forEach(function (a, j) { var ui = a[0], st = a[1], wi = a[2], mid = start[ui] + us[ui][1] / 2, dec = 1.04 - 0.12 * mid / total, brk = words[wi][2], m;
      if (st === 1) { m = first ? 1.16 : 1.1; first = false; } else if (st === 2) m = 1.04; else m = 0.95;
      var lastIn = (brk === "." || brk === "?" || brk === "!") && acc.slice(j + 1).every(function (b) { return b[2] !== wi || b[0] <= ui; });
      keys.push([mid, m * dec]);
      if (lastIn) { var tone = brk === "?" ? 1.3 : brk === "!" ? 0.86 : 0.8; if (ending === "soft" && brk !== "?") tone = 0.86; keys.push([start[ui] + us[ui][1] - 0.01, tone * dec]); first = true; } });
    if (keys.length) { keys.unshift([0, keys[0][1]]); keys.push([total, keys[keys.length - 1][1]]); } else keys = [[0, 1], [total, 1]];
    return { keys: keys, total: total };
  };
  /* 사전이 이미 있으면 바로, 없으면 Promise로 */
  K.speakEnSync = function (text, v, opt) { opt = opt || {}; if (typeof v === "string") v = (K.VOICES7 || K.VOICES6 || K.VOICES5)[v];
    var w = K.g2pEn(text), u = K.unitsEn(w), pr = K.prosodyEn(w, u.us, u.acc, v.ending), s = K.synthUnits(u.us, pr.keys, v, opt.sr || 16000, opt); s.words = w; s.units = u.us; return s; };
  K.speakEn = function (text, v, opt) { return K.loadEnDict().then(function () { return K.speakEnSync(text, v, opt); }); };
})(window);
