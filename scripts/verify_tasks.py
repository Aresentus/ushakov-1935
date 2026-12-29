# -*- coding: utf-8 -*-
"""Независимая проверка сгенерированных заданий: ответы пересчитываются
из исходных словников, а не берутся из самих заданий."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOWELS = "аеёиоуыэюя"

def load(p):
    return json.loads((ROOT / p).read_text(encoding="utf-8"))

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
    slovnik = {w.lower(): w for w, g in load("data/source/slovnik.json")}
    tasks = load("data/tasks/4.json")
    errors = 0
    for t in tasks:
        correct = []
        for i, it in enumerate(t["items"]):
            base = slovnik.get(it["word"].lower())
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
        for it in t["items"]:
            w = it["text"].split("<b>")[1].split("</b>")[0]
            cands = [tp for tp in by_wrong.get(w, []) if tp["text"].replace("___", "<b>" + w + "</b>") == it["text"]]
            if cands:
                wrong_words.append((w, cands[0]["correct"]))
        if len(wrong_words) != 1:
            print("НЕ РОВНО ОДНО НЕВЕРНОЕ СЛОВО:", t["id"], wrong_words); errors += 1; continue
        if wrong_words[0][1] != t["answer"]:
            print("ОТВЕТ НЕ СОВПАЛ:", t["id"], wrong_words[0][1], "!=", t["answer"]); errors += 1
    print(f"Задание 5: {len(tasks)} заданий, ошибок: {errors}")
    return errors

if __name__ == "__main__":
    e = check4() + check5()
    print("ИТОГ:", "ОШИБКИ ЕСТЬ" if e else "ВСЕ ОТВЕТЫ ПОДТВЕРЖДЕНЫ")
