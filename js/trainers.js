"use strict";
siteHeader(); siteFooter();
const MODES = [["train", "Тренировка"], ["time", "На время"], ["blitz", "Блиц"]];
let mode = "train";
function descFor(n) {
  if (n === 4) return "Ударения из орфоэпического словника ФИПИ. Задания генерируются из официального списка — ответы корректны по построению.";
  if (n === 9) return "Гласные в корне: проверяемые, непроверяемые и чередующиеся. Выберите ряды с одной и той же буквой.";
  if (n === 10) return "Приставки: пре- и при-, з и с, ы и и, ъ и ь. Выберите ряды с одной и той же буквой.";
  if (n === 11) return "Суффиксы существительных, прилагательных, глаголов и наречий (кроме -Н-/-НН-). Выберите ряды с одной и той же буквой.";
  return "Паронимы из словарика ФИПИ. Найдите неверно употреблённое слово и запишите верное.";
}
(async () => {
  const spec = await loadSpec();
  const state = Store.load();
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
      const card = el("div", "card" + (ready ? "" : " soon"));
      card.appendChild(el("span", "num", "№ " + num.n + (num.weight > 1 ? " · " + num.weight + " балла" : "")));
      card.appendChild(el("h3", null, num.name));
      card.appendChild(el("p", "desc", ready ? descFor(num.n) : "Тренажёр подключается по мере наполнения."));
      card.appendChild(el("div", "stat", "Решено " + st.solved + " · Верно " + (st.solved ? pct(st.correct / st.solved) : "—")));
      const row = el("div", "row");
      if (ready) {
        const a = el("a", "btn acc sm", "Начать · " + MODES.find(m => m[0] === mode)[1]);
        a.href = "trainer.html?n=" + num.n + "&mode=" + mode;
        row.appendChild(a);
        const t = el("a", "btn sm", "Темы"); t.href = "topics.html#n" + num.n;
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


