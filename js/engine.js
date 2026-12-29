"use strict";
const Engine = {
  clamp(p) { return Math.min(0.97, Math.max(0.03, p)); },
  update(state, task, ok) {
    const ids = task.skills;
    let weakest = ids[0];
    ids.forEach(id => { if (state.skills[id].p < state.skills[weakest].p) weakest = id; });
    ids.forEach(id => {
      const s = state.skills[id];
      s.attempts++;
      if (ok) { s.correct++; s.p = this.clamp(s.p + 0.15 * (1 - s.p)); }
      else s.p = this.clamp(s.p * (id === weakest ? 0.6 : 0.85));
    });
  },
  skillP(state, id) { return (state.skills[id] || { p: 0.25 }).p; },
  prob(spec, state, n) {
    const num = spec.numbers.find(x => x.n === n);
    if (!num || !num.skills) return 0.05;
    const ps = num.skills.map(id => this.skillP(state, id));
    return Math.pow(ps.reduce((a, b) => a * b, 1), 1 / ps.length);
  },
  expectedWith(spec, skills) {
    let e = 0;
    for (const num of spec.numbers) {
      if (!num.skills) { e += num.weight * 0.05; continue; }
      const ps = num.skills.map(id => (skills[id] || { p: 0.25 }).p);
      e += num.weight * Math.pow(ps.reduce((a, b) => a * b, 1), 1 / ps.length);
    }
    return e;
  },
  toTest(spec, primary) {
    const i = Math.max(0, Math.min(spec.maxPrimary, Math.round(primary)));
    return spec.scale[i] || 0;
  },
  predict(spec, state) {
    const probs = spec.numbers.map(num => ({ n: num.n, w: num.weight, p: this.prob(spec, state, num.n) }));
    const expected = probs.reduce((a, x) => a + x.w * x.p, 0);
    const trials = 4000, sums = new Array(spec.testMax + 1).fill(0);
    for (let t = 0; t < trials; t++) {
      let s = 0;
      for (const x of probs) if (Math.random() < x.p) s += x.w;
      sums[s]++;
    }
    const pct = q => {
      let acc = 0;
      for (let i = 0; i < sums.length; i++) { acc += sums[i]; if (acc >= trials * q) return i; }
      return spec.testMax;
    };
    let mode = 0;
    sums.forEach((c, i) => { if (c > sums[mode]) mode = i; });
    return {
      expected, expectedTest: this.toTest(spec, expected),
      lo: this.toTest(spec, pct(0.1)), hi: this.toTest(spec, pct(0.9)),
      mode: this.toTest(spec, mode), probs, sums
    };
  },
  gain(spec, state, ids) {
    const before = this.expectedWith(spec, state.skills);
    const clone = JSON.parse(JSON.stringify(state.skills));
    ids.forEach(id => { clone[id] = Object.assign({}, clone[id], { p: 0.9 }); });
    return this.expectedWith(spec, clone) - before;
  }
};
