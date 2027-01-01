# -*- coding: utf-8 -*-
"""Генератор заданий 4 и 5 из официальных словников ФИПИ.
Ответы корректны по построению: ударения берутся из словника,
паронимы — из заранее размеченных предложений словарика паронимов."""
import json
import random
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
random.seed(1935)
VOWELS = "аеёиоуыэюя"

def stress_index(word):
    for i, ch in enumerate(word):
        if ch.lower() in VOWELS and ch.isupper():
            return i
    return None

def vowel_positions(word):
    return [i for i, ch in enumerate(word.lower()) if ch in VOWELS]

def mark(word, pos):
    w = word.lower()
    return w[:pos] + w[pos].upper() + w[pos + 1:]

def load(name):
    return json.loads((ROOT / "data" / "source" / name).read_text(encoding="utf-8"))

def gen4():
    seen, words = set(), []
    for w, g in load("slovnik.json"):
        if w not in seen and stress_index(w) is not None and len(vowel_positions(w)) >= 2:
            seen.add(w)
            words.append((w, g))
    pools = {
        "easy": [x for x in words if x[1] in ("noun", "adj")],
        "exam": [x for x in words if x[1] in ("noun", "verb")],
        "hard": [x for x in words if x[1] in ("part", "deepr", "adv")],
    }
    skill_of = {"noun": "s4-noun", "verb": "s4-verb"}
    tasks, n = [], 0
    for tier, pool in pools.items():
        for _ in range(20):
            if tier == "hard":
                picks = random.sample(pool, 3) + random.sample(
                    [x for x in words if x[1] in ("noun", "verb")], 2)
            else:
                picks = random.sample(pool, 5)
            random.shuffle(picks)
            k = random.choice([2, 3])
            correct_idx = set(random.sample(range(5), k))
            items, skills = [], set()
            for i, (w, g) in enumerate(picks):
                true_pos = stress_index(w)
                if i in correct_idx:
                    shown = mark(w, true_pos)
                else:
                    alt = [p for p in vowel_positions(w) if p != true_pos]
                    shown = mark(w, random.choice(alt))
                # ё выдаёт ударение, поэтому в условии пишем е (в пояснении ё остаётся)
                shown = shown.replace("ё", "е").replace("Ё", "Е")
                items.append({"word": shown, "correct": i in correct_idx})
                skills.add(skill_of.get(g, "s4-other"))
            n += 1
            answer = "".join(str(i + 1) for i in sorted(correct_idx))
            tasks.append({
                "id": f"t4-{n:03d}", "number": 4, "topic": "t4", "tier": tier,
                "skills": sorted(skills),
                "prompt": "Укажите варианты ответов, в которых ВЕРНО выделена буква, обозначающая ударный гласный звук. Запишите номера ответов.",
                "items": items, "answer": answer,
                "explanation": "Верные ударения: " + ", ".join(w for w, _ in picks) + ". Заглавная буква обозначает ударный гласный.",
                "source": {"label": "Орфоэпический словник ФИПИ", "url": "https://fipi.ru/navigator-podgotovki/navigator-ege"},
            })
    return tasks

def gen5():
    templates = load("paronimy.json")
    tasks, n = [], 0
    for tier in ("easy", "exam", "hard"):
        pool = [t for t in templates if t["tier"] == tier]
        for _ in range(12):
            # в одном задании не должно быть двух предложений с одной парой
            while True:
                picks = random.sample(pool, 5)
                if len({t["pair"] for t in picks}) == 5:
                    break
            bad = random.randrange(5)
            items, skills = [], set()
            for i, t in enumerate(picks):
                word = t["wrong"] if i == bad else t["correct"]
                items.append({"text": t["text"].replace("___", "<b>" + word + "</b>")})
                skills.add(t["skill"])
            n += 1
            t = picks[bad]
            tasks.append({
                "id": f"t5-{n:03d}", "number": 5, "topic": "t5", "tier": tier,
                "skills": sorted(skills),
                "prompt": "В одном из приведённых ниже предложений НЕВЕРНО употреблено выделенное слово. Исправьте лексическую ошибку, подобрав к выделенному слову пароним. Запишите подобранное слово.",
                "items": items, "answer": t["correct"],
                "explanation": t["note"] + " Верное слово: " + t["correct"] + ".",
                "source": {"label": "паронимы из словарика ФИПИ, предложения сайта", "url": "https://fipi.ru/navigator-podgotovki/navigator-ege"},
            })
    return tasks

