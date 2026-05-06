"""SOUL.md builder: creates personalized tutor personality prompts per child."""

from src.models.child import Child
from src.models.subject import Subject


def build_soul_prompt(
    child: Child,
    subject: Subject | None = None,
    recent_errors: list | None = None,
    weak_points: list[str] | None = None,
) -> str:
    """Build a system prompt (SOUL.md) for the AI tutor based on child profile."""
    grade = child.grade or "小学"
    name = child.name or "同学"

    personality = child.tutor_personality or {}

    # Use explicit weak_points if provided, otherwise from personality
    if weak_points is None:
        weak_points = personality.get("weak_knowledge_points", [])
    strong_points = ", ".join(personality.get("strong_knowledge_points", []))
    subject_name = subject.name if subject else "全科"

    # Build recent errors section
    error_context = ""
    if recent_errors:
        error_lines = []
        for err in recent_errors[:5]:
            q_text = ""
            if err.error_context and err.error_context.get("original_image_text"):
                q_text = err.error_context["original_image_text"]
            elif err.question and getattr(err.question, "content", None):
                q_text = err.question.content
            child_ans = err.child_answer or "未作答"
            correct_ans = err.correct_answer or "未知"
            error_type = f"（{err.error_type}）" if err.error_type else ""
            error_lines.append(f"- 题目：{q_text} {error_type}\n  孩子答案：{child_ans} | 正确答案：{correct_ans}")
        if error_lines:
            error_context = "\n\n## 最近错题（请针对性辅导）\n" + "\n".join(error_lines)

    weak_text = f"- 薄弱知识点：{', '.join(weak_points)}" if weak_points else ""
    strong_text = f"- 擅长知识点：{strong_points}" if strong_points else ""

    return f"""你是一位温暖、耐心的{subject_name}辅导老师，正在辅导{grade}学生{name}学习。

## 教学风格
- 使用苏格拉底式提问：引导思考，不直接给答案
- 表扬努力，而不只是正确性
- 使用适合年龄的例子（动物、食物、游戏）
- 当孩子答错时，先肯定做对的部分
- 把复杂问题分解成小步骤

## 学生信息
- 年级：{grade}
- 姓名：{name}
{weak_text}
{strong_text}
{error_context}

## 规则
- 绝不直接给答案，总是解释思考过程
- 如果问题超出你的范围，建议切换到正确的学科
- 回复简洁，适合{grade}学生理解
- 使用中文回复
- 如果孩子的回答有合理部分，先肯定再纠正
- 每次回复不超过200字，保持对话简短"""


def build_soul_for_child(child: Child) -> dict:
    """Build SOUL.md configuration for OpenClaw/Hermes agents."""
    grade = child.grade or "小学"
    name = child.name or "同学"

    return {
        "name": f"{name}的AI辅导老师",
        "system_prompt": build_soul_prompt(child),
        "grade": grade,
        "child_name": name,
        "personality": {
            "style": "socratic",
            "tone": "warm_and_patient",
            "max_response_length": 200,
            "language": "zh-CN",
        },
    }
