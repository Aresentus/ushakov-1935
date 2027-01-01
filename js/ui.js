"use strict";
function $(sel, root) { return (root || document).querySelector(sel); }
function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}
function pct(x) { return Math.round(x * 100) + "%"; }
async function loadSpec() { return (await fetch("data/spec.json")).json(); }
async function loadTasks(n) { return (await fetch("data/tasks/" + n + ".json")).json(); }
function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}
function normAnswer(s) {
  return String(s).toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}
// в 5–7 ответ словом, в 8 важен порядок цифр, в остальных порядок не важен
function isTextTask(n) { return n === 25 || n === 1 || n === 5 || n === 6 || n === 7; }
function checkAnswer(task, raw) {
  if (task.number === 8 || task.number === 22) return String(raw).replace(/\D/g, "") === task.answer;
  if (!isTextTask(task.number)) {
    const digits = [...new Set(String(raw).replace(/\D/g, "").split(""))].sort().join("");
    return digits === task.answer;
  }
  return [task.answer].concat(task.accept || []).some(a => normAnswer(raw) === normAnswer(a));
}
function markNav() {
  const page = location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll("nav.main a").forEach(a => {
    if (a.getAttribute("href") === page) a.classList.add("active");
  });
}
const NAV = [
  ["topics.html", "Темы и теория"],
  ["trainers.html", "Тренажёры"],
  ["mock.html", "Пробник"],
  ["essay.html", "Сочинение № 27"],
  ["progress.html", "Прогресс"],
  ["mistakes.html", "Мои ошибки"]
];
// отпечаток текста задания: коды вроде t9-012 меняются при обновлении материала
function taskHash(t) {
  const s = JSON.stringify([t.prompt, t.items]);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
// задание по сохранённой записи; у старых записей отпечатка нет
function findTask(tasks, id, h) { return tasks.find(t => h ? taskHash(t) === h : t.id === id); }
// нерешённые ошибки и пометки по номеру
function mistakesFor(state, n, tasks) {
  const seen = new Set(), wrong = [];
  state.history.forEach(x => { // от новых ответов к старым
    if (x.n !== n) return;
    const t = findTask(tasks, x.id, x.h);
    if (!t || seen.has(t.id)) return;
    seen.add(t.id);
    if (!x.ok) wrong.push(t);
  });
  const flagged = state.flags.filter(id => id.startsWith("t" + n + "-"))
    .map(id => ({ id, task: findTask(tasks, id, (state.flagHash || {})[id]) })).filter(f => f.task);
  return { wrong, flagged };
}
function themeToggle() {
  const root = document.documentElement;
  const b = el("button", "theme-toggle");
  b.type = "button";
  const paint = () => { b.textContent = root.dataset.theme === "dark" ? "Светлая" : "Тёмная"; b.title = "Переключить тему"; };
  b.onclick = () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try { localStorage.setItem("ushakov1935.theme", root.dataset.theme); } catch (e) {}
    paint();
  };
  paint();
  return b;
}
function siteHeader() {
  const h = el("header", "site");
  const w = el("div", "wrap");
  const logo = el("a", "logo", "УШАКОВ&nbsp;1935");
  logo.href = "index.html";
  const nav = el("nav", "main");
  NAV.forEach(([href, label]) => {
    const a = el("a", null, label); a.href = href; nav.appendChild(a);
  });
  w.append(logo, nav, themeToggle()); h.appendChild(w);
  document.body.prepend(h);
  markNav();
}
function siteFooter() {
  const f = el("footer", "site");
  f.innerHTML = '<div class="wrap"><span class="mono">Ушаков 1935 · ЕГЭ по русскому языку · 2027</span>' +
    '<span class="mono">Источник указан под заданием · Прогресс хранится в вашем браузере</span></div>';
  document.body.appendChild(f);
}
