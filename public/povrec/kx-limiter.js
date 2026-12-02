/* Limiteur audio des POV (gain + plafond en dB), partagé par l'enregistreur de l'application (rec.js) et les tests.
   Limiteur « brickwall » à anticipation : le son est retardé de quelques millisecondes, ce qui laisse le temps de baisser
   le gain AVANT qu'un pic n'arrive (pas de distorsion audible). Un écrêtage final garantit mathématiquement
   qu'aucun échantillon ne dépasse le plafond, même pendant un changement de réglage.

   Garantie : pour l'échantillon m, le gain appliqué est la moyenne de L valeurs « maintenues » qui contiennent toutes
   le gain requis pour m (maintien du minimum sur L échantillons, puis moyenne glissante sur L échantillons, son retardé
   de L - 1 échantillons). La moyenne est donc toujours inférieure ou égale au gain requis : |sortie| <= plafond. */
(function (root) {
  const dbToLin = db => Math.pow(10, db / 20);
  const linToDb = x => (x > 1e-9 ? 20 * Math.log10(x) : -180);
  // Marge sous le plafond affiché : absorbe les petits dépassements que l'encodage du son (Opus) peut créer entre deux échantillons
  const MARGIN_DB = 0.5;
  const GAIN = { min: -30, max: 12 }, CEIL = { min: -60, max: 0 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, Number.isFinite(+v) ? +v : 0));

  function create(o = {}) {
    const sr = o.sampleRate || 48000;
    const L = Math.max(2, Math.round(((o.lookaheadMs ?? 5) / 1000) * sr)); // fenêtre de maintien et de moyenne
    const D = L - 1;                                                       // retard du son (échantillons)
    const relCoef = Math.exp(-1 / (((o.releaseMs ?? 150) / 1000) * sr));  // remontée du gain après un pic
    const glide = 1 - Math.exp(-1 / (0.03 * sr));                          // changement de gain lissé (~30 ms)
    const cap = L + 1;
    const dqV = new Float64Array(cap), dqI = new Float64Array(cap);        // minimum glissant (file monotone)
    const avg = new Float64Array(L).fill(1);                               // moyenne glissante
    const tmp = new Float64Array(8);
    let head = 0, size = 0, avgSum = L, avgPos = 0, env = 1, n = 0;
    let chans = 0, delay = [], pos = 0;
    let g = dbToLin(clamp(o.gainDb ?? 0, GAIN.min, GAIN.max)), gT = g;
    let ceilDb = clamp(o.ceilDb ?? -12, CEIL.min, CEIL.max), ceil = dbToLin(ceilDb - MARGIN_DB);
    let mIn = 0, mOut = 0, mMin = 1, mSum = 0, mN = 0;

    function set(p = {}) {
      if (p.gainDb !== undefined) gT = dbToLin(clamp(p.gainDb, GAIN.min, GAIN.max));
      if (p.ceilDb !== undefined) { ceilDb = clamp(p.ceilDb, CEIL.min, CEIL.max); ceil = dbToLin(ceilDb - MARGIN_DB); }
    }
    function channels(c) {
      if (c === chans) return;
      chans = c; pos = 0;
      delay = Array.from({ length: c }, () => new Float32Array(D));
    }
    // inp, out : tableaux de Float32Array (un par canal, 8 au plus) ; frames : nombre d'échantillons par canal
    function process(inp, out, frames) {
      const c = Math.min(inp.length, out.length, 8);
      channels(c);
      for (let k = 0; k < frames; k++) {
        g += (gT - g) * glide;
        let pk = 0;
        for (let ch = 0; ch < c; ch++) { const x = inp[ch][k] * g; tmp[ch] = x; const a = x < 0 ? -x : x; if (a > pk) pk = a; }
        if (pk > mIn) mIn = pk;
        const r = pk > ceil ? ceil / pk : 1;           // gain requis pour cet échantillon
        const rel = 1 - (1 - env) * relCoef;
        env = r < rel ? r : rel;                       // descente immédiate, remontée progressive
        while (size && dqV[(head + size - 1) % cap] >= env) size--;
        const t = (head + size) % cap; dqV[t] = env; dqI[t] = n; size++;
        while (dqI[head] <= n - L) { head = (head + 1) % cap; size--; }
        const h = dqV[head];
        avgSum += h - avg[avgPos]; avg[avgPos] = h; avgPos = avgPos + 1 === L ? 0 : avgPos + 1;
        let a = avgSum / L; if (a > 1) a = 1;
        if (a < mMin) mMin = a;
        for (let ch = 0; ch < c; ch++) {
          const d = delay[ch];
          let y = d[pos] * a; d[pos] = tmp[ch];
          if (y > ceil) y = ceil; else if (y < -ceil) y = -ceil; // sécurité : jamais au-dessus du plafond
          out[ch][k] = y;
          const ay = y < 0 ? -y : y; if (ay > mOut) mOut = ay; mSum += y * y;
        }
        mN += c;
        pos = pos + 1 === D ? 0 : pos + 1;
        n++;
      }
      // Recalcul exact de la somme de temps en temps (pas de dérive après des heures de direct)
      if (n % 262144 < frames) { let s = 0; for (let i = 0; i < L; i++) s += avg[i]; avgSum = s; }
    }
    // Niveaux depuis le dernier appel (dBFS) : crête avant limiteur, crête et RMS en sortie, réduction de gain
    function meter() {
      const m = { in: linToDb(mIn), out: linToDb(mOut), rms: linToDb(mN ? Math.sqrt(mSum / mN) : 0), gr: linToDb(mMin) };
      mIn = 0; mOut = 0; mMin = 1; mSum = 0; mN = 0;
      return m;
    }
    return { process, set, meter, latency: D, sampleRate: sr, get ceilDb() { return ceilDb; }, get ceilLin() { return ceil; } };
  }

  const api = { create, dbToLin, linToDb, MARGIN_DB, GAIN, CEIL };
  root.KXLimiter = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : this);