def gen_rows(num, source):
    """Задания с рядами слов: выбрать ряды с одной пропущенной буквой."""
    rnd = random.Random(num)
    words = load(source)
    letter = lambda x: x["word"][x["word"].index("[") + 1]
    pools = {"easy": [w for w in words if w["level"] == 1], "exam": [w for w in words if w["level"] == 2] + [w for w in words if w["level"] == 1][::2],
             "hard": [w for w in words if w["level"] == 2]}
    tasks, n, seen = [], 0, set()
    for tier, pool in pools.items():
        by = {}
        for w in pool:
            by.setdefault(letter(w), []).append(w)
        big = [c for c in by if len(by[c]) >= 3]
        made = 0
        while made < 20:
            k = rnd.choice([2, 3, 3, 4])
            good = set(rnd.sample(range(5), k))
            used, rows, size = set(), [], 2 if num in (11, 12) else 3
            for i in range(5):
                c = rnd.choice(big)
                free = [w for w in by[c] if w["word"] not in used]
                if i in good:
                    if len(free) < size:
                        break
                    row = rnd.sample(free, size)
                else:
                    # ловушка: две буквы совпадают, третья другая
                    other = [w for w in pool if letter(w) != c and w["word"] not in used]
                    row = rnd.sample(free, min(size - 1, len(free))) + [rnd.choice(other)]
                    if len(row) < size:
                        break
                    rnd.shuffle(row)
                used.update(w["word"] for w in row)
                rows.append(row)
            key = frozenset(used)
            if len(rows) < 5 or key in seen:
                continue
            seen.add(key)
            made += 1
            n += 1
            gap = lambda w: re.sub(r"\[.\]", "..", w["word"])
            full = lambda w: re.sub(r"\[(.)\]", lambda m: "<b>" + m[1] + "</b>", w["word"])
            tasks.append({
                "id": f"t{num}-{n:03d}", "number": num, "topic": f"t{num}", "tier": tier,
                "skills": sorted({f"s{num}-" + w["group"] for r in rows for w in r}),
                "prompt": "Укажите варианты ответов, в которых " + ("в обоих словах" if size == 2 else "во всех словах") + " одного ряда пропущена одна и та же буква. Запишите номера ответов.",
                "items": [{"text": ", ".join(gap(w) for w in r), "correct": i in good} for i, r in enumerate(rows)],
                "answer": "".join(str(i + 1) for i in sorted(good)),
                "explanation": "".join("<br>" + str(i + 1) + ") " + "; ".join(full(w) + " (" + w["note"] + ")" for w in r) for i, r in enumerate(rows)),
                "source": {"label": "список слов сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"},
            })
    return tasks

def gen13():
    rnd = random.Random(13)
    data = load("ne.json")
    pools = {"easy": [s for s in data if s["level"] == 1], "exam": data,
             "hard": [s for s in data if s["level"] == 2]}
    tasks, n, seen = [], 0, set()
    word = lambda s: re.search(r"\(НЕ\)(?:(?:У|С) )?[А-ЯЁ]+", s["text"])[0]
    for tier, pool in pools.items():
        made = 0
        while made < 20:
            together = made % 2 == 0
            k = rnd.choice([2, 3, 3])
            yes = [s for s in pool if s["together"] == together]
            no = [s for s in pool if s["together"] != together]
            picks = rnd.sample(yes, k) + rnd.sample(no, 5 - k)
            key = (together, frozenset(s["text"] for s in picks))
            if key in seen or len({word(s) for s in picks}) < 5:
                continue
            seen.add(key)
            rnd.shuffle(picks)
            made += 1
            n += 1
            mode = "СЛИТНО" if together else "РАЗДЕЛЬНО"
            tasks.append({
                "id": f"t13-{n:03d}", "number": 13, "topic": "t13", "tier": tier,
                "skills": sorted({"s13-" + s["group"] for s in picks}),
                "prompt": f"Укажите варианты ответов, в которых НЕ с выделенным словом пишется {mode}. Запишите номера ответов.",
                "items": [{"text": s["text"].replace(word(s), "<b>" + word(s) + "</b>"), "correct": s["together"] == together} for s in picks],
                "answer": "".join(str(i + 1) for i, s in enumerate(picks) if s["together"] == together),
                "explanation": "".join(f"<br>{i + 1}) " + ("слитно" if s["together"] else "раздельно") + ": " + s["note"] for i, s in enumerate(picks)),
                "source": {"label": "предложения сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"},
            })
    return tasks

