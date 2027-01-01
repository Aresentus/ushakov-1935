"use strict";
siteHeader(); siteFooter();
(async () => {
  const state = Store.load(), list = $("#list");
  const nums = [...new Set(state.history.map(x => x.n).concat(state.flags.map(id => +id.slice(1).split("-")[0])))]
    .sort((a, b) => a - b);
  // начало текста задания, чтобы его узнать
  const preview = t => {
    const parts = t.prompt.split("<br><br>");
    const text = parts[1] || t.items.slice(0, 2).map(i => i.word || i.text).join(" · ");
    const box = el("div", null, text);
    const s = box.textContent;
    return s.length > 140 ? s.slice(0, 140) + "…" : s;
  };
  const row = (t, n) => {
    const r = el("div", "err-row");
    r.appendChild(el("div", null, preview(t)));
    const links = el("div", "err-links");
    links.innerHTML = '<a class="btn acc sm" href="trainer.html?n=' + n + '&id=' + t.id + '">Решить снова</a>';
    r.appendChild(links);
    return r;
  };
  for (const n of nums) {
    const { wrong, flagged } = mistakesFor(state, n, await loadTasks(n));
    if (!wrong.length && !flagged.length) continue;
    const sec = el("section");
    sec.appendChild(el("h2", "sec", "№ " + n));
    const top = el("p", "err-links");
    top.innerHTML = (wrong.length ? '<a class="btn sm" href="trainer.html?n=' + n + '&mistakes=1">Решить все ошибки (' + wrong.length + ')</a> ' : "") +
      '<a class="btn sm" href="topics.html#n' + n + '">Теория</a>';
    sec.appendChild(top);
    wrong.forEach(t => sec.appendChild(row(t, n)));
    flagged.forEach(f => {
      const r = row(f.task, n);
      const off = el("button", "btn sm", "⚑ Снять пометку");
      off.onclick = () => { Store.toggleFlag(f.id); r.remove(); };
      r.lastChild.appendChild(off);
      sec.appendChild(r);
    });
    list.appendChild(sec);
  }
  if (!list.children.length) list.appendChild(el("div", "note", "Нерешённых ошибок и пометок нет."));
})();
