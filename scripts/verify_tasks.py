# -*- coding: utf-8 -*-
"""Независимая проверка сгенерированных заданий: ответы пересчитываются
из исходных словников, а не берутся из самих заданий."""
import re
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOWELS = "аеёиоуыэюя"

def load(p):
    return json.loads((ROOT / p).read_text(encoding="utf-8"))

def yo(word):
    return word.replace("ё", "е").replace("Ё", "Е")

def true_pos(word):
    for i, ch in enumerate(word):
        if ch.lower() in VOWELS and ch.isupper():
            return i
    return None

def shown_pos(word):
    for i, ch in enumerate(word):
        if ch.lower() in VOWELS and ch.isupper():
            return i
    return None

def check4():
    slovnik = {yo(w.lower()): yo(w) for w, g in load("data/source/slovnik.json")}
    tasks = load("data/tasks/4.json")
    errors = 0
    for t in tasks:
        correct = []
        for i, it in enumerate(t["items"]):
            if "ё" in it["word"].lower():
                print("Ё ПОДСКАЗЫВАЕТ ОТВЕТ:", t["id"], it["word"]); errors += 1
            base = slovnik.get(yo(it["word"].lower()))
            if base is None:
                print("НЕТ В СЛОВНИКЕ:", t["id"], it["word"]); errors += 1; continue
            if shown_pos(it["word"]) == true_pos(base):
                correct.append(str(i + 1))
            if it["correct"] != (shown_pos(it["word"]) == true_pos(base)):
                print("ФЛАГ НЕ СОВПАЛ:", t["id"], it["word"]); errors += 1
        if "".join(correct) != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], "".join(correct), "!=", t["answer"]); errors += 1
    print(f"Задание 4: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check5():
    templates = load("data/source/paronimy.json")
    by_wrong = {}
    for t in templates:
        by_wrong.setdefault(t["wrong"], []).append(t)
    tasks = load("data/tasks/5.json")
    errors = 0
    for t in tasks:
        bad_items = [it for it in t["items"] if "<b>" + t["answer"] + "</b>" not in it["text"]]
        wrong_words = []
        pairs = []
        for it in t["items"]:
            w = it["text"].split("<b>")[1].split("</b>")[0]
            cands = [tp for tp in by_wrong.get(w, []) if tp["text"].replace("___", "<b>" + w + "</b>") == it["text"]]
            pairs += [tp["pair"] for tp in templates
                      if it["text"] in (tp["text"].replace("___", "<b>" + tp[k] + "</b>") for k in ("correct", "wrong"))][:1]
            if cands:
                wrong_words.append((w, cands[0]["correct"]))
        if len(set(pairs)) != 5:
            print("ПОВТОР ПАРЫ:", t["id"], pairs); errors += 1
        if len(wrong_words) != 1:
            print("НЕ РОВНО ОДНО НЕВЕРНОЕ СЛОВО:", t["id"], wrong_words); errors += 1; continue
        if wrong_words[0][1] != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], wrong_words[0][1], "!=", t["answer"]); errors += 1
    print(f"Задание 5: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check_rows(num, source):
    words = load("data/source/" + source)
    by_gap = {w["word"][:w["word"].index("[")] + ".." + w["word"][w["word"].index("]") + 1:]: w["word"][w["word"].index("[") + 1] for w in words}
    tasks = load(f"data/tasks/{num}.json")
    errors = 0
    for t in tasks:
        good = "".join(str(i + 1) for i, it in enumerate(t["items"])
                       if len({by_gap[x] for x in it["text"].split(", ")}) == 1)
        if good != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], good, "!=", t["answer"]); errors += 1
    print(f"Задание {num}: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check13():
    data = {s["text"]: s["together"] for s in load("data/source/ne.json")}
    tasks = load("data/tasks/13.json")
    errors = 0
    for t in tasks:
        want = "СЛИТНО" in t["prompt"]
        got = "".join(str(i + 1) for i, it in enumerate(t["items"])
                      if data[it["text"].replace("<b>", "").replace("</b>", "")] == want)
        if got != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], got, "!=", t["answer"]); errors += 1
    print(f"Задание 13: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check14():
    data = {s["text"]: s["mode"] for s in load("data/source/slitno.json")}
    names = {"СЛИТНО": "together", "РАЗДЕЛЬНО": "separate", "ЧЕРЕЗ ДЕФИС": "hyphen"}
    tasks = load("data/tasks/14.json")
    errors = 0
    for t in tasks:
        want = next(v for k, v in names.items() if "пишутся " + k in t["prompt"])
        got = ""
        for i, it in enumerate(t["items"]):
            modes = [m for text, m in data.items() if text in it["text"]]
            if len(modes) != 2:
                print("НЕ РАЗОБРАН РЯД:", t["id"], it["text"]); errors += 1
            if modes == [want, want]:
                got += str(i + 1)
        if got != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], got, "!=", t["answer"]); errors += 1
    print(f"Задание 14: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check15():
    data = {re.sub(r"\[н+\]", "(..)", s["text"]): s["n"] for s in load("data/source/nn.json")}
    tasks = load("data/tasks/15.json")
    errors = 0
    for t in tasks:
        want = 2 if t["prompt"].endswith("НН.") else 1
        got = "".join(str(i + 1) for i, it in enumerate(t["items"]) if data[it["text"]] == want)
        if got != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], got, "!=", t["answer"]); errors += 1
    print(f"Задание 15: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check16():
    data = {s["text"].replace(",", ""): s["text"].count(",") for s in load("data/source/zapyatye16.json")}
    tasks = load("data/tasks/16.json")
    errors = 0
    for t in tasks:
        got = "".join(str(i + 1) for i, it in enumerate(t["items"]) if data[it["text"]] == 1)
        if got != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], got, "!=", t["answer"]); errors += 1
    print(f"Задание 16: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check_marks(num, source):
    data = [s["text"] for s in load("data/source/" + source)]
    tasks = load(f"data/tasks/{num}.json")
    errors = 0
    for t, text in ((t, data[int(t["id"].split("-")[1]) - 1]) for t in tasks):
        marks = re.findall("[,^]", text)
        want = "".join(str(i) for i, m in enumerate(marks, 1) if m == ",")
        if want != t["answer"] or len(marks) > 9:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], want, "!=", t["answer"]); errors += 1
    print(f"Задание {num}: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check21():
    data = {s["text"]: s["rule"] for s in load("data/source/analiz21.json")}
    tasks = load("data/tasks/21.json")
    errors = 0
    for t in tasks:
        if not t["items"]:
            continue  # связный текст: ответ размечен вручную
        rules = [data[it["text"]] for it in t["items"]]
        groups = [r for r in set(rules) if rules.count(r) > 1]
        got = "".join(str(i + 1) for i, r in enumerate(rules) if groups == [r])
        if len(groups) != 1 or got != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], got, "!=", t["answer"]); errors += 1
    print(f"Задание 21: {len(tasks)} заданий, ошибок: {errors}")
    return errors

