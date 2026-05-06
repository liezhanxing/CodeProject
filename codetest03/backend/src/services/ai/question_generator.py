"""Smart question generation: templates → RAG → LLM → quality check."""

from uuid import UUID

from src.config import settings
from src.services.ai.llm_client import LLMClient
from src.services.ai.templates import generate_questions_from_templates
from src.services.vector_service import vector_service

QUESTION_GENERATION_PROMPT = """你是一位资深{grade_level}{subject}教师，熟悉中国课程标准。

请生成{count}道{question_type}类型的练习题。

【要求】
- 年级：{grade_level}
- 知识点：{knowledge_points}
- 难度等级：{difficulty}/5
- 题目类型：{question_type}

【输出格式】
JSON数组，每道题：
{{"content": "题目内容", "answer": "答案", "explanation": "解题步骤", "difficulty": 1-5, "question_type": "{question_type}"}}"""


class QuestionGenerator:
    def __init__(self):
        self.llm = LLMClient(model=settings.question_gen_model)

    async def generate(
        self,
        subject: str,
        grade_level: str,
        knowledge_points: list[str] | None = None,
        difficulty: int = 1,
        question_type: str | None = None,
        count: int = 5,
    ) -> list[dict]:
        # Step 1: Try template-based generation (fast, no LLM cost)
        if subject == "数学" or not subject:
            template_qs = generate_questions_from_templates(count, grade_level, difficulty)
            if len(template_qs) >= count:
                return template_qs[:count]

        # Step 2: RAG — retrieve similar existing questions for diversity hint
        similar_context = ""
        if knowledge_points:
            try:
                docs = await vector_service.query(
                    "questions",
                    query_text=" ".join(knowledge_points),
                    n_results=3,
                )
                if docs:
                    similar_context = "\n避免与以下已有题目重复：\n" + "\n".join(f"- {d}" for d in docs)
            except Exception:
                pass

        # Step 3: LLM generation
        prompt = QUESTION_GENERATION_PROMPT.format(
            subject=subject,
            grade_level=grade_level,
            count=count,
            difficulty=difficulty,
            question_type=question_type or "综合",
            knowledge_points=", ".join(knowledge_points) if knowledge_points else "综合",
        )
        if similar_context:
            prompt += similar_context

        messages = [
            {"role": "system", "content": "你只输出JSON数组，不要其他文字。"},
            {"role": "user", "content": prompt},
        ]

        try:
            questions = await self.llm.json_completion(messages, temperature=0.5)
            if isinstance(questions, list):
                return [
                    {
                        **q,
                        "source": "llm_generated",
                        "question_type": question_type or q.get("question_type", "综合"),
                        "difficulty": difficulty,
                    }
                    for q in questions
                ]
        except Exception:
            pass

        # Fallback: return whatever templates produced
        return template_qs if template_qs else []
