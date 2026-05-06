"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fetchReviewSummary, type ReviewSummary } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function SpaceDashboardPage() {
  const params = useParams();
  const childId = localStorage.getItem("child_id") || "";
  const [summary, setSummary] = useState<ReviewSummary>({
    total_errors: 0,
    due_today: 0,
    due_this_week: 0,
    mastered: 0,
    unmastered: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (childId) {
      fetchReviewSummary(childId)
        .then((data) => {
          setSummary(data);
          setLoading(false);
        })
        .catch((e) => {
          setError(e.message);
          setLoading(false);
        });
    }
  }, [childId]);

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-4">
        <p className="text-red-600 text-sm">加载失败：{error}</p>
      </div>
    );
  }

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">学习空间</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">总错题</p>
          <p className="text-2xl font-bold">{summary.total_errors}</p>
          <div className="h-1 w-full bg-blue-500 rounded mt-2 opacity-20" />
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">待复习</p>
          <p className="text-2xl font-bold text-orange-600">{summary.due_today}</p>
          <div className="h-1 w-full bg-orange-500 rounded mt-2 opacity-20" />
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">已掌握</p>
          <p className="text-2xl font-bold text-green-600">{summary.mastered}</p>
          <div className="h-1 w-full bg-green-500 rounded mt-2 opacity-20" />
        </div>
        <div className="bg-white rounded-xl shadow p-4">
          <p className="text-sm text-gray-500">本周待复习</p>
          <p className="text-2xl font-bold">{summary.due_this_week}</p>
          <div className="h-1 w-full bg-purple-500 rounded mt-2 opacity-20" />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">快速开始</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { title: "开始练习", desc: "选择学科，开始今日练习", href: "subjects", color: "bg-blue-50 border-blue-200" },
            { title: "复习错题", desc: summary.due_today > 0 ? `${summary.due_today}道错题待复习` : "查看并复习之前的错题", href: "error-book", color: "bg-orange-50 border-orange-200" },
            { title: "问AI导师", desc: "有问题随时问AI辅导老师", href: "chat", color: "bg-purple-50 border-purple-200" },
            { title: "查看进度", desc: "了解学习进度和掌握情况", href: "progress", color: "bg-green-50 border-green-200" },
          ].map((card) => (
            <a
              key={card.title}
              href={card.href}
              className={`${card.color} border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer`}
            >
              <h3 className="font-medium text-gray-900">{card.title}</h3>
              <p className="text-sm text-gray-500 mt-1">{card.desc}</p>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