def gen14():
    rnd = random.Random(14)
    data = load("slitno.json")
    names = {"together": "СЛИТНО", "separate": "РАЗДЕЛЬНО", "hyphen": "ЧЕРЕЗ ДЕФИС"}
    pools = {"easy": [s for s in data if s["level"] == 1], "exam": data,
             "hard": [s for s in data if s["level"] == 2] + [s for s in data if s["level"] == 1][::2]}
    tasks, n = [], 0
    for tier, pool in pools.items():
        for made in range(20):
            mode = list(names)[made % 3]
            yes = [s for s in pool if s["mode"] == mode]
            no = [s for s in pool if s["mode"] != mode]
            good = set(rnd.sample(range(5), rnd.choice([2, 2, 3])))
            used, rows = set(), []
            for i in range(5):
                free = lambda lst: [s for s in lst if s["text"] not in used]
                if i in good:
                    pair = rnd.sample(free(yes), 2)
                else:
                    # ловушка: одно слово подходит, второе нет
                    pair = [rnd.choice(free(no))]
                    used.add(pair[0]["text"])
                    pair.append(rnd.choice(free(yes if rnd.random() < 0.6 else no)))
                    rnd.shuffle(pair)
                used.update(s["text"] for s in pair)
                rows.append(pair)
            n += 1
            tasks.append({
                "id": f"t14-{n:03d}", "number": 14, "topic": "t14", "tier": tier,
                "skills": sorted({"s14-" + s["group"] for p in rows for s in p}),
                "prompt": f"Укажите варианты ответов, в которых все выделенные слова пишутся {names[mode]}. Запишите номера ответов.",
                "items": [{"text": " ".join(s["text"] for s in p), "correct": i in good} for i, p in enumerate(rows)],
                "answer": "".join(str(i + 1) for i in sorted(good)),
                "explanation": "".join(f"<br>{i + 1}) " + "; ".join(s["word"] + " — " + names[s["mode"]].lower() + " (" + s["note"] + ")" for s in p) for i, p in enumerate(rows)),
                "source": {"label": "предложения сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"},
            })
    return tasks

def gen15():
    rnd = random.Random(15)
    data = load("nn.json")
    pools = {"easy": [s for s in data if s["level"] == 1], "exam": data,
             "hard": [s for s in data if s["level"] == 2] + [s for s in data if s["level"] == 1][::3]}
    tasks, n, seen = [], 0, set()
    for tier, pool in pools.items():
        made = 0
        while made < 20:
            want = 2 if made % 4 else 1  # чаще спрашивают НН, как на экзамене
            k = rnd.choice([2, 3, 3])
            picks = rnd.sample([s for s in pool if s["n"] == want], k + 1) + rnd.sample([s for s in pool if s["n"] != want], 6 - k)
            key = (want, frozenset(s["text"] for s in picks))
            if key in seen:
                continue
            seen.add(key)
            rnd.shuffle(picks)
            made += 1
            n += 1
            letters = "Н" * want
            tasks.append({
                "id": f"t15-{n:03d}", "number": 15, "topic": "t15", "tier": tier,
                "skills": sorted({"s15-" + s["group"] for s in picks}),
                "prompt": f"Укажите все цифры, под которыми пишется {letters}.",
                "items": [{"text": re.sub(r"\[н+\]", "(..)", s["text"]), "correct": s["n"] == want} for s in picks],
                "answer": "".join(str(i + 1) for i, s in enumerate(picks) if s["n"] == want),
                "explanation": "".join(f"<br>{i + 1}) " + re.sub(r"\[(н+)\]", r"<b>\1</b>", s["text"]) + " — " + s["note"] for i, s in enumerate(picks)),
                "source": {"label": "примеры сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"},
            })
    return tasks