def check678():
    errors = 0
    six = {s["text"]: s["extra"] for s in load("data/source/pleonazm.json")}
    zam = {s["text"]: s["answers"] for s in load("data/source/zamena.json")}
    for t in load("data/tasks/6.json"):
        body = t["prompt"].split("<br><br>")[1]
        if body in zam:
            if [t["answer"]] + t.get("accept", []) != zam[body]:
                print("ОШИБКА:", t["id"]); errors += 1
            continue
        text = t["prompt"].split("<br><br>")[1]
        if six[text] != t["answer"] or t["answer"].lower() not in text.lower():
            print("ОШИБКА:", t["id"]); errors += 1
    seven = load("data/source/formy.json")
    for t in load("data/tasks/7.json"):
        found = [s["fix"] for it in t["items"] for s in seven
                 if s["fix"] and s["text"].replace("{", "<b>").replace("}", "</b>") == it["text"]]
        if found != [t["answer"]]:
            print("ОШИБКА:", t["id"], found); errors += 1
    eight = load("data/source/sintaksis.json")
    for t in load("data/tasks/8.json"):
        types = [line[3:] for line in t["prompt"].split("<br><br>")[1].split("<br>")]
        want = ""
        for name in types:
            want += "".join(str(i + 1) for i, it in enumerate(t["items"]) if it["text"] in eight["errors"][name])
        if want != t["answer"] or len(want) != 5:
            print("ОШИБКА:", t["id"], want); errors += 1
    print(f"Задания 6-8, ошибок: {errors}")
    return errors

def check123():
    data = load("data/source/teksty.json")
    errors = 0
    for num, key in ((1, "answers"), (2, "words"), (3, "styles")):
        tasks = load(f"data/tasks/{num}.json")
        for t, x in ((t, data[int(t["id"].split("-")[1]) - 1]) for t in tasks):
            if num == 1:
                ok = [t["answer"]] + t["accept"] == x[key]
            else:
                ok = t["answer"] == "".join(str(k) for k, (_, c) in enumerate(x[key], 1) if c)
            if not ok or x["text"] not in t["prompt"]:
                print("ОШИБКА:", t["id"]); errors += 1
    print(f"Задания 1-3, ошибок: {errors}")
    return errors

def check22_26():
    errors = 0
    means = load("data/source/sredstva.json")
    for t in load("data/tasks/22.json"):
        ex = [line[3:] for line in t["prompt"].split("<br><br>")[1].split("<br>")]
        want = "".join(str(i + 1) for e in ex for i, it in enumerate(t["items"]) if e in means[it["text"]])
        if want != t["answer"] or len(want) != 5:
            print("ОШИБКА:", t["id"]); errors += 1
    data = load("data/source/teksty2.json")
    for num in (23, 24, 25, 26):
        for t, x in ((t, data[int(t["id"].split("-")[1]) - 1]) for t in load(f"data/tasks/{num}.json")):
            if num < 25:
                want = "".join(str(k) for k, (_, ok) in enumerate(x[f"s{num}"], 1) if ok)
            else:
                want = x[f"a{num}"]
            bad = want != t["answer"]
            if num == 25:
                bad = bad or want not in " ".join(x["sentences"])
            if num == 26:
                bad = bad or any(int(c) > len(x["sentences"]) for c in want)
            if bad:
                print("ОШИБКА:", t["id"]); errors += 1
    print(f"Задания 22-26, ошибок: {errors}")
    return errors

if __name__ == "__main__":
    e = check4() + check5() + check_rows(9, "korni.json") + check_rows(10, "pristavki.json") + check_rows(11, "suffiksy.json") + check_rows(12, "glagoly.json") + check13() + check14() + check15() + check16() + check_marks(17, "obosoblenie.json") + check_marks(18, "vvodnye.json") + check_marks(19, "spp.json") + check_marks(20, "mnogochlen.json") + check21() + check678() + check123() + check22_26()
    print("ИТОГ:", "ОШИБКИ ЕСТЬ" if e else "ВСЕ ОТВЕТЫ ПОДТВЕРЖДЕНЫ")
