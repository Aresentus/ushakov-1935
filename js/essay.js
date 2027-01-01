"use strict";
siteHeader(); siteFooter();
(() => {
  const state = Store.load();
  const essay = state.essay || (state.essay = { selected: ESSAY_TEXTS[0].id, drafts: {} });
  if (!essay.drafts) essay.drafts = {};
  const app = $("#essay-app"), criteria = $("#essay-criteria");
  app.innerHTML = '<div class="task"><label for="essay-text-select">Учебный текст</label> ' +
    '<select id="essay-text-select"></select><h2 class="sec" id="essay-title"></h2>' +
    '<p class="sub" id="essay-question"></p><div id="essay-source" class="essay-source"></div></div>' +
    '<div class="task"><label for="essay-draft">Ваше сочинение</label>' +
    '<textarea id="essay-draft" class="essay-editor" placeholder="Напишите сочинение здесь…"></textarea>' +
    '<p class="sub" id="essay-words" aria-live="polite"></p>' +
    '<button class="btn ghost" id="essay-copy" type="button">Скопировать для проверки ИИ</button>' +
    '<p class="sub" id="essay-copy-status" aria-live="polite"></p></div>';
  const select = $("#essay-text-select"), editor = $("#essay-draft");
  ESSAY_TEXTS.filter(t => !t.short || essay.drafts[t.id]?.text).forEach(t => { const o = document.createElement("option"); o.value = t.id; o.textContent = t.title; select.appendChild(o); });
  if (![...select.options].some(o => o.value === essay.selected)) essay.selected = ESSAY_TEXTS[0].id;
  select.value = essay.selected;
  const draft = () => essay.drafts[essay.selected] ||
    (essay.drafts[essay.selected] = { text: "", marks: {} });
  const current = () => ESSAY_TEXTS.find(t => t.id === essay.selected);
  const words = s => (s.match(/[\p{L}\p{N}]+(?:[-‑][\p{L}\p{N}]+)*/gu) || []).length;
  const persist = () => Store.save();
  const updateWords = () => {
    const n = words(editor.value);
    $("#essay-words").textContent = "Слов: примерно " + n + " · минимум для оценки — 150. " +
      "Текст сохраняется в этом браузере. Переписанные фрагменты при оценке объёма не учитываются.";
  };
  ESSAY_PLAN.forEach(([title, description, a, b], i) => {
    const d = el("details", "lesson");
    d.appendChild(el("summary", null, (i + 1) + ". " + title));
    const p = el("div", "lesson-body");
    p.appendChild(el("p", null, description));
    p.appendChild(el("p", "sub", a));
    p.appendChild(el("p", "sub", b));
    d.appendChild(p); $("#essay-plan").appendChild(d);
  });
  ESSAY_CRITERIA.forEach(([id, name, max, hint]) => {
    const row = el("div", "task");
    const label = el("label", null, id + " · " + name + " ");
    const s = document.createElement("select"); s.id = "mark-" + id; label.htmlFor = s.id;
    const empty = document.createElement("option"); empty.value = ""; empty.textContent = "Выберите балл"; s.appendChild(empty);
    for (let n = 0; n <= max; n++) {
      const o = document.createElement("option"); o.value = n; o.textContent = n + " из " + max; s.appendChild(o);
    }
    row.append(label, s, el("p", "sub", hint)); criteria.appendChild(row);
    s.addEventListener("change", () => { draft().marks[id] = s.value; persist(); score(); });
  });
  function score() {
    const marks = draft().marks || {};
    const zero = marks.К1 === "0";
    for (const id of ["К2", "К3"]) {
      const s = $("#mark-" + id);
      s.disabled = zero;
      s.value = zero ? "0" : (marks[id] ?? "");
    }
    const values = ESSAY_CRITERIA.map(([id]) => zero && (id === "К2" || id === "К3") ? "0" : (marks[id] ?? ""));
    const complete = values.every(v => v !== "");
    const total = values.reduce((a, v) => a + Number(v), 0);
    const short = words(editor.value) < 150;
    $("#essay-score").textContent = !complete ? "Выберите баллы по всем критериям." :
      "По критериям: " + total + " из 22. " + (short ? "При объёме менее 150 слов работа оценивается в 0 баллов." : "Итог самопроверки: " + total + " из 22.");
    $("#save-assessment").disabled = !complete || !editor.value.trim();
    return short ? 0 : total;
  }
  function show() {
    const t = current(), d = draft();
    if (!d.marks) d.marks = {};
    $("#essay-title").textContent = t.title;
    $("#essay-question").textContent = "Проблема: " + t.question;
    $("#essay-source").textContent = t.text;
    editor.value = d.text || "";
    ESSAY_CRITERIA.forEach(([id]) => { $("#mark-" + id).value = d.marks[id] ?? ""; });
    updateWords(); score();
  }
  select.addEventListener("change", () => { essay.selected = select.value; persist(); show(); });
  editor.addEventListener("input", () => {
    draft().text = editor.value;
    // После изменения текста оценку нужно выставить заново.
    if (Object.values(draft().marks).some(v => v !== "")) {
      draft().marks = {};
      ESSAY_CRITERIA.forEach(([id]) => { $("#mark-" + id).value = ""; });
    }
    persist(); updateWords(); score();
  });
  $("#save-assessment").addEventListener("click", () => {
    essay.assessment = { score: score(), ts: Date.now(), title: current().title };
    persist();
    $("#essay-score").textContent += " Оценка сохранена для переноса в пробник.";
  });
  $("#essay-copy").addEventListener("click", async () => {
    const t = current(), content = "Проверь сочинение по критериям ЕГЭ 2027 К1–К10. Укажи баллы и объясни замечания.\n\nПроблема: " +
      t.question + "\nИсходный текст:\n" + t.text + "\n\nСочинение:\n" + editor.value;
    try {
      await navigator.clipboard.writeText(content);
      $("#essay-copy-status").textContent = "Скопировано. Вставьте текст в выбранный сервис проверки.";
    } catch (e) {
      const field = document.createElement("textarea"); field.value = content;
      $("#essay-copy-status").replaceChildren(document.createTextNode("Скопируйте текст вручную. "), field);
      field.select();
    }
  });
  show();
})();