def gen16():
    rnd = random.Random(16)
    data = load("zapyatye16.json")
    pools = {"easy": [s for s in data if s["level"] == 1], "exam": data,
             "hard": [s for s in data if s["level"] == 2]}
    tasks, n, seen = [], 0, set()
    for tier, pool in pools.items():
        made = 0
        while made < 20:
            k = rnd.choice([2, 2, 3])
            yes = [s for s in pool if s["text"].count(",") == 1]
            no = [s for s in pool if s["text"].count(",") != 1]
            picks = rnd.sample(yes, k) + rnd.sample(no, 5 - k)
            key = frozenset(s["text"] for s in picks)
            if key in seen:
                continue
            seen.add(key)
            rnd.shuffle(picks)
            made += 1
            n += 1
            tasks.append({
                "id": f"t16-{n:03d}", "number": 16, "topic": "t16", "tier": tier,
                "skills": sorted({"s16-" + s["group"] for s in picks}),
                "prompt": "Расставьте знаки препинания. Укажите предложения, в которых нужно поставить ОДНУ запятую. Запишите номера этих предложений.",
                "items": [{"text": s["text"].replace(",", ""), "correct": s["text"].count(",") == 1} for s in picks],
                "answer": "".join(str(i + 1) for i, s in enumerate(picks) if s["text"].count(",") == 1),
                "explanation": "".join(f"<br>{i + 1}) {s['text']} — {s['note']}" for i, s in enumerate(picks)),
                "source": {"label": "предложения сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"},
            })
    return tasks

def gen_marks(num, source):
    """Одно предложение с пронумерованными позициями: выбрать, где нужны запятые."""
    tasks = []
    for n, s in enumerate(load(source), 1):
        marks = re.findall("[,^]", s["text"])
        if len(marks) < 4:
            continue
        counter = iter(range(1, len(marks) + 1))
        shown = re.sub("[,^]", lambda m: f" <b>({next(counter)})</b>", s["text"])
        answer = "".join(str(i) for i, m in enumerate(marks, 1) if m == ",")
        tasks.append({
            "id": f"t{num}-{n:03d}", "number": num, "topic": f"t{num}",
            "tier": ["easy", "exam", "hard"][s["level"] - 1], "skills": [f"s{num}-" + s["group"]],
            "prompt": "Расставьте знаки препинания: укажите все цифры, на месте которых должны стоять запятые.<br><br>" + shown,
            "items": [], "answer": answer,
            "explanation": "<br>" + s["text"].replace("^", ""),
            "source": {"label": "предложения сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"},
        })
    return tasks

def gen21():
    rnd = random.Random(21)
    data = load("analiz21.json")
    names = {"dash": "тире ставится", "colon": "двоеточие ставится", "comma": "запятые ставятся"}
    tasks, n, seen = [], 0, set()
    for tier in ("easy", "exam", "hard"):
        made = 0
        while made < 20:
            mark = list(names)[made % 3]
            pool = [s for s in data if s["mark"] == mark]
            rules = sorted({s["rule"] for s in pool})
            k = 2 if tier == "easy" else rnd.choice([2, 3, 3])
            main_rule = rnd.choice(rules)
            picks = rnd.sample([s for s in pool if s["rule"] == main_rule], k)
            # остальные предложения: каждое на своё правило, чтобы ответ был один
            for r in rnd.sample([r for r in rules if r != main_rule], 5 - k):
                picks.append(rnd.choice([s for s in pool if s["rule"] == r]))
            key = frozenset(s["text"] for s in picks)
            if key in seen:
                continue
            seen.add(key)
            rnd.shuffle(picks)
            made += 1
            n += 1
            tasks.append({
                "id": f"t21-{n:03d}", "number": 21, "topic": "t21", "tier": tier,
                "skills": ["s21-" + mark],
                "prompt": f"Найдите предложения, в которых {names[mark]} в соответствии с одним и тем же правилом пунктуации. Запишите номера этих предложений.",
                "items": [{"text": s["text"], "correct": s["rule"] == main_rule} for s in picks],
                "answer": "".join(str(i + 1) for i, s in enumerate(picks) if s["rule"] == main_rule),
                "explanation": "".join(f"<br>{i + 1}) {s['rule']}" for i, s in enumerate(picks)),
                "source": {"label": "предложения сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"},
            })
    names = {"dash": "тире ставится", "colon": "двоеточие ставится"}
    for k, x in enumerate(load("analiz21t.json"), 1):
        tasks.append(gen_task(21, 900 + k, "hard", "s21-" + x["mark"],
            f"Найдите предложения, в которых {names[x['mark']]} в соответствии с одним и тем же правилом пунктуации. Запишите номера этих предложений.<br><br>" + x["text"],
            [], x["answer"], "<br>" + x["note"]))
    return tasks

