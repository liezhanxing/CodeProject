"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fetchProgress, type ProgressData, type MasteryEntry } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";

const PRIORITY_LABELS: Record<string, string> = {
  high: "需要加强",
  medium: "继续练习",
  low: "即将掌握",
};

const PRIORITY_COLORS: Record<string, string> = {
  high: "bg-red-100 text-red-700",
  medium: "bg-yellow-100 text-yellow-700",
  low: "bg-blue-100 text-blue-700",
};

const MASTERY_BAR_COLOR = (score: number): string => {
  if (score >= 0.95) return "bg-green-500";
  if (score >= 0.8) return "bg-green-400";
  if (score >= 0.5) return "bg-yellow-400";
  if (score >= 0.2) return "bg-orange-400";
  return "bg-red-400";
};

export default function ProgressPage() {
  const params = useParams();
  const spaceId = params.spaceId as string;
  const childId = localStorage.getItem("child_id") || "";
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!childId) {
      setLoading(false);
      return;
    }
    fetchProgress(childId)
      .then((data) => {
        setProgress(data);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, [childId]);

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-4">
        <p className="text-red-600 text-sm">加载失败：{error}</p>
      </div>
    );
  }

  if (loading) return <LoadingSpinner />;

  if (!progress) {
    return (
      <div className="p-8 text-center text-gray-500">
        暂无学习数据，请先做一些练习
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">学习进度</h1>

      {/* Stats overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">练习次数</p>
          <p className="text-2xl font-bold">{progress.total_sessions}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">总答题数</p>
          <p className="text-2xl font-bold">{progress.total_practice_questions}</p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">平均正确率</p>
          <p className="text-2xl font-bold text-blue-600">
            {progress.avg_score > 0 ? `${progress.avg_score}%` : "--"}
          </p>
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">待掌握知识点</p>
          <p className="text-2xl font-bold text-orange-600">
            {progress.mastery_map.filter((m) => m.mastery_score < 0.95).length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Knowledge mastery */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">知识点掌握度</h2>
          {progress.mastery_map.length === 0 ? (
            <p className="text-center text-gray-400 py-8">
              做练习后将自动追踪知识点掌握情况
            </p>
          ) : (
            <div className="space-y-3">
              {progress.mastery_map
                .sort((a, b) => a.mastery_score - b.mastery_score)
                .map((entry) => (
                  <div key={entry.knowledge_point_id}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-gray-700">
                        {entry.knowledge_point_name}
                      </span>
                      <span className="text-sm font-medium text-gray-900">
                        {Math.round(entry.mastery_score * 100)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div
                        className={`h-2.5 rounded-full transition-all ${MASTERY_BAR_COLOR(
                          entry.mastery_score
                        )}`}
                        style={{ width: `${Math.max(5, entry.mastery_score * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Recommendations */}
        <div className="bg-white rounded-xl shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">学习建议</h2>
          {progress.recommendations.length === 0 ? (
            <p className="text-center text-gray-400 py-8">
              暂无建议，继续加油！
            </p>
          ) : (
            <div className="space-y-3">
              {progress.recommendations.map((rec) => (
                <div
                  key={rec.knowledge_point_id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {rec.knowledge_point_name}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      当前掌握度：{Math.round(rec.mastery_score * 100)}%
                    </p>
                  </div>
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                      PRIORITY_COLORS[rec.priority]
                    }`}
                  >
                    {PRIORITY_LABELS[rec.priority] || rec.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent sessions */}
      <div className="bg-white rounded-xl shadow p-6 mt-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">最近练习</h2>
        {progress.recent_sessions.length === 0 ? (
          <p className="text-center text-gray-400 py-8">还没有练习记录</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-2 text-gray-500 font-medium">时间</th>
                  <th className="text-left py-2 text-gray-500 font-medium">类型</th>
                  <th className="text-right py-2 text-gray-500 font-medium">得分</th>
                </tr>
              </thead>
              <tbody>
                {progress.recent_sessions.map((session) => (
                  <tr key={session.id} className="border-b border-gray-100">
                    <td className="py-2 text-gray-700">
                      {new Date(session.start_time).toLocaleString("zh-CN", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-2 text-gray-700">{session.session_type || "练习"}</td>
                    <td className="py-2 text-right font-medium">
                      {session.score ? `${session.score}%` : "--"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
