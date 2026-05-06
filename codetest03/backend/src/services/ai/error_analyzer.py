"""Error analysis service: LLM-based error classification, explanation, and similar question generation."""

import json
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.error_record import ErrorRecord
from src.models.question import Question
from src.models.subject import Subject
from src.services.ai.llm_client import LLMClient
from src.services.ai.prompts.error_analysis import (
    ERROR_CLASSIFICATION_PROMPT,
    EXPLANATION_PROMPT,
    SIMILAR_QUESTION_PROMPT,
)


class ErrorAnalyzer:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.llm = LLMClient()

    async def analyze_error(self, record_id: UUID, grade_level: str = "小学") -> dict:
        """Full analysis pipeline: classify → explain → generate similar questions."""
        result = await self.db.execute(
            select(ErrorRecord, Question, Subject)
            .join(Question, ErrorRecord.question_id == Question.id)
            .join(Subject, Question.subject_id == Subject.id)
            .where(ErrorRecord.id == record_id)
        )
        row = result.one_or_none()
        if not row:
            raise ValueError(f"Error record {record_id} not found")

        error, question, subject = row

        # Step 1: Error classification
        classification = await self._classify_error(error, question, subject.name, grade_level)

        # Step 2: Save analysis to error record
        error.error_type = classification.get("error_type", "unknown")
        error.explanation = classification.get("explanation_for_child", "")
        await self.db.flush()

        # Step 3: Generate similar questions
        similar_qs = await self._generate_similar_questions(
            question, subject.name, grade_level, classification, count=3
        )

        return {
            "record_id": str(record_id),
            "classification": classification,
            "similar_questions": similar_qs,
        }

    async def generate_explanation(self, record_id: UUID, grade_level: str = "小学") -> str:
        """Generate a detailed, child-friendly explanation for a specific error."""
        result = await self.db.execute(
            select(ErrorRecord, Question, Subject)
            .join(Question, ErrorRecord.question_id == Question.id)
            .join(Subject, Question.subject_id == Subject.id)
            .where(ErrorRecord.id == record_id)
        )
        row = result.one_or_none()
        if not row:
            raise ValueError(f"Error record {record_id} not found")

        error, question, subject = row

        messages = [
            {"role": "system", "content": "你是一位耐心细致的老师，用孩子能理解的语言解释。"},
            {
                "role": "user",
                "content": EXPLANATION_PROMPT.format(
                    grade_level=grade_level,
                    subject=subject.name,
                    question_content=question.content,
                    child_answer=error.child_answer or "",
                    correct_answer=question.answer or "",
                ),
            },
        ]

        return await self.llm.chat_completion(messages, temperature=0.7)

    async def _classify_error(
        self, error: ErrorRecord, question: Question, subject_name: str, grade_level: str
    ) -> dict:
        prompt = ERROR_CLASSIFICATION_PROMPT.format(
            grade_level=grade_level,
            subject=subject_name,
            question_content=question.content,
            child_answer=error.child_answer or "",
            correct_answer=question.answer or "",
            knowledge_points="通用",
        )

        messages = [
            {"role": "system", "content": "你只输出JSON格式的分析结果，不要其他文字。"},
            {"role": "user", "content": prompt},
        ]

        try:
            return await self.llm.json_completion(messages, temperature=0.3)
        except Exception:
            return {
                "error_type": "unknown",
                "misconception": "无法确定",
                "explanation_for_child": "这道题做错了，请仔细看解题步骤。",
                "key_steps": [],
                "weak_knowledge_points": [],
                "hint_for_next_time": "仔细阅读题目，注意关键信息。",
            }

    async def _generate_similar_questions(
        self,
        question: Question,
        subject_name: str,
        grade_level: str,
        classification: dict,
        count: int = 3,
    ) -> list[dict]:
        prompt = SIMILAR_QUESTION_PROMPT.format(
            grade_level=grade_level,
            subject=subject_name,
            question_content=question.content,
            knowledge_points=", ".join(classification.get("weak_knowledge_points", [])) or "通用",
            error_analysis=classification.get("misconception", ""),
            count=count,
        )

        messages = [
            {"role": "system", "content": "你只输出JSON数组，不要其他文字。"},
            {"role": "user", "content": prompt},
        ]

        try:
            questions = await self.llm.json_completion(messages, temperature=0.5)
            if isinstance(questions, list):
                return questions
        except Exception:
            pass

        return []
