"use strict";
siteHeader(); siteFooter();
(async () => {
  const [spec, lessons] = await Promise.all([loadSpec(), fetch("data/lessons.json").then(r => r.json())]);
  const state = Store.load();
  const ready = spec.numbers.filter(n => n.status === "ready").length;
  $("#topics-count").textContent = "Готово " + ready + " из " + spec.numbers.length + " номеров";
  const route = $("#route");
  spec.numbers.forEach(num => {
    const sec = el("section"); sec.id = "n" + num.n;
    sec.appendChild(el("h2", "sec", "№ " + num.n + " · " + num.name));
    const grid = el("div", "grid");
    if (num.status === "ready") {
      const topic = spec.topics.find(t => t.id === num.topic);
      const ts = state.topics[topic.id] || { solved: 0, correct: 0 };
      const mastery = topic.skills.reduce((a, id) => a + Engine.skillP(state, id), 0) / topic.skills.length;
      const gain = Engine.gain(spec, state, topic.skills);
      const card = el("div", "card");
      card.appendChild(el("span", "num", "Тема · " + (ts.solved ? "решено " + ts.solved : "новая")));
      card.appendChild(el("h3", null, topic.title));
      const bar = el("div", "bar");
      const fill = el("i"); fill.style.width = pct(mastery);
      bar.appendChild(fill); card.appendChild(bar);
      card.appendChild(el("div", "stat", "Освоено " + pct(mastery) + " · +" + gain.toFixed(1) + " первичного к прогнозу"));
      const row = el("div", "row");
      [["exam", "Как на ЕГЭ"], ["hard", "Сложнее"]].forEach(([tier, label]) => {
        const a = el("a", "btn sm" + (tier === "exam" ? " acc" : ""), label);
        a.href = "trainer.html?n=" + num.n + "&topic=" + topic.id + "&tier=" + tier + "&mode=train";
        row.appendChild(a);
      });
      card.appendChild(row);
      if (lessons["n" + num.n]) {
        const theory = el("div");
        theory.innerHTML = lessons["n" + num.n];
        theory.firstElementChild.removeAttribute("id");
        card.appendChild(theory.firstElementChild);
      }
      grid.appendChild(card);
    } else {
      const card = el("div", "card soon");
      card.appendChild(el("span", "num", "Темы скоро"));
      card.appendChild(el("h3", null, "Теория и задачи подключаются"));
      card.appendChild(el("p", "desc", "Номер в плане наполнения. Прогноз пока считает его как незнакомый."));
      grid.appendChild(card);
    }
    sec.appendChild(grid);
    route.appendChild(sec);
  });
  if (/^#n\d+$/.test(location.hash)) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      const lesson = target.querySelector("details.lesson");
      if (lesson) lesson.open = true;
      target.scrollIntoView();
    }
  }
})();
