"use strict";
siteHeader(); siteFooter();
const MODES = [["train", "Тренировка"], ["time", "На время"], ["blitz", "Блиц"]];
let mode = "train";
function descFor(n) {
  if (n === 4) return "Ударения из орфоэпического словника ФИПИ. Задания генерируются из официального списка — ответы корректны по построению.";
  if (n === 9) return "Гласные в корне: проверяемые, непроверяемые и чередующиеся. Выберите ряды с одной и той же буквой.";
  if (n === 10) return "Приставки: пре- и при-, з и с, ы и и, ъ и ь. Выберите ряды с одной и той же буквой.";
  if (n === 11) return "Суффиксы существительных, прилагательных, глаголов и наречий (кроме -Н-/-НН-). Выберите ряды с одной и той же буквой.";
  if (n === 12) return "Личные окончания глаголов и суффиксы причастий. Выберите ряды с одной и той же буквой.";
  if (n === 13) return "Слитное и раздельное написание НЕ. Выберите предложения с нужным написанием.";
  if (n === 14) return "Слитное, раздельное и дефисное написание слов.";
  if (n === 15) return "Одна и две Н в прилагательных, причастиях и наречиях.";
  if (n === 16) return "Запятые при однородных членах и в сложносочинённом предложении.";
  if (n === 17) return "Запятые при причастных, деепричастных оборотах и других обособленных членах.";
  if (n === 18) return "Запятые при вводных словах и обращениях.";
  if (n === 19) return "Запятые в сложноподчинённом предложении.";
  if (n === 20) return "Запятые в сложных предложениях с разными видами связи.";
  if (n === 21) return "Пунктуационный анализ: тире, двоеточие и запятые по одному правилу.";
  if (n === 6) return "Лексические нормы: найдите лишнее слово.";
  if (n === 7) return "Найдите и исправьте ошибку в форме слова.";
  if (n === 8) return "Соответствие между синтаксическими ошибками и предложениями.";
  if (n <= 3) return "Работа с коротким текстом: связь, значение слова, анализ.";
  if (n === 22) return "Соответствие между примерами и средствами выразительности.";
  if (n >= 23) return "Работа с текстом из пронумерованных предложений.";
  return "Паронимы из словарика ФИПИ. Найдите неверно употреблённое слово и запишите верное.";
}
(async () => {
  const spec = await loadSpec();
  const state = Store.load();
  const pred = Engine.predict(spec, state);
  const tracked = spec.numbers.filter(num => num.status === "ready");
  const solved = tracked.reduce((a, num) => a + ((state.numbers[num.n] || {}).solved || 0), 0);
  const right = tracked.reduce((a, num) => a + ((state.numbers[num.n] || {}).correct || 0), 0);
  $("#trainer-forecast").innerHTML = '<span class="label">Прогноз тестового балла</span>' +
    '<div class="forecast-number"><strong>' + pred.expectedTest + '</strong><span>из 100<br>сейчас</span></div>' +
    '<div class="meta">диапазон <b>' + pred.lo + '–' + pred.hi + '</b> · ' + pred.expected.toFixed(1) + ' первичных</div>' +
    '<div class="forecast-scale"><b style="left:' + pred.lo + '%;width:' + Math.max(2, pred.hi - pred.lo) + '%"></b><i style="left:' + pred.expectedTest + '%"></i></div>';
  $("#trainer-stats").innerHTML = '<div class="stat-cell"><span class="label">Номера готовы</span><strong>' + tracked.length + '</strong><small>из ' + spec.numbers.length + '</small></div>' +
    '<div class="stat-cell"><span class="label">Решено</span><strong>' + solved + '</strong><small>ответов в тренажёрах</small></div>' +
    '<div class="stat-cell"><span class="label">Точность</span><strong>' + (solved ? pct(right / solved) : '—') + '</strong><small>' + right + ' верных ответов</small></div>' +
    '<div class="stat-cell"><span class="label">Ступени темы</span><strong>3</strong><small>подготовка · ЕГЭ · сложнее</small></div>';
  const route = $("#trainer-route");
  tracked.forEach(num => {
    const a = el("a", "route-node ready"); a.href = "#n" + num.n;
    a.innerHTML = '<span class="dot">' + num.n + '</span><span class="route-title">' + ({ 1: "связь", 2: "значение", 3: "анализ текста", 4: "ударения", 5: "паронимы", 6: "лексика", 7: "формы", 8: "синтаксис", 9: "корни", 10: "приставки", 11: "суффиксы", 12: "глаголы", 13: "НЕ", 14: "дефис", 15: "Н и НН", 16: "запятые", 17: "обороты", 18: "вводные", 19: "СПП", 20: "виды связи", 21: "анализ", 22: "средства", 23: "содержание", 24: "типы речи", 25: "слово", 26: "связь" }[num.n] || num.name) + '</span>';
    route.appendChild(a);
  });
  const modesBox = $("#modes");
  MODES.forEach(([id, label], i) => {
    const b = el("button", "chip" + (i === 0 ? " on" : ""), label);
    b.onclick = () => {
      mode = id;
      modesBox.querySelectorAll(".chip").forEach(c => c.classList.remove("on"));
      b.classList.add("on");
      render();
    };
    modesBox.appendChild(b);
  });
  function render() {
    const box = $("#cards"); box.innerHTML = "";
    spec.numbers.forEach(num => {
      const st = state.numbers[num.n] || { solved: 0, correct: 0 };
      const ready = num.status === "ready";
      const card = el("div", "card" + (ready ? " ready-card" : " soon"));
      card.id = "n" + num.n;
      card.appendChild(el("span", "num", "№ " + num.n + (num.weight > 1 ? " · " + num.weight + " балла" : "")));
      card.appendChild(el("h3", null, num.name));
      card.appendChild(el("p", "desc", ready ? descFor(num.n) : "Тренажёр подключается по мере наполнения."));
      card.appendChild(el("div", "metric-line", "<span>Решено " + st.solved + "</span><span>Верно " + (st.solved ? pct(st.correct / st.solved) : "—") + "</span>"));
      const row = el("div", "row");
      if (ready) {
        const a = el("a", "btn acc sm", "Начать · " + MODES.find(m => m[0] === mode)[1]);
        a.href = "trainer.html?n=" + num.n + "&mode=" + mode;
        row.appendChild(a);
        const t = el("a", "btn mint sm", "Темы"); t.href = "topics.html#n" + num.n;
        row.appendChild(t);
      } else {
        const b = el("button", "btn sm", "Скоро"); b.disabled = true;
        row.appendChild(b);
      }
      card.appendChild(row);
      box.appendChild(card);
    });
  }
  render();
})();


