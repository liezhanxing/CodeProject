"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fetchSubjects, fetchKnowledgeTree, type Subject, type KnowledgeNode } from "@/lib/api";
import KnowledgeTree from "@/components/KnowledgeTree";
import { LoadingSpinner } from "@/components/LoadingSpinner";

const SUBJECT_ICONS: Record<string, string> = {
  数学: "📐",
  语文: "📖",
  英语: "🔤",
  科学: "🔬",
  物理: "⚡",
  化学: "🧪",
  生物: "🌿",
  历史: "📜",
  地理: "🌍",
};

export default function SubjectsPage() {
  const params = useParams();
  const spaceId = params.spaceId as string;
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [knowledgeTree, setKnowledgeTree] = useState<KnowledgeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [treeLoading, setTreeLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSubjects()
      .then((data) => {
        setSubjects(data);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  const handleSelectSubject = (subject: Subject) => {
    setSelectedSubject(subject);
    setTreeLoading(true);
    setKnowledgeTree([]);
    fetchKnowledgeTree(subject.id)
      .then((tree) => {
        setKnowledgeTree(tree);
        setTreeLoading(false);
      })
      .catch(() => setTreeLoading(false));
  };

  const handleStartPractice = (subject: Subject) => {
    const grade = localStorage.getItem("child_grade") || "小学";
    const queryParams = new URLSearchParams({
      subject_id: subject.id,
      subject_name: subject.name,
      grade,
    });
    window.location.href = `/spaces/${spaceId}/practice?${queryParams.toString()}`;
  };

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-4">
        <p className="text-red-600 text-sm">加载失败：{error}</p>
      </div>
    );
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">学科学习</h1>

      {subjects.length === 0 ? (
        <div className="bg-white rounded-xl shadow p-8 text-center">
          <p className="text-gray-500 mb-4">还没有添加学科</p>
          <p className="text-sm text-gray-400">请联系管理员添加数学、语文等学科</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Subject list */}
          <div className="lg:col-span-1 space-y-3">
            {subjects.map((subject) => (
              <div
                key={subject.id}
                onClick={() => handleSelectSubject(subject)}
                className={`bg-white rounded-xl shadow p-4 cursor-pointer transition-all ${
                  selectedSubject?.id === subject.id
                    ? "ring-2 ring-blue-500 shadow-lg"
                    : "hover:shadow-md"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{SUBJECT_ICONS[subject.name] || "📚"}</span>
                  <div>
                    <h3 className="font-semibold text-gray-900">{subject.name}</h3>
                    {subject.description && (
                      <p className="text-xs text-gray-500">{subject.description}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartPractice(subject);
                  }}
                  className="mt-3 w-full bg-blue-600 text-white py-1.5 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                >
                  开始练习
                </button>
              </div>
            ))}
          </div>

          {/* Knowledge tree */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow p-6 min-h-[400px]">
              {selectedSubject ? (
                <>
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">
                    {selectedSubject.name} — 知识点
                  </h2>
                  {treeLoading ? (
                    <div className="text-center py-8 text-gray-400">加载中...</div>
                  ) : (
                    <KnowledgeTree tree={knowledgeTree} />
                  )}
                </>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-400">
                  选择左侧学科查看知识点
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
