"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { fetchDueReviews, submitReview, analyzeError, type ErrorRecord } from "@/lib/api";
import { ArrowLeft, Check, X, BookOpen, Sparkles } from "lucide-react";

export default function ErrorReviewPage() {
  const params = useParams();
  const router = useRouter();
  const spaceId = params.spaceId as string;
  const childId = localStorage.getItem("child_id") || "";

  const [reviews, setReviews] = useState<ErrorRecord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [results, setResults] = useState<{ correct: number; wrong: number }>({
    correct: 0,
    wrong: 0,
  });

  useEffect(() => {
    if (!childId) {
      setLoading(false);
      return;
    }
    fetchDueReviews(childId)
      .then((data) => {
        setReviews(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [childId]);

  const handleResult = useCallback(
    async (isCorrect: boolean) => {
      const record = reviews[currentIndex];
      if (!record) return;

      try {
        await submitReview(record.id, isCorrect);
        setResults((prev) => ({
          correct: prev.correct + (isCorrect ? 1 : 0),
          wrong: prev.wrong + (isCorrect ? 0 : 1),
        }));
      } catch {
        // Continue anyway
      }

      if (currentIndex < reviews.length - 1) {
        setCurrentIndex((i) => i + 1);
        setShowAnswer(false);
        setExplanation(null);
      } else {
        // Review complete
        const total = reviews.length;
        alert(
          `复习完成！\n\n答对：${results.correct + (isCorrect ? 1 : 0)}/${total}\n正确率：${Math.round(((results.correct + (isCorrect ? 1 : 0)) / total) * 100)}%`
        );
        router.push(`/spaces/${spaceId}/error-book`);
      }
    },
    [currentIndex, reviews, results, spaceId, router]
  );

  const handleAnalyze = async () => {
    const record = reviews[currentIndex];
    if (!record) return;

    setAnalyzing(true);
    try {
      const result = await analyzeError(record.id);
      setExplanation(result.classification?.explanation_for_child || null);
    } catch {
      // Silently fail
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) return <div className="p-8 text-gray-500">加载中...</div>;

  if (reviews.length === 0) {
    return (
      <div className="max-w-2xl mx-auto text-center py-16">
        <div className="text-5xl mb-4">🎉</div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">今天没有需要复习的错题</h1>
        <p className="text-gray-500 mb-6">去做些练习吧，答错的题目会自动出现在这里</p>
        <button
          onClick={() => router.push(`/spaces/${spaceId}`)}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700"
        >
          返回学习空间
        </button>
      </div>
    );
  }

  const record = reviews[currentIndex];

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={() => router.push(`/spaces/${spaceId}/error-book`)}
          className="p-2 hover:bg-gray-100 rounded-lg"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-bold text-gray-900">错题复习</h1>
        <span className="ml-auto text-sm text-gray-500">
          {currentIndex + 1} / {reviews.length}
        </span>
      </div>

      {/* Progress */}
      <div className="w-full bg-gray-200 rounded-full h-2 mb-6">
        <div
          className="bg-orange-500 h-2 rounded-full transition-all duration-300"
          style={{ width: `${((currentIndex + 1) / reviews.length) * 100}%` }}
        />
      </div>

      {/* Question card */}
      <div className="bg-white rounded-2xl shadow-lg p-6 mb-4">
        <h3 className="text-lg text-gray-900 whitespace-pre-wrap mb-4">
          {record.question?.content || "题目加载中..."}
        </h3>

        {!showAnswer ? (
          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <p className="text-sm text-gray-500 mb-1">你的答案</p>
              <p className="text-gray-900">{record.child_answer || "未作答"}</p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowAnswer(true)}
                className="flex-1 bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 font-medium"
              >
                查看答案
              </button>
              <button
                onClick={handleAnalyze}
                disabled={analyzing}
                className="flex items-center gap-1 px-4 py-2.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
              >
                <Sparkles size={16} />
                {analyzing ? "分析中..." : "AI讲解"}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Comparison */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-red-50 p-3 rounded-lg">
                <p className="text-xs text-red-500 mb-1">你的答案</p>
                <p className="text-red-700 font-medium">{record.child_answer || "未作答"}</p>
              </div>
              <div className="bg-green-50 p-3 rounded-lg">
                <p className="text-xs text-green-500 mb-1">正确答案</p>
                <p className="text-green-700 font-medium">{record.correct_answer || "暂无"}</p>
              </div>
            </div>

            {/* Explanation */}
            {explanation && (
              <div className="bg-blue-50 p-3 rounded-lg">
                <h4 className="text-sm font-medium text-blue-600 mb-1 flex items-center gap-1">
                  <BookOpen size={14} /> 老师讲解
                </h4>
                <p className="text-blue-800 whitespace-pre-wrap text-sm">{explanation}</p>
              </div>
            )}

            {/* Review buttons */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => handleResult(false)}
                className="flex-1 flex items-center justify-center gap-2 bg-red-600 text-white py-2.5 rounded-lg hover:bg-red-700 font-medium"
              >
                <X size={18} /> 还是不会
              </button>
              <button
                onClick={() => handleResult(true)}
                className="flex-1 flex items-center justify-center gap-2 bg-green-600 text-white py-2.5 rounded-lg hover:bg-green-700 font-medium"
              >
                <Check size={18} /> 已经掌握了
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="flex items-center justify-center gap-4 text-sm">
        <span className="text-gray-500">
          已复习 {currentIndex}/{reviews.length}
        </span>
        <span className="text-green-600 font-medium">✓ {results.correct}</span>
        <span className="text-red-600 font-medium">✗ {results.wrong}</span>
      </div>
    </div>
  );
}
