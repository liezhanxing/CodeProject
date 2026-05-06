"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, X, Lightbulb } from "lucide-react";
import { submitAnswer, endPractice, generateAndStartPractice, type Question } from "@/lib/api";

const DIFFICULTY_STARS: Record<number, string> = {
  1: "⭐",
  2: "⭐⭐",
  3: "⭐⭐⭐",
  4: "⭐⭐⭐⭐",
  5: "⭐⭐⭐⭐⭐",
};

export default function PracticePage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const spaceId = params.spaceId as string;
  const subjectId = searchParams.get("subject_id") || "";
  const subjectName = searchParams.get("subject_name") || "数学";
  const grade = searchParams.get("grade") || localStorage.getItem("child_grade") || "小学";

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [correctAnswer, setCorrectAnswer] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [answers, setAnswers] = useState<{ qId: string; correct: boolean }[]>([]);
  const [childId, setChildId] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/");
      return;
    }
    if (!subjectId) {
      router.push(`/spaces/${spaceId}/subjects`);
      return;
    }

    // Extract child_id from token or defaults
    const storedChildId = localStorage.getItem("child_id") || "";
    setChildId(storedChildId);

    // Generate questions and start session
    generateAndStartPractice({
      child_id: storedChildId,
      subject_id: subjectId,
      subject_name: subjectName,
      grade_level: grade,
      count: 5,
    })
      .then((data) => {
        setSessionId(data.session_id);
        setQuestions(data.questions);
        setLoading(false);
      })
      .catch(() => {
        // Fallback: use local questions
        setQuestions([
          { id: "fb-1", content: "计算：1 + 1 = ？", answer: "2", difficulty: 1 },
          { id: "fb-2", content: "计算：2 × 3 = ？", answer: "6", difficulty: 1 },
          { id: "fb-3", content: "计算：10 - 5 = ？", answer: "5", difficulty: 1 },
        ]);
        setLoading(false);
      });
  }, [subjectId, subjectName, grade, spaceId, router]);

  const handleSubmit = useCallback(async () => {
    if (!userAnswer.trim() || submitting) return;
    setSubmitting(true);

    const q = questions[currentIndex];

    if (sessionId) {
      try {
        const result = await submitAnswer(sessionId, {
          question_id: q.id,
          child_answer: userAnswer.trim(),
        });
        setIsCorrect(result.is_correct);
        setCorrectAnswer(result.correct_answer);
        setExplanation(result.explanation);
      } catch {
        const correct = q.answer?.trim().toLowerCase() === userAnswer.trim().toLowerCase();
        setIsCorrect(correct);
        setCorrectAnswer(q.answer || null);
        setExplanation(q.explanation || null);
      }
    } else {
      const correct = q.answer?.trim().toLowerCase() === userAnswer.trim().toLowerCase();
      setIsCorrect(correct);
      setCorrectAnswer(q.answer || null);
      setExplanation(q.explanation || null);
    }

    setShowFeedback(true);
    setAnswers((prev) => [...prev, { qId: q.id, correct: isCorrect ?? false }]);
    setSubmitting(false);
  }, [userAnswer, submitting, sessionId, questions, currentIndex, isCorrect]);

  const handleNext = useCallback(() => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setUserAnswer("");
      setShowFeedback(false);
      setIsCorrect(null);
      setCorrectAnswer(null);
      setExplanation(null);
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      handleFinish();
    }
  }, [currentIndex, questions.length]);

  const handleFinish = async () => {
    if (sessionId) {
      try {
        await endPractice(sessionId);
      } catch {
        // Ignore
      }
    }
    const correctCount = answers.filter((a) => a.correct).length;
    const total = questions.length;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

    alert(`练习完成！\n\n答对：${correctCount}/${total}\n正确率：${pct}%`);
    router.push(`/spaces/${spaceId}`);
  };

  if (loading) return <div className="p-8 text-center text-gray-500">正在出题，请稍后...</div>;

  const question = questions[currentIndex];
  if (!question) return <div className="p-8 text-center text-gray-500">没有可用的题目</div>;

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => router.push(`/spaces/${spaceId}/subjects`)}
          className="p-2 hover:bg-gray-100 rounded-lg"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-bold text-gray-900">{subjectName} 练习</h1>
        <span className="ml-auto text-sm text-gray-500">
          {currentIndex + 1} / {questions.length}
        </span>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-200 rounded-full h-2 mb-6">
        <div
          className="bg-blue-600 h-2 rounded-full transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      {/* Question card */}
      <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="text-sm text-gray-500">难度</span>
          <span>{DIFFICULTY_STARS[question.difficulty] || "⭐"}</span>
        </div>

        <p className="text-lg text-gray-900 whitespace-pre-wrap mb-6 min-h-[3rem]">
          {question.content}
        </p>

        {!showFeedback && (
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              placeholder="输入你的答案..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg"
              autoFocus
            />
            <button
              onClick={handleSubmit}
              disabled={submitting || !userAnswer.trim()}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors font-medium"
            >
              提交
            </button>
          </div>
        )}

        {/* Feedback */}
        {showFeedback && (
          <div className="space-y-3">
            <div
              className={`flex items-center gap-2 p-3 rounded-lg ${
                isCorrect ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
              }`}
            >
              {isCorrect ? <Check size={20} /> : <X size={20} />}
              <span className="font-medium">
                {isCorrect ? "回答正确！太棒了！🎉" : "回答不对哦，再看看"}
              </span>
            </div>

            {!isCorrect && correctAnswer && (
              <div className="flex items-center gap-2 text-amber-600 bg-amber-50 p-3 rounded-lg">
                <Lightbulb size={18} />
                <span>正确答案：{correctAnswer}</span>
              </div>
            )}

            {explanation && (
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{explanation}</p>
              </div>
            )}

            <button
              onClick={handleNext}
              className="w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              {currentIndex < questions.length - 1 ? "下一题 →" : "完成练习 ✓"}
            </button>
          </div>
        )}
      </div>

      {/* Score summary */}
      {answers.length > 0 && (
        <div className="flex items-center justify-center gap-4 text-sm">
          <span className="text-gray-500">
            已答 {answers.length}/{questions.length} 题
          </span>
          <span className="text-green-600 font-medium">
            ✓ {answers.filter((a) => a.correct).length}
          </span>
          <span className="text-red-600 font-medium">
            ✗ {answers.filter((a) => !a.correct).length}
          </span>
        </div>
      )}
    </div>
  );
}