def gen_task(num, i, tier, skill, prompt, items, answer, explanation):
    return {"id": f"t{num}-{i:03d}", "number": num, "topic": f"t{num}", "tier": tier, "skills": [skill],
            "prompt": prompt, "items": [{"text": x} for x in items], "answer": answer, "explanation": explanation,
            "source": {"label": "примеры сайта · проверить на Грамоте.ру", "url": "https://gramota.ru"}}

def gen6():
    tiers = ["exam", "hard"]
    out = [gen_task(6, i, tiers[i % 2], "s6-lex",
           "Отредактируйте предложение: исправьте лексическую ошибку, исключив лишнее слово. Выпишите это слово в той форме, в какой оно стоит.<br><br>" + s["text"],
           [], s["extra"], "<br>Лишнее слово: <b>" + s["extra"] + "</b>") for i, s in enumerate(load("pleonazm.json"), 1)]
    for i, s in enumerate(load("zamena.json"), 201):
        t = gen_task(6, i, tiers[i % 2], "s6-lex",
            "Отредактируйте предложение: исправьте лексическую ошибку, заменив неверно употреблённое слово. Запишите подобранное слово в нужной форме.<br><br>" + s["text"],
            [], s["answers"][0], "<br>Подходит: <b>" + ", ".join(s["answers"]) + "</b>")
        t["accept"] = s["answers"][1:]
        out.append(t)
    return out

