"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fetchParentDashboard, type ChildDashboardData, type ParentDashboardData } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";

export default function ParentDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<ParentDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/");
      return;
    }

    fetchParentDashboard()
      .then(setData)
      .catch((e) => setError(e.message));
  }, [router]);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md text-center">
          <p className="text-red-600 font-medium">{error}</p>
          <button onClick={() => router.push("/")} className="mt-4 text-blue-600 hover:underline text-sm">
            返回首页
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return <LoadingSpinner />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">家庭学习总览</h1>
          <p className="text-sm text-gray-500 mt-1">{data.family_name}</p>
        </div>
        <div className="flex gap-3">
          <Link href="/spaces" className="text-sm text-gray-600 hover:text-gray-900 px-4 py-2 border rounded-lg hover:bg-gray-50">
            返回空间列表
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-6">
        {/* Family totals */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-xl shadow p-5">
            <p className="text-sm text-gray-500">总错题数</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{data.total_errors}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-5">
            <p className="text-sm text-gray-500">总练习次数</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{data.total_sessions}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-5">
            <p className="text-sm text-gray-500">平均得分</p>
            <p className="text-3xl font-bold text-green-600 mt-1">{data.avg_score_overall}</p>
          </div>
        </div>

        {/* Per-child cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.children.map((child) => (
            <ChildCard key={child.id} child={child} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ChildCard({ child }: { child: ChildDashboardData }) {
  return (
    <div className="bg-white rounded-xl shadow p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
          {child.name.charAt(0)}
        </div>
        <div>
          <h3 className="font-semibold text-gray-900">{child.name}</h3>
          {child.grade && <p className="text-xs text-gray-500">{child.grade}</p>}
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs text-gray-500">错题</p>
          <p className="text-lg font-bold text-orange-600">{child.total_errors}</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs text-gray-500">待复习</p>
          <p className="text-lg font-bold text-red-600">{child.due_today}</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs text-gray-500">已掌握</p>
          <p className="text-lg font-bold text-green-600">{child.mastered}</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs text-gray-500">练习次数</p>
          <p className="text-lg font-bold text-blue-600">{child.practice_sessions}</p>
        </div>
      </div>

      {/* Weak points */}
      {child.weak_points.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-gray-500 mb-2">薄弱知识点</p>
          <div className="space-y-1.5">
            {child.weak_points.map((wp, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-16 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-red-500 rounded-full"
                    style={{ width: `${Math.round(wp.mastery_score * 100)}%` }}
                  />
                </div>
                <span className="text-xs text-gray-700">{wp.knowledge_point}</span>
                <span className="text-xs text-gray-400">{Math.round(wp.mastery_score * 100)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="flex gap-2 flex-wrap">
        {child.space_id && (
          <Link
            href={`/spaces/${child.space_id}`}
            className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg hover:bg-blue-100"
          >
            进入学习空间
          </Link>
        )}
        {child.space_id && (
          <Link
            href={`/spaces/${child.space_id}/error-book`}
            className="text-xs bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg hover:bg-orange-100"
          >
            查看错题本
          </Link>
        )}
      </div>
    </div>
  );
}
