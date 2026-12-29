"use strict";
siteHeader(); siteFooter();
(async () => {
  const spec = await loadSpec();
  const state = Store.load();
  const pr = Engine.predict(spec, state);
  $("#scorebox").innerHTML = '<div class="big-n">' + pr.expectedTest + '</div>' +
    '<div class="meta">диапазон <b>' + pr.lo + '–' + pr.hi + '</b><br>' +
    'первичных <b>' + pr.expected.toFixed(1) + '</b> из ' + spec.testMax + '<br>' +
    'самый вероятный: <b>' + pr.mode + '</b></div>';

  const gains = spec.numbers.filter(n => n.skills)
    .map(num => ({ num, g: Engine.gain(spec, state, num.skills) }))
    .sort((a, b) => b.g - a.g);
  const g = $("#gains");
  g.innerHTML = "<tr><th>№</th><th>Номер</th><th>+ первичных</th></tr>";
  gains.slice(0, 5).forEach(x => {
    g.innerHTML += "<tr><td class='n'>" + x.num.n + "</td><td>" + x.num.name + "</td><td>+" + x.g.toFixed(1) + "</td></tr>";
  });

  const p = $("#probs");
  p.innerHTML = "<tr><th>№</th><th>Шанс</th><th></th></tr>";
  pr.probs.forEach(x => {
    p.innerHTML += "<tr><td class='n'>" + x.n + "</td><td>" + pct(x.p) + "</td><td style='width:50%'><div class='bar'><i style='width:" + pct(x.p) + "'></i></div></td></tr>";
  });

  const s = $("#skills");
  s.innerHTML = "<tr><th>Навык</th><th>Освоение</th><th>Попыток</th></tr>";
  Object.keys(spec.skills).forEach(id => {
    const st = state.skills[id];
    s.innerHTML += "<tr><td>" + spec.skills[id] + "</td><td>" + pct(Engine.skillP(state, id)) + "</td><td>" + (st ? st.attempts : 0) + "</td></tr>";
  });

  const h = $("#hist");
  state.history.slice(0, 30).forEach(x => {
    const d = new Date(x.ts);
    h.appendChild(el("li", null, '<span class="' + (x.ok ? "ok" : "bad") + '">' + (x.ok ? "✓" : "✗") + '</span>' +
      '<span>№' + x.n + '</span><span>' + x.id + '</span>' +
      '<span>' + d.toLocaleDateString("ru-RU") + " " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) + '</span>'));
  });
  if (!state.history.length) h.appendChild(el("li", null, "Пока пусто — решите первое задание в тренажёре."));

  if (state.flags.length) $("#flags-box").innerHTML = '<div class="note">Помеченные задания: ' + state.flags.join(", ") + '</div>';

  $("#export").onclick = () => {
    const blob = new Blob([Store.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ushakov1935-progress.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  $("#import-btn").onclick = () => $("#import-file").click();
  $("#import-file").onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try { Store.importJSON(await f.text()); location.reload(); }
    catch (err) { alert("Не удалось импортировать: " + err.message); }
  };
  $("#reset").onclick = () => {
    if (confirm("Сбросить весь прогресс? Это действие нельзя отменить.")) { Store.reset(); location.reload(); }
  };
})();