def gen7():
    rnd = random.Random(7)
    data = load("formy.json")
    wrong = [s for s in data if s["fix"]]
    right = [s for s in data if not s["fix"]]
    tasks = []
    for i in range(1, 61):
        bad = wrong[(i - 1 + 20) % len(wrong)]
        picks = rnd.sample(right, 4) + [bad]
        rnd.shuffle(picks)
        show = lambda s: s["text"].replace("{", "<b>").replace("}", "</b>")
        tasks.append(gen_task(7, i, ["easy", "exam", "hard"][(i - 1) // 20], "s7-forms",
            "В одном из выделенных слов (сочетаний) допущена ошибка в образовании формы. Исправьте ошибку и запишите правильный вариант.",
            [show(s) for s in picks], bad["fix"], "<br>" + show(bad) + " → <b>" + bad["fix"] + "</b>"))
    return tasks

def gen8():
    rnd = random.Random(8)
    data = load("sintaksis.json")
    letters = "АБВГД"
    tasks = []
    for i in range(1, 61):
        types = rnd.sample(list(data["errors"]), 5)
        bad = [rnd.choice(data["errors"][t]) for t in types]
        items = bad + rnd.sample(data["correct"], 4)
        rnd.shuffle(items)
        answer = "".join(str(items.index(s) + 1) for s in bad)
        tasks.append(gen_task(8, i, ["easy", "exam", "hard"][(i - 1) // 20], "s8-synt",
            "Установите соответствие между ошибками и предложениями. Запишите пять цифр в порядке букв.<br><br>"
            + "<br>".join(letters[k] + ") " + t for k, t in enumerate(types)),
            items, answer, "".join(f"<br>{letters[k]} — {answer[k]}: {t}" for k, t in enumerate(types))))
    return tasks

def gen_text(num):
    """Задания 1–3 по одному тексту."""
    tasks = []
    for i, x in enumerate(load("teksty.json"), 1):
        body = "<br><br>" + x["text"]
        t = {"id": f"t{num}-{i:03d}", "number": num, "topic": f"t{num}", "tier": ["easy", "exam", "hard"][x["level"] - 1],
             "source": {"label": "текст сайта", "url": "https://gramota.ru"}}
        if num == 1:
            t.update(skills=["s1-link"], prompt=x["task1"] + body, items=[], answer=x["answers"][0], accept=x["answers"][1:],
                     explanation="<br>Подходят: <b>" + ", ".join(x["answers"]) + "</b>")
        else:
            key = "words" if num == 2 else "styles"
            ask = ("Укажите варианты ответов, в которых значение слова соответствует его значению в тексте. В скобках — номер предложения."
                   if num == 2 else "Укажите варианты ответов, в которых даны верные характеристики текста.")
            t.update(skills=["s2-meaning" if num == 2 else "s3-style"], prompt=ask + body,
                     items=[{"text": s} for s, _ in x[key]],
                     answer="".join(str(k) for k, (_, ok) in enumerate(x[key], 1) if ok),
                     explanation="<br>Верно: " + " ".join(s for s, ok in x[key] if ok))
        tasks.append(t)
    return tasks

def gen22():
    rnd = random.Random(22)
    data = load("sredstva.json")
    letters = "АБВГД"
    tasks = []
    for i in range(1, 61):
        used = rnd.sample(list(data), 5)
        options = used + rnd.sample([d for d in data if d not in used], 4)
        rnd.shuffle(options)
        examples = [rnd.choice(data[d]) for d in used]
        answer = "".join(str(options.index(d) + 1) for d in used)
        tasks.append(gen_task(22, i, ["easy", "exam", "hard"][(i - 1) // 20], "s22-means",
            "Установите соответствие между примерами и средствами выразительности. Запишите пять цифр в порядке букв.<br><br>"
            + "<br>".join(letters[k] + ") " + e for k, e in enumerate(examples)),
            options, answer, "".join(f"<br>{letters[k]} — {answer[k]}: {d}" for k, d in enumerate(used))))
    return tasks

def gen_text2(num):
    """Задания 23–26 по тексту с пронумерованными предложениями."""
    tasks = []
    for i, x in enumerate(load("teksty2.json"), 1):
        body = "<br><br>" + " ".join(f"({k}){s}" for k, s in enumerate(x["sentences"], 1))
        tier = ["easy", "exam", "hard"][x["level"] - 1]
        if num in (23, 24):
            st = x[f"s{num}"]
            ask = ("Какие из высказываний соответствуют содержанию текста? Укажите номера." if num == 23
                   else "Какие из утверждений являются верными? Укажите номера.")
            items = [s for s, _ in st]
            answer = "".join(str(k) for k, (_, ok) in enumerate(st, 1) if ok)
            expl = "<br>Верно: " + " ".join(s for s, ok in st if ok)
        else:
            ask, items, answer = x[f"q{num}"], [], x[f"a{num}"]
            expl = "<br>Ответ: <b>" + answer + "</b>"
        tasks.append(gen_task(num, i, tier, f"s{num}-text", ask + body, items, answer, expl))
    return tasks

def hard_only(num, tasks):
    """Уровень не ниже экзаменационного: задания из лёгкого набора убираем."""
    if num in (1, 2, 3, 23, 24, 25, 26):  # текстов мало, их уровень единый
        for t in tasks:
            if t["tier"] == "easy":
                t["tier"] = "exam"
        return tasks
    return [t for t in tasks if t["tier"] != "easy"]

def main():
    out = ROOT / "data" / "tasks"
    out.mkdir(parents=True, exist_ok=True)
    for num, gen in ((1, lambda: gen_text(1)), (2, lambda: gen_text(2)), (3, lambda: gen_text(3)),
                     (4, gen4), (5, gen5), (6, gen6), (7, gen7), (8, gen8), (9, lambda: gen_rows(9, "korni.json")),
                     (10, lambda: gen_rows(10, "pristavki.json")),
                     (11, lambda: gen_rows(11, "suffiksy.json")),
                     (12, lambda: gen_rows(12, "glagoly.json")),
                     (13, gen13), (14, gen14), (15, gen15), (16, gen16),
                     (17, lambda: gen_marks(17, "obosoblenie.json")),
                     (18, lambda: gen_marks(18, "vvodnye.json")),
                     (19, lambda: gen_marks(19, "spp.json")),
                     (20, lambda: gen_marks(20, "mnogochlen.json")),
                     (21, gen21),
                     (22, gen22), (23, lambda: gen_text2(23)), (24, lambda: gen_text2(24)),
                     (25, lambda: gen_text2(25)), (26, lambda: gen_text2(26))):
        tasks = gen()
        tasks = hard_only(num, tasks)
        (out / f"{num}.json").write_text(
            json.dumps(tasks, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"task {num}: {len(tasks)}")

if __name__ == "__main__":
    main()
