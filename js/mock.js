"use strict";
siteHeader(); siteFooter();
(async () => {
  const KEY = "ushakov1935.mock", MINUTES = 90;
  const box = $("#mock"), spec = await loadSpec();
  const banks = {};
  for (let n = 1; n <= 26; n++) banks[n] = await loadTasks(n);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
  const clear = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
  const restore = () => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      // если материал обновился, незаконченный пробник не восстанавливаем
      if (s && s.ids.every((h, i) => banks[i + 1].some(t => taskHash(t) === h))) return s;
    } catch (e) {}
    return null;
  };
  let state = null, tasks = [], cur = 0, timer = null;

  // 1–3 и 23–26 на экзамене относятся к одному тексту
  function compose() {
    const out = [], suffix = t => t.id.split("-")[1];
    const a = suffix(pick(banks[1])), b = suffix(pick(banks[23]));
    for (let n = 1; n <= 26; n++) {
      const same = n <= 3 ? a : n >= 23 ? b : null;
      out.push((same && banks[n].find(t => suffix(t) === same)) || pick(banks[n]));
    }
    return out;
  }

  // баллы: 8 и 22 дают 2, а при ошибке в одной или двух позициях — 1
  function score(t, raw) {
    if (!raw) return 0;
    if (t.number !== 8 && t.number !== 22) return checkAnswer(t, raw) ? 1 : 0;
    if (raw.length !== t.answer.length) return 0;
    const wrong = [...t.answer].filter((c, i) => raw[i] !== c).length;
    return wrong === 0 ? 2 : wrong <= 2 ? 1 : 0;
  }
  const maxScore = n => (n === 8 || n === 22) ? 2 : 1;

  function intro() {
    box.innerHTML = "";
    box.appendChild(el("p", "sub", "26 заданий подряд, " + MINUTES + " минут, без подсказок. Ответы и разбор — после завершения. Сочинение не входит."));
    const b = el("button", "btn acc", "Начать пробник");
    b.onclick = () => {
      tasks = compose();
      state = { start: Date.now(), ids: tasks.map(taskHash), answers: {} };
      cur = 0; save(state); run();
    };
    box.appendChild(b);
    const past = (Store.load().mocks || []).slice(0, 10);
    if (past.length) {
      box.appendChild(el("h2", "sec", "Прошлые пробники"));
      past.forEach(m => box.appendChild(el("p", null, new Date(m.ts).toLocaleDateString("ru-RU") +
        " · " + m.primary + " из 28 за тесты · сочинение " + (m.essay || 0) + " из 22 · тестовый " + spec.scale[m.primary + (m.essay || 0)] + " · " + m.minutes + " мин")));
    }
  }

  function tick() {
    const left = Math.max(0, MINUTES * 60 - Math.floor((Date.now() - state.start) / 1000));
    const t = $("#mock-timer");
    if (t) t.textContent = "Осталось " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
    if (!left) finish();
  }

  function run() {
    box.innerHTML = '<p id="mock-timer" class="mock-timer"></p><nav class="mock-nav" id="mock-nav"></nav><div id="mock-task"></div>';
    show(cur);
    clearInterval(timer); timer = setInterval(tick, 1000); tick();
  }

  function paintNav() {
    const nav = $("#mock-nav"); nav.innerHTML = "";
    tasks.forEach((t, i) => {
      const b = el("button", "chip" + (i === cur ? " on" : "") + (state.answers[i + 1] ? " done" : ""), String(i + 1));
      b.onclick = () => show(i);
      nav.appendChild(b);
    });
  }

  function show(i) {
    cur = i;
    const t = tasks[i], n = t.number, area = $("#mock-task");
    area.innerHTML = "";
    const card = el("div", "task");
    card.appendChild(el("p", "mono", "Задание " + n + " из 26"));
    card.appendChild(el("p", "prompt", t.prompt));
    const ol = el("ol", isTextTask(n) ? "sent" : "words");
    t.items.forEach((it, k) => ol.appendChild(el("li", null,
      (isTextTask(n) ? "" : '<span class="idx">' + (k + 1) + "</span>") + (it.word || it.text))));
    card.appendChild(ol);
    const input = el("input");
    input.value = state.answers[n] || "";
    input.autocomplete = "off";
    input.placeholder = isTextTask(n) ? "Ответ словом или числом" : "Только цифры";
    if (!isTextTask(n)) input.inputMode = "numeric";
    input.addEventListener("input", () => {
      input.value = isTextTask(n) ? input.value.replace(/[^а-яёА-ЯЁ\- ]/g, "") : input.value.replace(/\D/g, "").slice(0, 9);
      if (input.value.trim()) state.answers[n] = input.value.trim(); else delete state.answers[n];
      save(state); paintNav();
    });
    const row = el("div", "answer-row");
    const next = el("button", "btn acc", i < 25 ? "Далее" : "К первому");
    next.onclick = () => show((i + 1) % 26);
    const end = el("button", "btn", "Завершить пробник");
    end.onclick = () => {
      const empty = 26 - Object.keys(state.answers).length;
      if (confirm((empty ? "Без ответа заданий: " + empty + ". " : "") + "Завершить пробник?")) finish();
    };
    input.addEventListener("keydown", e => { if (e.key === "Enter") next.click(); });
    row.append(input, next, end);
    card.appendChild(row);
    area.appendChild(card);
    paintNav();
    input.focus();
  }

  function finish() {
    clearInterval(timer);
    const answers = state.answers;
    const points = tasks.map(t => score(t, answers[t.number]));
    const primary = points.reduce((a, b) => a + b, 0);
    const test = spec.scale[primary];
    const minutes = Math.min(MINUTES, Math.round((Date.now() - state.start) / 60000));
    // в статистику идут только задания с ответом
    tasks.forEach((t, i) => {
      if (!answers[t.number]) return;
      const ok = points[i] === maxScore(t.number);
      Store.record(t, ok, "mock");
      Store.snapshot(spec, ok);
    });
    const d = Store.load();
    (d.mocks || (d.mocks = [])).unshift({ ts: Date.now(), primary, test, minutes });
    d.mocks.length = Math.min(d.mocks.length, 50);
    const record = d.mocks[0];
    Store.save();
    clear();

    box.innerHTML = '<div class="task"><span class="mono">Результат</span><h2 class="sec" id="total"></h2>' +
      '<p class="sub" id="total-test"></p><p><label>Цель по тестовому баллу: <input id="goal" inputmode="numeric" maxlength="3" size="4"></label></p><p class="note" id="goal-text"></p><p><label>Балл за сочинение (0–22), если писали и оценили его: ' +
      '<input id="essay" inputmode="numeric" maxlength="2" size="3"></label></p>' +
      '<p><a class="btn ghost sm" href="essay.html">Написать и оценить сочинение</a> <span id="saved-essay"></span></p></div>';
    const savedEssay = Store.load().essay?.assessment;
    if (savedEssay && Number.isInteger(savedEssay.score) && savedEssay.score >= 0 && savedEssay.score <= 22) {
      const b = el("button", "btn sm", "Перенести оценку: " + savedEssay.score + " из 22");
      b.type = "button";
      b.title = savedEssay.title + " · " + new Date(savedEssay.ts).toLocaleDateString("ru-RU");
      b.addEventListener("click", () => {
        $("#essay").value = String(savedEssay.score);
        $("#essay").dispatchEvent(new Event("input"));
      });
      $("#saved-essay").appendChild(b);
    }
    $("#goal").value = Store.load().goal || 70;
    const goalText = () => {
      const goal = +$("#goal").value;
      const need = spec.scale.findIndex(v => v >= goal) - primary;
      $("#goal-text").textContent = !goal || goal > 100 ? "Введите цель от 1 до 100." :
        "Без сочинения: " + spec.scale[primary] + " тестовых. " +
        (need <= 0 ? "Цель достигнута уже тестами." :
          need <= 22 ? "Для цели " + goal + " нужно набрать за сочинение " + need + " из 22." :
          "С этими тестами цель " + goal + " не достичь даже с сочинением на 22: доберите " + (need - 22) + " перв. в тестах.");
    };
    $("#goal").addEventListener("input", e => {
      e.target.value = e.target.value.replace(/\D/g, "");
      Store.load().goal = +e.target.value; Store.save(); goalText();
    });
    goalText();
    const total = () => {
      const essay = record.essay || 0;
      $("#total").textContent = (primary + essay) + " из 50 первичных";
      $("#total-test").textContent = "Тестовый балл: " + spec.scale[primary + essay] + ". Тесты: " + primary +
        " из 28, сочинение: " + essay + " из 22. Время: " + minutes + " мин.";
    };
    $("#essay").addEventListener("input", e => {
      e.target.value = e.target.value.replace(/\D/g, "");
      if (+e.target.value > 22) e.target.value = "22";
      record.essay = +e.target.value;
      Store.save(); total();
    });
    total();
    tasks.forEach((t, i) => {
      const n = t.number, full = points[i] === maxScore(n);
      const det = el("details", "lesson");
      det.appendChild(el("summary", full ? "mock-ok" : "mock-bad",
        "№ " + n + " · " + points[i] + " из " + maxScore(n) + (answers[n] ? "" : " · нет ответа")));
      const body = el("div", "lesson-body");
      body.appendChild(el("p", "prompt", t.prompt));
      const ol = el("ol", null);
      t.items.forEach(it => ol.appendChild(el("li", null, it.word || it.text)));
      body.appendChild(ol);
      const mine = el("p", null); mine.textContent = "Ваш ответ: " + (answers[n] || "—") + " · верный: " + t.answer;
      body.appendChild(mine);
      body.appendChild(el("div", "expl", t.explanation));
      body.appendChild(el("p", null, '<a class="btn sm" href="topics.html#n' + n + '">Теория</a>'));
      det.appendChild(body);
      box.appendChild(det);
    });
    const again = el("button", "btn acc", "Новый пробник");
    again.onclick = intro;
    box.appendChild(again);
    scrollTo(0, 0);
  }

  state = restore();
  if (state) { tasks = state.ids.map((h, i) => banks[i + 1].find(t => taskHash(t) === h)); run(); }
  else intro();
})();
