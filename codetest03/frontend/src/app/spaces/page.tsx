"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Trash2 } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface Space {
  id: string;
  name: string;
  active: boolean;
  child: {
    id: string;
    name: string;
    grade: string | null;
    avatar_url: string | null;
  } | null;
}

const AVATAR_COLORS = ["bg-blue-500", "bg-purple-500", "bg-green-500", "bg-orange-500", "bg-pink-500"];

export default function SpacesPage() {
  const router = useRouter();
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/");
      return;
    }

    fetch(`${API_URL}/api/v1/spaces/`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        setSpaces(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, [router]);

  const handleDelete = async (spaceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("确定要删除这个学习空间吗？此操作不可撤销。")) return;

    const token = localStorage.getItem("token");
    try {
      const resp = await fetch(`${API_URL}/api/v1/spaces/${spaceId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.ok) {
        setSpaces((prev) => prev.filter((s) => s.id !== spaceId));
      } else {
        alert("删除失败");
      }
    } catch {
      alert("网络错误，删除失败");
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 max-w-md text-center">
          <p className="text-red-600">{error}</p>
          <button onClick={() => router.push("/")} className="mt-4 text-blue-600 hover:underline text-sm">
            返回首页
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="max-w-4xl mx-auto py-12 px-4">
        <h1 className="text-3xl font-bold text-center text-gray-900 mb-2">选择学习空间</h1>
        <p className="text-center text-gray-500 mb-10">选择要进入的学习空间，开始今天的学习吧</p>

        {/* Parent dashboard link */}
        <div className="text-center mb-6">
          <Link
            href="/parent-dashboard"
            className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 hover:underline"
          >
            家长看板
          </Link>
        </div>

        {spaces.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-gray-500 mb-4">还没有学习空间</p>
            <Link
              href="/"
              className="inline-block bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              创建第一个学习空间
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {spaces.map((space, index) => (
              <div
                key={space.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (space.child?.id) {
                    localStorage.setItem("child_id", space.child.id);
                    if (space.child.grade) {
                      localStorage.setItem("child_grade", space.child.grade);
                    }
                  }
                  router.push(`/spaces/${space.id}`);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.currentTarget.click();
                  }
                }}
                className="bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition-shadow flex items-center gap-4 cursor-pointer relative group"
              >
                <div className={`w-16 h-16 rounded-full ${AVATAR_COLORS[index % AVATAR_COLORS.length]} flex items-center justify-center text-white text-2xl font-bold`}>
                  {space.child?.name?.charAt(0) || space.name.charAt(0)}
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">{space.name}</h2>
                  {space.child?.grade && (
                    <p className="text-gray-500 text-sm mt-1">{space.child.grade}</p>
                  )}
                </div>
                {/* Delete button */}
                <button
                  onClick={(e) => handleDelete(space.id, e)}
                  className="absolute top-4 right-4 p-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                  title="删除学习空间"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
