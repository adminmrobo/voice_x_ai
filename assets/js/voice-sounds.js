/* voice-sounds.js — 3회차부터 쓰는 코드 생성 효과음(박수·휘파람·빗소리·종). 녹음 없이 수식으로만 만듭니다(CC0).
   tools/sfx.py 와 같은 방법입니다. */
(function (W) {
  "use strict";
  var K = W.VK = W.VK || {}, TAU = Math.PI * 2;
  function bp(x, f, bw, sr) { var r = Math.exp(-Math.PI * bw / sr), c1 = 2 * r * Math.cos(TAU * f / sr), y1 = 0, y2 = 0, out = new Float32Array(x.length);
    for (var i = 0; i < x.length; i++) { var v = (1 - r) * x[i] + c1 * y1 - r * r * y2; out[i] = v; y2 = y1; y1 = v; } return out; }
  function peak(x) { var m = 1e-9; for (var i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return m; }
  function norm(x, a) { var m = peak(x); for (var i = 0; i < x.length; i++) x[i] *= a / m; return x; }
  K.sfx = {
    names: ["clap", "whistle", "rain", "bell", "speech"],
    ko: { clap: "박수", whistle: "휘파람", rain: "빗소리", bell: "종", speech: "말소리" },
    col: { clap: "#e8590c", whistle: "#1971c2", rain: "#5c6b7a", bell: "#2f9e44", speech: "#d6336c" },
    /* 박수: 짧은 잡음 터짐 3~5번 */
    clap: function (sr, dur, rnd) { var n = Math.floor(sr * dur), y = new Float32Array(n), k = 3 + Math.floor(rnd() * 3), gap = 0.09 + rnd() * 0.08, t0 = 0.02;
      for (var c = 0; c < k; c++) { var s = Math.floor(sr * (t0 + c * gap * (0.85 + rnd() * 0.3))); for (var i = 0; i < sr * 0.06 && s + i < n; i++) y[s + i] += K.gauss(rnd) * Math.exp(-i / (sr * 0.012)); }
      return norm(bp(y, 1300 + rnd() * 600, 1500, sr), 0.9); },
    /* 휘파람: 높이가 미끄러지는 사인파와 떨림 */
    whistle: function (sr, dur, rnd) { var n = Math.floor(sr * dur), y = new Float32Array(n), f1 = 1300 + rnd() * 800, f2 = f1 * (0.75 + rnd() * 0.6), ph = 0, vib = 5 + rnd() * 2;
      for (var i = 0; i < n; i++) { var t = i / n, f = f1 + (f2 - f1) * t + 25 * Math.sin(TAU * vib * i / sr); ph += TAU * f / sr; y[i] = Math.sin(ph) * Math.min(1, i / (sr * 0.03), (n - i) / (sr * 0.05)) + 0.02 * K.gauss(rnd); }
      return norm(y, 0.8); },
    /* 빗소리: 작은 톡톡 소리 수백 개 + 낮은 쏴아 */
    rain: function (sr, dur, rnd) { var n = Math.floor(sr * dur), y = new Float32Array(n), drops = Math.floor(dur * (250 + rnd() * 200)), i;
      for (var d = 0; d < drops; d++) { var s = Math.floor(rnd() * n), f = 2000 + rnd() * 4000, a = 0.2 + rnd() * 0.8; for (i = 0; i < sr * 0.004 && s + i < n; i++) y[s + i] += a * Math.sin(TAU * f * i / sr) * Math.exp(-i / (sr * 0.0012)); }
      var nz = new Float32Array(n), b = 0; for (i = 0; i < n; i++) { b = 0.97 * b + K.gauss(rnd) * 0.05; nz[i] = b; }
      for (i = 0; i < n; i++) y[i] = y[i] * 0.5 + nz[i] * 0.6; return norm(y, 0.7); },
    /* 종: 배음이 정수배가 아닌 사인파 묶음이 천천히 사라짐 */
    bell: function (sr, dur, rnd) { var n = Math.floor(sr * dur), y = new Float32Array(n), f = 450 + rnd() * 500, P = [1, 2.76, 5.40, 8.93], A = [1, 0.6, 0.35, 0.2];
      for (var i = 0; i < n; i++) { var s = 0; for (var p = 0; p < 4; p++) s += A[p] * Math.sin(TAU * f * P[p] * i / sr) * Math.exp(-i / (sr * (0.5 / (p + 1)))); y[i] = s * Math.min(1, i / (sr * 0.002)); }
      return norm(y, 0.8); }
  };
  /* 여러 소리를 한 클립(길이 dur초)에 섞기. parts: [{name, start, len}] → {data, frames:[클래스별 켜진 구간]} */
  K.sfxMix = function (parts, sr, dur, rnd, who) {
    var n = Math.floor(sr * dur), y = new Float32Array(n), i;
    parts.forEach(function (p) { var x;
      if (p.name === "speech") { var CON = ["h", "s", "m", "r"], VOW = ["a", "i", "u", "o"], seq = [];
        for (var q = 0; q < 2; q++) { seq.push([CON[Math.floor(rnd() * 4)], 0.08]); seq.push([VOW[Math.floor(rnd() * 4)], 0.16]); }
        if (seq[0][0] === "r") seq[0][0] = "m";
        x = K.say(seq, sr, who || ["haru", "sia", "moa"][Math.floor(rnd() * 3)], 1, 1 + Math.floor(rnd() * 1e6)); x = x.subarray(Math.floor(sr * 0.15), x.length - Math.floor(sr * 0.15)); norm(x, 0.8); }
      else x = K.sfx[p.name](sr, p.len, rnd);
      var s = Math.floor(sr * p.start), g = p.gain == null ? 1 : p.gain; for (i = 0; i < x.length && s + i < n; i++) y[s + i] += x[i] * g;
      p.end = Math.min(dur, p.start + x.length / sr); });
    for (i = 0; i < n; i++) y[i] += 0.003 * K.gauss(rnd);
    return y;
  };
  /* 로그 멜 조각(25ms 창·10ms 이동, 멜 n칸) — 값은 대략 0~1 로 맞춤 */
  K.logMelSeq = function (x, sr, nMel) {
    var n = Math.round(sr * 0.025), hop = Math.round(sr * 0.01), nfft = K.pow2(n), bank = K.melBank(nMel || 40, nfft, sr), win = K.window("hann", n), rows = [];
    for (var s = 0; s + n <= x.length; s += hop) rows.push(Float64Array.from(K.applyMel(K.magSpec(x, s, n, win, nfft), bank).map(function (p) { return (10 * Math.log10(p + 1e-10) + 80) / 80; })));
    return rows;
  };
})(window);
