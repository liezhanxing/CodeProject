"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  fetchSubjects,
  fetchQuestions,
  createQuestion,
  deleteQuestion,
  generateQuestions,
  importQuestionFromImage,
  importQuestionsFromCSV,
  importQuestionsFromDocument,
  getQuestionImage,
  type Subject,
  type QuestionBankEntry,
} from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Plus, Trash2, Sparkles, X, ChevronDown, ChevronRight, Library, Camera, FileText, Table2, Maximize2, Image } from "lucide-react";

export default function QuestionBankPage() {
  const params = useParams();
  const spaceId = params.spaceId as string;
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<QuestionBankEntry[]>([]);
  const [filterSubject, setFilterSubject] = useState("");
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);
  const [showImageImportDialog, setShowImageImportDialog] = useState(false);
  const [showFileImportDialog, setShowFileImportDialog] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  useEffect(() => {
    fetchSubjects().then(setSubjects);
  }, []);

  const loadQuestions = (subjectId?: string) => {
    setLoading(true);
    const params = subjectId ? { subject_id: subjectId } : undefined;
    fetchQuestions(params)
      .then((data) => {
        setQuestions(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    loadQuestions(filterSubject || undefined);
  }, [filterSubject]);

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这道题目吗？")) return;
    try {
      await deleteQuestion(id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
    } catch {
      alert("删除失败");
    }
  };

  const handleCreate = async (data: any) => {
    try {
      await createQuestion(data);
      setShowCreateDialog(false);
      loadQuestions(filterSubject || undefined);
    } catch {
      alert("创建失败");
    }
  };

  const handleGenerate = async (data: any) => {
    try {
      const result = await generateQuestions(data);
      setShowGenerateDialog(false);
      loadQuestions(filterSubject || undefined);
    } catch (e: any) {
      alert(e.message || "生成失败");
    }
  };

  const handleImageImport = async (file: File, data: any) => {
    setImporting(true);
    try {
      const subject = subjects.find((s) => s.id === data.subject_id);
      await importQuestionFromImage(file, data.subject_id, subject?.name, data.grade_level, data.difficulty);
      setShowImageImportDialog(false);
      loadQuestions(filterSubject || undefined);
    } catch (e: any) {
      alert(e.message || "图片导入失败");
    } finally {
      setImporting(false);
    }
  };

  const handleCSVImport = async (file: File) => {
    setImporting(true);
    try {
      const subject = subjects.find((s) => s.id === filterSubject);
      const result = await importQuestionsFromCSV(file, filterSubject, subject?.name);
      setShowFileImportDialog(false);
      loadQuestions(filterSubject || undefined);
      alert(`导入成功！成功 ${result.created} 题，跳过 ${result.skipped} 题`);
    } catch (e: any) {
      alert(e.message || "CSV导入失败");
    } finally {
      setImporting(false);
    }
  };

  const handleDocumentImport = async (file: File) => {
    setImporting(true);
    try {
      const subject = subjects.find((s) => s.id === filterSubject);
      const result = await importQuestionsFromDocument(file, filterSubject, subject?.name);
      setShowFileImportDialog(false);
      loadQuestions(filterSubject || undefined);
      alert(`文档解析完成！共提取 ${result.created} 道题目`);
    } catch (e: any) {
      alert(e.message || "文档导入失败");
    } finally {
      setImporting(false);
    }
  };

  const subjectName = subjects.find((s) => s.id === filterSubject)?.name;

  if (loading && questions.length === 0) return <LoadingSpinner />;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">题库管理</h1>
          <p className="text-sm text-gray-500 mt-1">共 {questions.length} 道题目{subjectName ? ` · ${subjectName}` : ""}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setShowImageImportDialog(true)}
            className="flex items-center gap-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium"
          >
            <Camera size={16} /> 拍照导入
          </button>
          <button
            onClick={() => setShowFileImportDialog(true)}
            className="flex items-center gap-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 text-sm font-medium"
          >
            <FileText size={16} /> 文件导入
          </button>
          <button
            onClick={() => setShowCreateDialog(true)}
            className="flex items-center gap-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
          >
            <Plus size={16} /> 手动录入
          </button>
          <button
            onClick={() => setShowGenerateDialog(true)}
            className="flex items-center gap-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 text-sm font-medium"
          >
            <Sparkles size={16} /> 批量生成
          </button>
        </div>
      </div>

      {/* Subject filter */}
      <div className="mb-4">
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg text-sm bg-white"
        >
          <option value="">全部学科</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {/* Question list */}
      {questions.length === 0 ? (
        <div className="bg-white rounded-xl shadow p-8 text-center">
          <Library size={48} className="mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500 mb-2">题库为空</p>
          <p className="text-sm text-gray-400">点击"批量生成"用AI出题，或"手动录入"添加题目</p>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => (
            <div key={q.id} className="bg-white rounded-xl shadow overflow-hidden">
              <div
                className="p-4 cursor-pointer hover:bg-gray-50 flex items-start justify-between"
                onClick={() => setExpandedId(expandedId === q.id ? null : q.id)}
              >
                <div className="flex-1">
                  <div className="flex items-start gap-2">
                    {q.image_path && (
                      <span className="mt-0.5 text-green-600 flex-shrink-0">
                        <Image size={16} />
                      </span>
                    )}
                    <p className="text-sm font-medium text-gray-900 line-clamp-2">{q.content}</p>
                  </div>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="text-xs text-yellow-600">
                      {"★".repeat(q.difficulty)}{"☆".repeat(5 - q.difficulty)}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                      {q.source === "llm_generated" ? "AI生成" : "手动录入"}
                    </span>
                    {q.question_type && (
                      <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-600">
                        {q.question_type}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(q.id);
                    }}
                    className="p-1.5 text-gray-400 hover:text-red-500 rounded"
                    title="删除"
                  >
                    <Trash2 size={16} />
                  </button>
                  <span className="text-gray-400">
                    {expandedId === q.id ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </span>
                </div>
              </div>

              {expandedId === q.id && (
                <div className="border-t border-gray-100 p-4 space-y-3">
                  {/* Question image */}
                  {q.image_path && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-1">题目图片</h4>
                      <div className="relative group cursor-pointer" onClick={() => setFullscreenImage(getQuestionImage(q.id))}>
                        <img
                          src={getQuestionImage(q.id)}
                          alt="题目图片"
                          className="max-w-full h-auto max-h-[300px] object-contain rounded-lg border border-gray-200 bg-gray-50"
                        />
                        <div className="absolute top-2 right-2 p-1.5 bg-black/50 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                          <Maximize2 size={16} className="text-white" />
                        </div>
                      </div>
                    </div>
                  )}
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-1">题目</h4>
                    <p className="text-gray-900 whitespace-pre-wrap">{q.content}</p>
                  </div>
                  {q.answer && (
                    <div className="bg-green-50 p-3 rounded-lg">
                      <h4 className="text-sm font-medium text-green-600 mb-1">答案</h4>
                      <p className="text-green-800 whitespace-pre-wrap text-sm">{q.answer}</p>
                    </div>
                  )}
                  {q.explanation && (
                    <div className="bg-blue-50 p-3 rounded-lg">
                      <h4 className="text-sm font-medium text-blue-600 mb-1">解析</h4>
                      <p className="text-blue-800 whitespace-pre-wrap text-sm">{q.explanation}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Fullscreen image overlay */}
      {fullscreenImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90" onClick={() => setFullscreenImage(null)}>
          <button className="absolute top-4 right-4 p-2 text-white/80 hover:text-white" onClick={() => setFullscreenImage(null)}>
            <X size={28} />
          </button>
          <img src={fullscreenImage} alt="题目大图" className="max-w-[95vw] max-h-[90vh] object-contain rounded-lg" />
        </div>
      )}

      {/* Create dialog */}
      {showCreateDialog && (
        <CreateQuestionDialog
          subjects={subjects}
          onClose={() => setShowCreateDialog(false)}
          onSubmit={handleCreate}
        />
      )}

      {/* Generate dialog */}
      {showGenerateDialog && (
        <GenerateQuestionDialog
          subjects={subjects}
          onClose={() => setShowGenerateDialog(false)}
          onSubmit={handleGenerate}
        />
      )}

      {/* Image import dialog */}
      {showImageImportDialog && (
        <ImageImportDialog
          subjects={subjects}
          onClose={() => setShowImageImportDialog(false)}
          onSubmit={handleImageImport}
          importing={importing}
        />
      )}

      {/* File import dialog */}
      {showFileImportDialog && (
        <FileImportDialog
          subjects={subjects}
          onClose={() => setShowFileImportDialog(false)}
          onCSVImport={handleCSVImport}
          onDocumentImport={handleDocumentImport}
          importing={importing}
        />
      )}
    </div>
  );
}

function CreateQuestionDialog({
  subjects,
  onClose,
  onSubmit,
}: {
  subjects: Subject[];
  onClose: () => void;
  onSubmit: (data: any) => void;
}) {
  const [form, setForm] = useState({
    subject_id: "",
    content: "",
    answer: "",
    explanation: "",
    difficulty: 1,
    question_type: "",
    grade_level: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject_id || !form.content) return;
    onSubmit(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">手动录入题目</h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">学科 *</label>
            <select
              value={form.subject_id}
              onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              required
            >
              <option value="">选择学科</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">年级</label>
            <select
              value={form.grade_level}
              onChange={(e) => setForm({ ...form, grade_level: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">选择年级</option>
              <option value="小学">小学</option>
              <option value="初中">初中</option>
              <option value="高中">高中</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">题目内容 *</label>
            <textarea
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={3}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">答案</label>
            <textarea
              value={form.answer}
              onChange={(e) => setForm({ ...form, answer: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={2}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">解析</label>
            <textarea
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">难度 (1-5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: parseInt(e.target.value) || 1 })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">题型</label>
              <input
                type="text"
                value={form.question_type}
                onChange={(e) => setForm({ ...form, question_type: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                placeholder="如：选择题、填空题"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 font-medium text-sm"
          >
            保存题目
          </button>
        </form>
      </div>
    </div>
  );
}

function GenerateQuestionDialog({
  subjects,
  onClose,
  onSubmit,
}: {
  subjects: Subject[];
  onClose: () => void;
  onSubmit: (data: any) => void;
}) {
  const [form, setForm] = useState({
    subject: "",
    grade_level: "小学",
    difficulty: 1,
    count: 5,
    question_type: "",
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject) return;
    setLoading(true);
    onSubmit(form).finally(() => setLoading(false));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Sparkles size={18} className="text-purple-600" /> AI批量出题
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">学科 *</label>
            <select
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              required
            >
              <option value="">选择学科</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">年级</label>
            <select
              value={form.grade_level}
              onChange={(e) => setForm({ ...form, grade_level: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="小学">小学</option>
              <option value="初中">初中</option>
              <option value="高中">高中</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">难度 (1-5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: parseInt(e.target.value) || 1 })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">题目数量</label>
              <input
                type="number"
                min={1}
                max={50}
                value={form.count}
                onChange={(e) => setForm({ ...form, count: parseInt(e.target.value) || 5 })}
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">题型（可选）</label>
            <input
              type="text"
              value={form.question_type}
              onChange={(e) => setForm({ ...form, question_type: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="如：选择题、填空题、综合"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-purple-600 text-white py-2.5 rounded-lg hover:bg-purple-700 disabled:opacity-50 font-medium text-sm"
          >
            {loading ? "AI生成中..." : "开始生成"}
          </button>
        </form>
      </div>
    </div>
  );
}

function ImageImportDialog({
  subjects,
  onClose,
  onSubmit,
  importing,
}: {
  subjects: Subject[];
  onClose: () => void;
  onSubmit: (file: File, data: any) => void;
  importing: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [form, setForm] = useState({ subject_id: "", grade_level: "小学", difficulty: 1 });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setPreview(URL.createObjectURL(f));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !form.subject_id) return;
    onSubmit(file, form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Camera size={18} className="text-green-600" /> 拍照导入题目
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">选择图片</label>
            <input type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="w-full text-sm" />
          </div>
          {preview && (
            <div className="rounded-lg overflow-hidden border border-gray-200">
              <img src={preview} alt="预览" className="max-h-48 object-contain w-full bg-gray-50" />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">学科 *</label>
            <select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" required>
              <option value="">选择学科</option>
              {subjects.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">年级</label>
              <select value={form.grade_level} onChange={(e) => setForm({ ...form, grade_level: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm">
                <option value="小学">小学</option><option value="初中">初中</option><option value="高中">高中</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">难度 (1-5)</label>
              <input type="number" min={1} max={5} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: parseInt(e.target.value) || 1 })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
          </div>
          <button type="submit" disabled={importing || !file} className="w-full bg-green-600 text-white py-2.5 rounded-lg hover:bg-green-700 disabled:opacity-50 font-medium text-sm">
            {importing ? "OCR识别中..." : "识别并保存"}
          </button>
        </form>
      </div>
    </div>
  );
}

function FileImportDialog({
  subjects,
  onClose,
  onCSVImport,
  onDocumentImport,
  importing,
}: {
  subjects: Subject[];
  onClose: () => void;
  onCSVImport: (file: File) => void;
  onDocumentImport: (file: File) => void;
  importing: boolean;
}) {
  const [mode, setMode] = useState<"csv" | "document">("csv");
  const [file, setFile] = useState<File | null>(null);
  const [subjectId, setSubjectId] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !subjectId) return;
    if (mode === "csv") onCSVImport(file);
    else onDocumentImport(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Table2 size={18} className="text-orange-600" /> 文件导入题目
          </h2>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <div className="flex gap-2 mb-4">
          <button type="button" onClick={() => setMode("csv")} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${mode === "csv" ? "bg-orange-600 text-white" : "bg-gray-100 text-gray-600"}`}>CSV / Excel</button>
          <button type="button" onClick={() => setMode("document")} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${mode === "document" ? "bg-orange-600 text-white" : "bg-gray-100 text-gray-600"}`}>Word / PDF</button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "csv" ? (
            <div className="bg-gray-50 p-3 rounded-lg text-xs text-gray-600">
              <p className="font-medium mb-1">CSV/Excel 格式要求：</p>
              <p>表头包含：题目、答案、解析、难度、题型、年级</p>
              <p className="mt-1">"题目"列为必填，其余可选</p>
            </div>
          ) : (
            <div className="bg-gray-50 p-3 rounded-lg text-xs text-gray-600">
              <p className="font-medium mb-1">Word/PDF 格式说明：</p>
              <p>题目按题号分隔（如 1. 2. 3. 或 1、 2、 3、）</p>
              <p className="mt-1">系统会按题号自动拆分导入</p>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">学科 *</label>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" required>
              <option value="">选择学科</option>
              {subjects.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">选择文件 {mode === "csv" ? "(.csv / .xlsx / .xls)" : "(.docx / .pdf)"}</label>
            <input type="file" accept={mode === "csv" ? ".csv,.xlsx,.xls" : ".docx,.pdf"} onChange={handleFileChange} className="w-full text-sm" />
          </div>
          <button type="submit" disabled={importing || !file || !subjectId} className="w-full bg-orange-600 text-white py-2.5 rounded-lg hover:bg-orange-700 disabled:opacity-50 font-medium text-sm">
            {importing ? "导入中..." : "开始导入"}
          </button>
        </form>
      </div>
    </div>
  );
}
