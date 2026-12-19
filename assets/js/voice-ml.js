/* voice-ml.js — 3회차부터 쓰는 작은 학습 도구 (외부 라이브러리 없음). voice-kit.js 다음에 불러옵니다.
   작은 신경망(MLP)·Adam·CTC·편집 거리. 페이지 안에서 몇 초 만에 배울 수 있는 크기만 다룹니다. */
(function (W) {
  "use strict";
  var K = W.VK = W.VK || {};

  /* 앞뒤 c개 조각을 이어 붙여 한 줄로(문맥 쌓기) */
  K.stack = function (X, c) {
    var T = X.length, out = [];
    for (var t = 0; t < T; t++) { var row = []; for (var d = -c; d <= c; d++) { var r = X[Math.max(0, Math.min(T - 1, t + d))]; for (var j = 0; j < r.length; j++) row.push(r[j]); } out.push(Float64Array.from(row)); }
    return out;
  };
  K.logSoftmax = function (z) { var m = -Infinity, i, s = 0, out = new Float64Array(z.length); for (i = 0; i < z.length; i++) m = Math.max(m, z[i]); for (i = 0; i < z.length; i++) s += Math.exp(z[i] - m); var l = m + Math.log(s); for (i = 0; i < z.length; i++) out[i] = z[i] - l; return out; };
  function lae(a, b) { if (a === -Infinity) return b; if (b === -Infinity) return a; var m = Math.max(a, b); return m + Math.log(Math.exp(a - m) + Math.exp(b - m)); }
  K.logAddExp = lae;

  /* 은닉층 하나짜리 신경망: 입력 d → tanh h개 → 출력 k개 */
  K.MLP = function (d, h, k, seed) {
    var rnd = K.mulberry(seed || 1), g = function () { return K.gauss(rnd); }, i;
    var P = { W1: new Float64Array(d * h), b1: new Float64Array(h), W2: new Float64Array(h * k), b2: new Float64Array(k) };
    for (i = 0; i < d * h; i++) P.W1[i] = g() / Math.sqrt(d);
    for (i = 0; i < h * k; i++) P.W2[i] = g() / Math.sqrt(h);
    var M = {}, V = {}, step = 0;
    Object.keys(P).forEach(function (n) { M[n] = new Float64Array(P[n].length); V[n] = new Float64Array(P[n].length); });
    var net = { d: d, h: h, k: k, P: P };
    net.forward = function (X) {
      var H = [], Z = [];
      for (var t = 0; t < X.length; t++) { var x = X[t], hh = new Float64Array(h), z = new Float64Array(k), a, b;
        for (b = 0; b < h; b++) { var s = P.b1[b]; for (a = 0; a < d; a++) s += x[a] * P.W1[a * h + b]; hh[b] = Math.tanh(s); }
        for (b = 0; b < k; b++) { var s2 = P.b2[b]; for (a = 0; a < h; a++) s2 += hh[a] * P.W2[a * k + b]; z[b] = s2; }
        H.push(hh); Z.push(z); }
      return { H: H, Z: Z, LP: Z.map(K.logSoftmax) };
    };
    /* gz: 출력(로짓)에 대한 기울기. Adam으로 한 걸음 */
    net.backward = function (X, fw, gz, lr) {
      var G = { W1: new Float64Array(d * h), b1: new Float64Array(h), W2: new Float64Array(h * k), b2: new Float64Array(k) }, t, a, b;
      for (t = 0; t < X.length; t++) { var hh = fw.H[t], gzt = gz[t], gh = new Float64Array(h);
        for (a = 0; a < h; a++) { var s = 0; for (b = 0; b < k; b++) { G.W2[a * k + b] += hh[a] * gzt[b]; s += gzt[b] * P.W2[a * k + b]; } gh[a] = s * (1 - hh[a] * hh[a]); }
        for (b = 0; b < k; b++) G.b2[b] += gzt[b];
        var x = X[t]; for (a = 0; a < d; a++) { var xa = x[a]; if (xa === 0) continue; for (b = 0; b < h; b++) G.W1[a * h + b] += xa * gh[b]; }
        for (b = 0; b < h; b++) G.b1[b] += gh[b]; }
      step++; var c1 = 1 - Math.pow(0.9, step), c2 = 1 - Math.pow(0.999, step);
      Object.keys(P).forEach(function (n) { var p = P[n], gg = G[n], m = M[n], v = V[n];
        for (var i = 0; i < p.length; i++) { m[i] = 0.9 * m[i] + 0.1 * gg[i]; v[i] = 0.999 * v[i] + 0.001 * gg[i] * gg[i]; p[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); } });
    };
    return net;
  };

  /* CTC: 로그 확률 표 LP[t][k](k=0 은 빈칸)와 정답 lab(1부터) → 손실과 로짓 기울기 */
  K.ctc = function (LP, lab) {
    var T = LP.length, L = [0], t, s; lab.forEach(function (l) { L.push(l, 0); });
    var S = L.length, NEG = -Infinity, A = [], B = [];
    for (t = 0; t < T; t++) { A.push(new Float64Array(S).fill(NEG)); B.push(new Float64Array(S).fill(NEG)); }
    A[0][0] = LP[0][0]; if (S > 1) A[0][1] = LP[0][L[1]];
    for (t = 1; t < T; t++) for (s = 0; s < S; s++) { var a = A[t - 1][s]; if (s > 0) a = lae(a, A[t - 1][s - 1]); if (s > 1 && L[s] !== 0 && L[s] !== L[s - 2]) a = lae(a, A[t - 1][s - 2]); A[t][s] = a + LP[t][L[s]]; }
    B[T - 1][S - 1] = LP[T - 1][0]; if (S > 1) B[T - 1][S - 2] = LP[T - 1][L[S - 2]];
    for (t = T - 2; t >= 0; t--) for (s = 0; s < S; s++) { var b = B[t + 1][s]; if (s < S - 1) b = lae(b, B[t + 1][s + 1]); if (s < S - 2 && L[s] !== 0 && L[s] !== L[s + 2]) b = lae(b, B[t + 1][s + 2]); B[t][s] = b + LP[t][L[s]]; }
    var ll = S > 1 ? lae(A[T - 1][S - 1], A[T - 1][S - 2]) : A[T - 1][0], K_ = LP[0].length, grad = [];
    for (t = 0; t < T; t++) { var gr = new Float64Array(K_); for (var k = 0; k < K_; k++) gr[k] = Math.exp(LP[t][k]);
      for (s = 0; s < S; s++) { var v = A[t][s] + B[t][s] - LP[t][L[s]] - ll; if (v > -50) gr[L[s]] -= Math.exp(v); } grad.push(gr); }
    return { loss: -ll, grad: grad, alpha: A, ext: L };
  };
  /* 강제 정렬: 정답 줄이 정해져 있을 때 가장 그럴듯한 한 길(Viterbi). 조각마다 글자 번호(0 = 빈칸) */
  K.ctcAlign = function (LP, lab) {
    var T = LP.length, L = [0], t, s; lab.forEach(function (l) { L.push(l, 0); });
    var S = L.length, D = [], P = [];
    for (t = 0; t < T; t++) { D.push(new Float64Array(S).fill(-Infinity)); P.push(new Int16Array(S)); }
    D[0][0] = LP[0][0]; D[0][1] = LP[0][L[1]];
    for (t = 1; t < T; t++) for (s = 0; s < S; s++) { var best = D[t - 1][s], from = s;
      if (s > 0 && D[t - 1][s - 1] > best) { best = D[t - 1][s - 1]; from = s - 1; }
      if (s > 1 && L[s] !== 0 && L[s] !== L[s - 2] && D[t - 1][s - 2] > best) { best = D[t - 1][s - 2]; from = s - 2; }
      D[t][s] = best + LP[t][L[s]]; P[t][s] = from; }
    s = D[T - 1][S - 1] > D[T - 1][S - 2] ? S - 1 : S - 2; var out = new Array(T);
    for (t = T - 1; t >= 0; t--) { out[t] = L[s]; s = P[t][s]; }
    return out;
  };
  /* 가장 높은 칸만 골라(탐욕) 이어 붙인 뒤, 같은 글자 겹침과 빈칸을 지우기 */
  K.ctcGreedy = function (LP) { var out = [], prev = -1; LP.forEach(function (r) { var b = 0; for (var k = 1; k < r.length; k++) if (r[k] > r[b]) b = k; if (b !== prev && b !== 0) out.push(b); prev = b; }); return out; };
  K.ctcCollapse = function (s, blank) { blank = blank == null ? "_" : blank; var out = "", prev = null; for (var i = 0; i < s.length; i++) { var c = s[i]; if (c !== prev && c !== blank) out += c; prev = c; } return out; };

  /* 편집 거리(바꾸기·지우기·넣기 횟수)와 그 과정 */
  K.editOps = function (a, b) {
    var I = a.length, J = b.length, D = [], i, j;
    for (i = 0; i <= I; i++) { D.push(new Array(J + 1).fill(0)); D[i][0] = i; } for (j = 0; j <= J; j++) D[0][j] = j;
    for (i = 1; i <= I; i++) for (j = 1; j <= J; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    var ops = []; i = I; j = J;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { ops.push([a[i - 1] === b[j - 1] ? "=" : "S", a[i - 1], b[j - 1]]); i--; j--; }
      else if (i > 0 && D[i][j] === D[i - 1][j] + 1) { ops.push(["D", a[i - 1], null]); i--; }
      else { ops.push(["I", null, b[j - 1]]); j--; }
    }
    return { dist: D[I][J], ops: ops.reverse() };
  };
})(window);
