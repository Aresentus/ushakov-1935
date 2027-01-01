"use strict";
siteHeader(); siteFooter();
(async () => {
  const params = new URLSearchParams(location.search);
  const n = +params.get("n") || 4;
  const mode = params.get("mode") || "train";
  const topic = params.get("topic");
  const tier = params.get("tier");
  const modeName = { train: "Тренировка", time: "На время", blitz: "Блиц" }[mode] || "Тренировка";
  const spec = await loadSpec();
  const state = Store.load();
  const num = spec.numbers.find(x => x.n === n);
  let tasks = num && num.status === "ready" ? await loadTasks(n) : [];
  if (topic) tasks = tasks.filter(t => t.topic === topic);
  if (tier) tasks = tasks.filter(t => t.tier === tier);
  // тренировка одного навыка: берём варианты, где он есть, и где меньше всего других
  const focus = params.get("skill");
  if (focus) {
    tasks = tasks.filter(t => t.skills.includes(focus));
    const min = Math.min(...tasks.map(t => t.skills.length));
    const pure = tasks.filter(t => t.skills.length === min);
    if (pure.length >= 10) tasks = pure;
  }
  // mistakes=1 — только нерешённые ошибки; id — одно задание
  const one = params.get("id"), onlyWrong = params.get("mistakes");
  const wrongIds = new Set(mistakesFor(state, n, tasks).wrong.map(t => t.id));
  if (one) tasks = tasks.filter(t => t.id === one);
  else if (onlyWrong) tasks = shuffle(tasks.filter(t => wrongIds.has(t.id))).slice(0, 10);
  else {
    // обычная сессия: до половины — прошлые ошибки
    const wrong = shuffle(tasks.filter(t => wrongIds.has(t.id))).slice(0, 5);
    const rest = shuffle(tasks.filter(t => !wrong.includes(t))).slice(0, 10 - wrong.length);
    tasks = shuffle(wrong.concat(rest));
  }
  // на задания с текстом времени втрое больше
  const LIMIT = ({ time: 120, blitz: 30 }[mode] || 0) * ([1, 2, 3, 8, 22, 23, 24, 25, 26].includes(n) ? 3 : 1);
  const startPred = Engine.predict(spec, state);
  let idx = 0, okCount = 0, timerId = null, left = 0, answered = false;
  const label = $("#session-label");

  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  function tick() {
    const t = $("#timer");
    t.textContent = "⏱ " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
    t.classList.toggle("low", left <= 10);
  }
  function startTimer() {
    stopTimer();
    if (!LIMIT) { $("#timer").textContent = ""; return; }
    left = LIMIT; tick();
    timerId = setInterval(() => {
      left--; tick();
      if (left <= 0) { stopTimer(); if (!answered) submit(null, true); }
    }, 1000);
  }
  // панель справа: освоение номера и навыков; deltas — прирост после ответа
  function renderSkills(ids, deltas) {
    const panel = $("#skills-panel"), st = Store.load();
    const item = (name, p, d, href) => {
      const a = el(href ? "a" : "div", "skill-item");
      if (href) a.href = href;
      const change = d === undefined ? "" : '<span class="' + (d >= 0 ? "up" : "down") + '">' + (d >= 0 ? "+" : "") + (d * 100).toFixed(1) + '%</span>';
      a.innerHTML = '<span class="skill-name">' + name + '</span><div class="bar"><i style="width:' + (p * 100) + '%"></i></div>' +
        '<div class="skill-nums"><span>' + (p * 100).toFixed(1) + '%</span>' + change + '</div>';
      return a;
    };
    panel.innerHTML = "<h2>Навыки задания</h2>";
    panel.appendChild(item("Освоение номера " + n, Engine.prob(spec, st, n)));
    ids.forEach((id, i) => panel.appendChild(item(spec.skills[id], Engine.skillP(st, id), deltas && deltas[i],
      "trainer.html?n=" + n + "&skill=" + id)));
    panel.appendChild(el("p", "mono", "Нажмите на навык, чтобы тренировать его."));
  }
  function renderTask() {
    answered = false;
    const t = tasks[idx];
    label.textContent = "№" + n + " · " + modeName + " · задание " + (idx + 1) + " из " + tasks.length + (wrongIds.has(t.id) ? " · повтор ошибки" : "");
    const area = $("#task-area"); area.innerHTML = "";
    const box = el("div", "task");
    box.appendChild(el("p", "prompt", t.prompt));
    if (!isTextTask(n)) {
      const ol = el("ol", "words");
      t.items.forEach((it, i) => ol.appendChild(el("li", null, '<span class="idx">' + (i + 1) + '</span>' + (it.word || it.text))));
      box.appendChild(ol);
    } else {
      const ol = el("ol", "sent");
      t.items.forEach(it => ol.appendChild(el("li", null, it.text)));
      box.appendChild(ol);
    }
    const row = el("div", "answer-row");
    const input = el("input");
    input.placeholder = !isTextTask(n) ? "Только цифры, например 24" : "Верное слово";
    input.autocomplete = "off";
    if (!isTextTask(n)) {
      input.inputMode = "numeric";
      input.maxLength = 9;
      input.addEventListener("input", () => {
        input.value = input.value.replace(/\D/g, "").slice(0, 9);
      });
    } else {
      input.addEventListener("input", () => {
        input.value = input.value.replace(/[^а-яёА-ЯЁ\- ]/g, "");
      });
    }
    const btn = el("button", "btn acc", "Проверить");
    const skip = el("button", "btn ghost", "Не знаю");
    row.append(input, btn, skip);
    box.appendChild(row);
    const v = el("div"); v.id = "verdict"; box.appendChild(v);
    const meta = el("div", "skill-delta");
    meta.innerHTML = '<a href="' + t.source.url + '" target="_blank" rel="noopener">Источник: ' + t.source.label + '</a> · <a href="https://ege.fipi.ru/bank/" target="_blank" rel="noopener">Открытый банк ФИПИ</a> · <a href="topics.html#n' + n + '" target="_blank">Теория</a> · <a href="#" id="flag">⚑ ответ кажется неверным</a>';
    box.appendChild(meta);
    area.appendChild(box);
    input.focus();
    renderSkills(t.skills);
    btn.onclick = () => submit(input.value, false);
    skip.onclick = () => submit(null, false);
    input.addEventListener("keydown", e => { if (e.key === "Enter") submit(input.value, false); });
    $("#flag").onclick = e => {
      e.preventDefault();
      const on = Store.toggleFlag(t.id, taskHash(t));
      $("#flag").textContent = on ? "⚑ помечено" : "⚑ ответ кажется неверным";
    };
    startTimer();
  }
  function submit(raw, timeout) {
    if (answered) return;
    // пустой ввод не считаем ответом
    if (!timeout && raw !== null && !String(raw).trim()) return;
    answered = true; stopTimer();
    const t = tasks[idx];
    const ok = raw !== null && checkAnswer(t, raw);
    if (ok) okCount++;
    const before = t.skills.map(id => Store.skill(id).p);
    Store.record(t, ok, mode);
    Store.snapshot(spec, ok);
    const after = t.skills.map(id => Store.skill(id).p);
    const v = $("#verdict");
    renderSkills(t.skills, after.map((a, i) => a - before[i]));
    const title = timeout ? "Время вышло" : ok ? "Верно" : "Неверно";
    const shown = raw === null ? "—" : (!isTextTask(n) ? String(raw).replace(/\D/g, "") : normAnswer(raw));
    v.className = "verdict " + (ok ? "ok" : "bad");
    let html = '<div class="v-title">' + title + (ok ? "" : " · верный ответ: " + t.answer) + '</div>' +
      '<div class="expl">Ваш ответ: ' + (shown || "—") + '</div>' +
      '<div class="expl">' + t.explanation + '</div>';
    v.innerHTML = html;
    const row = el("div", "answer-row");
    const next = el("button", "btn acc", idx + 1 < tasks.length ? "Следующее задание" : "Итоги сессии");
    next.onclick = () => { idx++; if (idx < tasks.length) renderTask(); else end(); };
    row.appendChild(next); v.appendChild(row);
    const inp = $("#task-area input"); if (inp) inp.disabled = true;
  }
  function end() {
    stopTimer(); $("#timer").textContent = ""; $("#task-area").innerHTML = "";
    $("#session-label").textContent = "";
    const endPred = Engine.predict(spec, Store.load());
    const d = endPred.expectedTest - startPred.expectedTest;
    $("#end-area").innerHTML = '<div class="task"><span class="mono">Сессия завершена</span>' +
      '<h2 class="sec" style="margin-top:6px">' + okCount + " из " + tasks.length + '</h2>' +
      '<p class="sub">Прогноз балла: ' + startPred.expectedTest + ' → ' + endPred.expectedTest + ' (' + (d >= 0 ? "+" : "") + d + ').</p>' +
      '<p style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">' +
      '<a class="btn acc" href="trainer.html?n=' + n + '&mode=' + mode + (focus ? '&skill=' + focus : '') + '">Ещё сессия</a>' +
      '<a class="btn" href="progress.html">Прогресс и прогноз</a>' +
      '<a class="btn ghost" href="trainers.html">К тренажёрам</a></p></div>';
  }
  if (!tasks.length) { $("#skills-panel").remove(); $("#task-area").innerHTML = '<div class="note">Заданий пока нет.</div>'; return; }
  renderTask();
})();

