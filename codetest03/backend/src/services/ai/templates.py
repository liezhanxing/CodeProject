"""Question templates for template-based generation (no LLM needed)."""

import random
from uuid import UUID


# ── Arithmetic templates ──
# Each template defines: template string, variable pools, grade constraints

ARITHMETIC_TEMPLATES = [
    {
        "type": "arithmetic",
        "template": "{context}{a} {op} {b} = ？",
        "contexts": [
            "计算：",
            "小明算了一下，",
            "请算出：",
        ],
        "ops_by_grade": {
            "小学一年级": [("+", 1, 20), ("-", 1, 20)],
            "小学二年级": [("+", 1, 100), ("-", 1, 100)],
            "小学三年级": [("+", 1, 1000), ("-", 1, 1000), ("*", 2, 20)],
            "小学四年级": [("+", 1, 10000), ("-", 1, 10000), ("*", 2, 50), ("/", 2, 100)],
            "小学五年级": [("+", 1, 10000), ("-", 1, 10000), ("*", 2, 100), ("/", 2, 200)],
            "小学六年级": [("+", 1, 100000), ("-", 1, 100000), ("*", 2, 200), ("/", 2, 500)],
        },
    },
    {
        "type": "fill_blank",
        "template": "{context}{a} {op} (  ) = {result}，括号里应该填几？",
        "contexts": [
            "填空题：",
            "请在括号中填入正确的数字：",
        ],
        "ops_by_grade": {
            "小学一年级": [("+", 1, 20), ("-", 1, 20)],
            "小学二年级": [("+", 1, 100), ("-", 1, 100)],
            "小学三年级": [("+", 1, 1000), ("-", 1, 1000), ("*", 2, 20)],
            "小学四年级": [("*", 2, 50), ("/", 2, 100)],
            "小学五年级": [("*", 2, 100), ("/", 2, 200)],
            "小学六年级": [("*", 2, 200), ("/", 2, 500)],
        },
    },
]


def _random_int(min_val: int, max_val: int) -> int:
    return random.randint(min_val, max_val)


def _compute(a: int, b: int, op: str) -> int | None:
    if op == "+":
        return a + b
    if op == "-":
        return a - b
    if op == "*":
        return a * b
    if op == "/":
        if b == 0:
            return None
        result = a / b
        if result != int(result):
            return None
        return int(result)
    return None


def generate_arithmetic_question(
    grade_level: str,
    difficulty: int = 1,
    template_idx: int | None = None,
) -> dict | None:
    """Generate a math question from templates. Returns question dict or None."""
    tpl_idx = template_idx if template_idx is not None else random.randint(0, len(ARITHMETIC_TEMPLATES) - 1)
    tpl = ARITHMETIC_TEMPLATES[tpl_idx]

    ops = tpl["ops_by_grade"].get(grade_level)
    if ops is None:
        return None

    op_symbol, min_val, max_val = random.choice(ops)

    for _ in range(50):
        a = _random_int(min_val, max_val)
        b = _random_int(min_val, max_val)
        result = _compute(a, b, op_symbol)

        if result is None or result < 0:
            continue

        if tpl["type"] == "arithmetic":
            content = random.choice(tpl["contexts"]) + f"{a} {op_symbol} {b} = ？"
            answer = str(result)
        elif tpl["type"] == "fill_blank":
            # a op (x) = result → x = result - a (for +), etc.
            if op_symbol == "+":
                x = result - a
                op_display = "+"
            elif op_symbol == "-":
                x = a - result
                op_display = "-"
            elif op_symbol == "*":
                if a == 0:
                    continue
                x = result // a
                op_display = "×"
            elif op_symbol == "/":
                if a == 0:
                    continue
                x = result // a
                op_display = "÷"
            else:
                continue

            if x < 0:
                continue

            content = random.choice(tpl["contexts"]) + f"{a} {op_display} (  ) = {result}，括号里应该填几？"
            answer = str(x)
        else:
            continue

        return {
            "content": content,
            "answer": answer,
            "explanation": f"{a} {op_symbol} {b} = {result}",
            "difficulty": difficulty,
            "question_type": tpl["type"],
            "source": "template",
        }

    return None


def generate_questions_from_templates(
    count: int,
    grade_level: str,
    difficulty: int = 1,
) -> list[dict]:
    """Generate `count` questions using templates."""
    questions = []
    seen_answers = set()

    for _ in range(count * 3):
        if len(questions) >= count:
            break
        q = generate_arithmetic_question(grade_level, difficulty)
        if q and q["answer"] not in seen_answers:
            seen_answers.add(q["answer"])
            questions.append(q)

    return questions
