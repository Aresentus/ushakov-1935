"use strict";
siteHeader(); siteFooter();
(async () => {
  const spec = await loadSpec();
  const state = Store.load();
  const pr = Engine.predict(spec, state);
  const assessment = state.essay?.assessment;
  const essayInfo = $("#essay-progress");
  essayInfo.textContent = assessment && Number.isInteger(assessment.score)
    ? "Последняя сохранённая самопроверка № 27: " + assessment.score + " из 22 · " +
      assessment.title + " · " + new Date(assessment.ts).toLocaleDateString("ru-RU") + ". "
    : "Сочинение № 27 пока не оценено. ";
  const essayLink = el("a", null, "Открыть сочинение");
  essayLink.href = "essay.html"; essayInfo.appendChild(essayLink);
  const hasAttempts = Object.values(state.numbers).some(n => n.solved > 0);
  $("#scorebox").innerHTML = '<div class="big-n">' + pr.expectedTest + '</div>' +
    '<div class="meta">диапазон <b>' + pr.lo + '–' + pr.hi + '</b><br>' +
    'первичных <b>' + pr.expected.toFixed(1) + '</b> из ' + spec.testMax + '<br>' +
    'самый вероятный: <b>' + pr.mode + '</b></div>';
  if (!hasAttempts) $("#scorebox").innerHTML = '<div class="note">Прогноз появится после первых ответов. Начните с <a href="trainers.html">тренажёра</a>.</div>';

  // график ошибок по номерам
  const stat = {};
  state.history.forEach(x => {
    const s = stat[x.n] || (stat[x.n] = { n: x.n, total: 0, wrong: 0 });
    s.total++; if (!x.ok) s.wrong++;
  });
  const bad = Object.values(stat).filter(s => s.wrong)
    .sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total);
  const chart = $("#error-chart");
  if (!bad.length) chart.appendChild(el("div", "note", state.history.length ? "Ошибок пока нет." : "График появится после первых ответов."));
  bad.forEach(s => {
    const num = spec.numbers.find(x => x.n === s.n);
    const row = el("div", "err-row");
    row.innerHTML = '<div class="err-name">№ ' + s.n + ' · ' + num.name + '</div>' +
      '<div class="err-bar"><i style="width:' + (s.wrong / bad[0].wrong * 100) + '%"></i></div>' +
      '<div class="err-num">ошибок: <b>' + s.wrong + '</b> из ' + s.total + ' (' + pct(s.wrong / s.total) + ')</div>' +
      '<div class="err-links"><a class="btn acc sm" href="topics.html#n' + s.n + '">Теория</a> <a class="btn sm" href="trainer.html?n=' + s.n + '">Тренировать</a></div>';
    chart.appendChild(row);
  });

  // Older saves may contain answers but no daily snapshots.
  const days = Object.assign({}, state.days || {});
  const legacy = {};
  state.history.forEach(x => {
    if (!Number.isFinite(x.ts)) return;
    const key = Store.dayKey(x.ts);
    if (days[key]) return;
    const day = legacy[key] || (legacy[key] = { solved: 0, correct: 0 });
    day.solved++; if (x.ok) day.correct++;
  });
  Object.assign(days, legacy);
  function renderPeriod() {
    const period = $("#period").value;
    const start = new Date(); start.setHours(0, 0, 0, 0);
    if (period !== "all") start.setDate(start.getDate() - Number(period) + 1);
    const first = Store.dayKey(start.getTime());
    const entries = Object.entries(days).filter(([key]) => period === "all" || key >= first)
      .sort(([a], [b]) => b.localeCompare(a));
    const solved = entries.reduce((sum, [, d]) => sum + (d.solved || 0), 0);
    const correct = entries.reduce((sum, [, d]) => sum + (d.correct || 0), 0);
    const forecasts = entries.filter(([, d]) => Number.isFinite(d.forecast));
    let change = "";
    if (forecasts.length > 1) {
      const delta = forecasts[0][1].forecast - forecasts[forecasts.length - 1][1].forecast;
      change = " · Изменение прогноза " + (delta >= 0 ? "+" : "") + delta;
    }
    $("#period-summary").textContent = entries.length
      ? "Активных дней: " + entries.length + " · Ответов: " + solved + " · Точность: " + (solved ? pct(correct / solved) : "—") + change
      : "За этот период ответов пока нет.";
    const table = $("#daily-stats");
    table.innerHTML = "<tr><th>Дата</th><th>Ответы</th><th>Точность</th><th>Прогноз</th></tr>";
    entries.forEach(([key, day]) => {
      const date = key.split("-").reverse().join(".");
      const row = table.insertRow();
      [date, day.solved || 0, day.solved ? pct(day.correct / day.solved) : "—",
        Number.isFinite(day.forecast) ? day.forecast + " (" + day.lo + "–" + day.hi + ")" : "—"]
        .forEach(value => { row.insertCell().textContent = value; });
    });
  }
  $("#period").onchange = renderPeriod;
  renderPeriod();

  const gains = spec.numbers.filter(n => n.skills)
    .map(num => ({ num, g: Engine.gain(spec, state, num.skills) }))
    .sort((a, b) => b.g - a.g);
  const g = $("#gains");
  g.innerHTML = "<tr><th>№</th><th>Номер</th><th>+ первичных</th></tr>";
  gains.slice(0, 5).forEach(x => {
    g.innerHTML += "<tr><td class='n'>" + x.num.n + "</td><td><a href='trainer.html?n=" + x.num.n + "'>" + x.num.name + "</a></td><td>+" + x.g.toFixed(1) + "</td></tr>";
  });

  const p = $("#probs");
  p.innerHTML = "<tr><th>№</th><th>Шанс</th><th></th></tr>";
  pr.probs.forEach(x => {
    const num = spec.numbers.find(n => n.n === x.n);
    const measured = num && num.skills && num.skills.some(id => state.skills[id] && state.skills[id].attempts > 0);
    p.innerHTML += "<tr><td class='n'><a href='trainer.html?n=" + x.n + "'>" + x.n + "</a></td><td>" + (measured ? pct(x.p) : "Нет данных") + "</td><td style='width:50%'><div class='bar'><i style='width:" + pct(x.p) + "'></i></div></td></tr>";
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
    if (confirm("Сбросить прогресс и историю пробников? Черновики сочинений останутся. Отменить действие нельзя.")) { Store.reset(); location.reload(); }
  };
})();
