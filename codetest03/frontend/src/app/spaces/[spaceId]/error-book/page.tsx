"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  fetchErrorBook,
  fetchErrorAnalysis,
  fetchReviewSummary,
  fetchDueReviews,
  submitReview,
  analyzeError,
  getErrorImage,
  type ErrorRecord,
  type ReviewSummary,
} from "@/lib/api";
import { Check, X, BookOpen, Clock, AlertCircle, Sparkles, Camera, Maximize2 } from "lucide-react";
import { PhotoUploadDialog } from "@/components/PhotoUploadDialog";

const ERROR_TYPE_LABELS: Record<string, string> = {
  概念理解错误: "概念理解",
  计算错误: "计算错误",
  粗心: "粗心大意",
  审题不清: "审题不清",
  方法错误: "方法错误",
  时间不够: "时间不够",
  unknown: "未分类",
};

const MASTERY_COLORS: Record<string, string> = {
  unmastered: "bg-red-100 text-red-700",
  reviewing: "bg-yellow-100 text-yellow-700",
  mastered: "bg-green-100 text-green-700",
};

const MASTERY_LABELS: Record<string, string> = {
  unmastered: "未掌握",
  reviewing: "复习中",
  mastered: "已掌握",
};

export default function ErrorBookPage() {
  const params = useParams();
  const router = useRouter();
  const spaceId = params.spaceId as string;
  const childId = localStorage.getItem("child_id") || "";

  const [errors, setErrors] = useState<ErrorRecord[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>({
    total_errors: 0,
    due_today: 0,
    due_this_week: 0,
    mastered: 0,
    unmastered: 0,
  });
  const [dueReviews, setDueReviews] = useState<ErrorRecord[]>([]);
  const [analysis, setAnalysis] = useState<{ by_type: Record<string, number> }>({ by_type: {} });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "review" | "analysis">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<Record<string, any>>({});
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  useEffect(() => {
    if (!childId) {
      setLoading(false);
      return;
    }

    Promise.all([
      fetchErrorBook(childId),
      fetchReviewSummary(childId),
      fetchDueReviews(childId),
      fetchErrorAnalysis(childId),
    ]).then(([errs, sum, due, ana]) => {
      setErrors(errs);
      setSummary(sum);
      setDueReviews(due);
      setAnalysis(ana);
      setLoading(false);
    });
  }, [childId]);

  const handleReview = async (recordId: string, isCorrect: boolean) => {
    try {
      const result = await submitReview(recordId, isCorrect);
      // Update local state
      setErrors((prev) =>
        prev.map((e) =>
          e.id === recordId
            ? { ...e, mastery_status: result.mastery_status, review_count: result.review_count }
            : e
        )
      );
      setDueReviews((prev) => prev.filter((e) => e.id !== recordId));
      if (isCorrect) {
        // Refresh summary
        const sum = await fetchReviewSummary(childId);
        setSummary(sum);
      }
    } catch {
      alert("提交失败，请重试");
    }
  };

  const handleAnalyze = async (recordId: string) => {
    setAnalyzingId(recordId);
    try {
      const result = await analyzeError(recordId);
      setAnalysisResult((prev) => ({ ...prev, [recordId]: result }));
      // Refresh error list to get updated explanation
      const errs = await fetchErrorBook(childId);
      setErrors(errs);
    } catch {
      alert("分析失败，请重试");
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleUploadSuccess = async () => {
    setShowUploadDialog(false);
    if (childId) {
      const [errs, sum, due] = await Promise.all([
        fetchErrorBook(childId),
        fetchReviewSummary(childId),
        fetchDueReviews(childId),
      ]);
      setErrors(errs);
      setSummary(sum);
      setDueReviews(due);
    }
  };

  const filteredErrors =
    activeTab === "all"
      ? errors
      : activeTab === "review"
        ? dueReviews
        : errors;

  if (loading) return <div className="p-8 text-gray-500">加载中...</div>;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">错题本</h1>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">总错题</p>
          <p className="text-2xl font-bold">{summary.total_errors}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500 flex items-center gap-1">
            <Clock size={14} /> 今日待复习
          </p>
          <p className="text-2xl font-bold text-orange-600">{summary.due_today}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">本周待复习</p>
          <p className="text-2xl font-bold">{summary.due_this_week}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">已掌握</p>
          <p className="text-2xl font-bold text-green-600">{summary.mastered}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        {[
          { key: "all" as const, label: "全部错题", count: errors.length },
          { key: "review" as const, label: "待复习", count: dueReviews.length },
          { key: "analysis" as const, label: "错误分析", count: Object.keys(analysis.by_type).length },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}

        {/* Upload + Start review buttons */}
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => setShowUploadDialog(true)}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium flex items-center gap-1"
          >
            <Camera size={14} /> 拍照上传
          </button>
          {summary.due_today > 0 && (
            <button
              onClick={() => router.push(`/spaces/${spaceId}/error-book/review`)}
              className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 text-sm font-medium flex items-center gap-1"
            >
              <Clock size={14} /> 开始复习 ({summary.due_today}题)
            </button>
          )}
        </div>
      </div>

      {/* Analysis tab */}
      {activeTab === "analysis" && (
        <div className="bg-white rounded-xl shadow p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">错误类型分布</h2>
          {Object.keys(analysis.by_type).length === 0 ? (
            <p className="text-gray-400">暂无分析数据，请先对错题进行分析</p>
          ) : (
            <div className="space-y-2">
              {Object.entries(analysis.by_type).map(([type, count]) => (
                <div key={type} className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 w-24">
                    {ERROR_TYPE_LABELS[type] || type}
                  </span>
                  <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                    <div
                      className="bg-blue-500 h-full rounded-full"
                      style={{
                        width: `${(count / (summary.total_errors || 1)) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-sm text-gray-500 w-8">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Error list */}
      <div className="space-y-3">
        {filteredErrors.length === 0 ? (
          <div className="bg-white rounded-xl shadow p-8 text-center">
            <div className="text-5xl mb-4">
              {activeTab === "review" ? "🎉" : "📝"}
            </div>
            <p className="text-gray-500 mb-2">
              {activeTab === "review"
                ? "今天没有需要复习的错题"
                : "错题本还是空的"}
            </p>
            <p className="text-sm text-gray-400">
              {activeTab === "review"
                ? "去做些练习吧，答错的题目会自动出现在这里"
                : "做练习时答错的题目会自动收集，也可以拍照上传"}
            </p>
          </div>
        ) : (
          filteredErrors.map((error) => (
            <div
              key={error.id}
              className="bg-white rounded-xl shadow overflow-hidden"
            >
              <div
                className="p-4 cursor-pointer hover:bg-gray-50 flex items-start justify-between"
                onClick={() =>
                  setExpandedId(expandedId === error.id ? null : error.id)
                }
              >
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900 line-clamp-2">
                    {error.question?.content
                      ? error.question.content
                      : error.image_path
                        ? "📷 拍照上传的错题"
                        : "题目加载中..."}
                  </p>
                  <div className="flex items-center gap-3 mt-2">
                    {error.error_type && (
                      <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                        {ERROR_TYPE_LABELS[error.error_type] || error.error_type}
                      </span>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        MASTERY_COLORS[error.mastery_status] || "bg-gray-100"
                      }`}
                    >
                      {MASTERY_LABELS[error.mastery_status] || error.mastery_status}
                    </span>
                    {error.review_count > 0 && (
                      <span className="text-xs text-gray-400">
                        已复习 {error.review_count} 次
                      </span>
                    )}
                  </div>
                </div>
                <button className="ml-4 text-gray-400 hover:text-gray-600">
                  {expandedId === error.id ? "收起" : "展开"}
                </button>
              </div>

              {/* Expanded content */}
              {expandedId === error.id && (
                <div className="border-t border-gray-100 p-4 space-y-4">
                  {/* Uploaded image */}
                  {error.image_path && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-1">题目照片</h4>
                      <div className="relative group cursor-pointer" onClick={() => setFullscreenImage(getErrorImage(error.id))}>
                        <img
                          src={getErrorImage(error.id)}
                          alt="题目照片"
                          className="max-w-full h-auto max-h-[400px] object-contain rounded-lg border border-gray-200 bg-gray-50"
                        />
                        <div className="absolute top-2 right-2 p-1.5 bg-black/50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                          <Maximize2 size={16} className="text-white" />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Original question */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-1">题目</h4>
                    <p className="text-gray-900 whitespace-pre-wrap">
                      {error.question?.content || (error.error_context as any)?.original_image_text || "暂无题目"}
                    </p>
                  </div>

                  {/* Answers comparison */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-red-50 p-3 rounded-lg">
                      <h4 className="text-sm font-medium text-red-600 mb-1">你的答案</h4>
                      <p className="text-red-700">{error.child_answer || "未作答"}</p>
                    </div>
                    <div className="bg-green-50 p-3 rounded-lg">
                      <h4 className="text-sm font-medium text-green-600 mb-1">正确答案</h4>
                      <p className="text-green-700">{error.correct_answer || "暂无"}</p>
                    </div>
                  </div>

                  {/* AI Explanation */}
                  {error.explanation && (
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <h4 className="text-sm font-medium text-blue-600 mb-1 flex items-center gap-1">
                        <BookOpen size={14} /> 老师讲解
                      </h4>
                      <p className="text-blue-800 whitespace-pre-wrap text-sm">
                        {error.explanation}
                      </p>
                    </div>
                  )}

                  {/* Analysis result */}
                  {analysisResult[error.id] && (
                    <div className="bg-purple-50 p-3 rounded-lg">
                      <h4 className="text-sm font-medium text-purple-600 mb-1 flex items-center gap-1">
                        <Sparkles size={14} /> AI分析
                      </h4>
                      <p className="text-purple-800 text-sm whitespace-pre-wrap">
                        {analysisResult[error.id]?.classification?.misconception || ""}
                      </p>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-2">
                    {!error.explanation && (
                      <button
                        onClick={() => handleAnalyze(error.id)}
                        disabled={analyzingId === error.id}
                        className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm"
                      >
                        <Sparkles size={14} />
                        {analyzingId === error.id ? "分析中..." : "AI分析"}
                      </button>
                    )}

                    {/* Review buttons for due reviews */}
                    {activeTab === "review" && (
                      <>
                        <button
                          onClick={() => handleReview(error.id, true)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
                        >
                          <Check size={14} /> 答对了
                        </button>
                        <button
                          onClick={() => handleReview(error.id, false)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
                        >
                          <X size={14} /> 还是不会
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Upload dialog */}
      {showUploadDialog && childId && (
        <PhotoUploadDialog
          childId={childId}
          onClose={() => setShowUploadDialog(false)}
          onSuccess={handleUploadSuccess}
        />
      )}

      {/* Fullscreen image overlay */}
      {fullscreenImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
          onClick={() => setFullscreenImage(null)}
        >
          <button
            className="absolute top-4 right-4 p-2 text-white/80 hover:text-white"
            onClick={() => setFullscreenImage(null)}
          >
            <X size={28} />
          </button>
          <img
            src={fullscreenImage}
            alt="题目大图"
            className="max-w-[95vw] max-h-[90vh] object-contain rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
