"use strict";
const Store = {
  KEY: "ushakov1935.v1",
  data: null,
  fresh() { return { skills: {}, numbers: {}, topics: {}, history: [], flags: [], days: {} }; },
  load() {
    if (this.data) return this.data;
    try { this.data = JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { this.data = null; }
    if (!this.data || typeof this.data !== "object") this.data = this.fresh();
    for (const k of ["skills", "numbers", "topics", "history", "flags", "days"])
      if (!this.data[k]) this.data[k] = k === "history" || k === "flags" ? [] : {};
    return this.data;
  },
  save() { localStorage.setItem(this.KEY, JSON.stringify(this.data)); },
  skill(id) {
    const d = this.load();
    if (!d.skills[id]) d.skills[id] = { p: 0, attempts: 0, correct: 0 };
    return d.skills[id];
  },
  num(n) {
    const d = this.load();
    if (!d.numbers[n]) d.numbers[n] = { solved: 0, correct: 0 };
    return d.numbers[n];
  },
  topic(id) {
    const d = this.load();
    if (!d.topics[id]) d.topics[id] = { solved: 0, correct: 0 };
    return d.topics[id];
  },
  record(task, ok, mode) {
    const d = this.load();
    task.skills.forEach(id => this.skill(id));
    Engine.update(d, task, ok);
    const ns = this.num(task.number); ns.solved++; if (ok) ns.correct++;
    if (task.topic) { const t = this.topic(task.topic); t.solved++; if (ok) t.correct++; }
    d.history.unshift({ ts: Date.now(), n: task.number, id: task.id, h: taskHash(task), ok, mode });
    if (d.history.length > 500) d.history.length = 500;
    this.save();
  },
  // дата по местному времени: ГГГГ-ММ-ДД
  dayKey(ts) {
    const d = new Date(ts), two = x => String(x).padStart(2, "0");
    return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  },
  // снимок дня для будущей статистики; вызывать после record
  snapshot(spec, ok) {
    const d = this.load(), key = this.dayKey(Date.now());
    const day = d.days[key] || (d.days[key] = { solved: 0, correct: 0 });
    day.solved++; if (ok) day.correct++;
    const p = Engine.predict(spec, d);
    day.forecast = p.expectedTest; day.lo = p.lo; day.hi = p.hi;
    day.primary = Math.round(p.expected * 100) / 100;
    day.mastery = {};
    spec.numbers.forEach(x => { if (x.skills) day.mastery[x.n] = Math.round(Engine.prob(spec, d, x.n) * 100) / 100; });
    this.save();
  },
  toggleFlag(id, h) {
    const d = this.load();
    if (h) (d.flagHash || (d.flagHash = {}))[id] = h;
    const i = d.flags.indexOf(id);
    if (i >= 0) d.flags.splice(i, 1); else d.flags.push(id);
    this.save();
    return i < 0;
  },
  exportJSON() { return JSON.stringify(this.load(), null, 1); },
  importJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== "object" || !obj.skills) throw new Error("Неверный формат");
    this.data = obj; this.load(); this.save();
  },
  reset() {
    const essay = this.load().essay;
    this.data = this.fresh();
    if (essay) this.data.essay = { selected: essay.selected, drafts: essay.drafts };
    this.save();
  }
};
