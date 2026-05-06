"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export default function HomePage() {
  const router = useRouter();
  const [familyName, setFamilyName] = useState("");
  const [childName, setChildName] = useState("");
  const [grade, setGrade] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingToken, setCheckingToken] = useState(true);

  // Check if user already has a valid token
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      // Verify token by fetching spaces
      fetch(`${API_URL}/api/v1/spaces/`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => {
          if (r.ok) return r.json();
          throw new Error("invalid");
        })
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            router.push("/spaces");
          } else {
            setCheckingToken(false);
          }
        })
        .catch(() => {
          setCheckingToken(false);
        });
    } else {
      setCheckingToken(false);
    }
  }, [router]);

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const resp = await fetch(`${API_URL}/api/v1/spaces/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          child: { name: childName, grade: grade || null },
          space_name: `${childName}的学习空间`,
        }),
      });

      if (!resp.ok) {
        setError("创建失败，请重试");
        return;
      }

      const data = await resp.json();
      localStorage.setItem("token", data.access_token);
      localStorage.setItem("family_id", data.family_id);
      localStorage.setItem("child_id", data.child_id);
      router.push("/spaces");
    } catch {
      setError("网络错误，请检查后端是否运行");
    } finally {
      setLoading(false);
    }
  };

  if (checkingToken) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">家庭学习辅导平台</h1>
          <p className="text-gray-500 mt-2">AI驱动的智能学习助手</p>
        </div>

        <form onSubmit={handleCreateSpace} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">家庭名称</label>
            <input
              type="text"
              value={familyName}
              onChange={(e) => setFamilyName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="例如：张家的学习天地"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">孩子姓名</label>
            <input
              type="text"
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="例如：小明"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">年级</label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">选择年级</option>
              <option value="小学一年级">小学一年级</option>
              <option value="小学二年级">小学二年级</option>
              <option value="小学三年级">小学三年级</option>
              <option value="小学四年级">小学四年级</option>
              <option value="小学五年级">小学五年级</option>
              <option value="小学六年级">小学六年级</option>
              <option value="初一">初一</option>
              <option value="初二">初二</option>
              <option value="初三">初三</option>
              <option value="高一">高一</option>
              <option value="高二">高二</option>
              <option value="高三">高三</option>
            </select>
          </div>

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium transition-colors"
          >
            {loading ? "创建中..." : "创建学习空间"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-gray-400">
          已有学习空间？{" "}
          <button onClick={() => router.push("/spaces")} className="text-blue-600 hover:underline">
            进入
          </button>
        </div>
      </div>
    </div>
  );
}
