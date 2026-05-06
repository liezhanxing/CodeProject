const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

export interface Space {
  id: string;
  name: string;
  active: boolean;
  child: { id: string; name: string; grade: string | null; avatar_url: string | null } | null;
}

export interface Subject {
  id: string;
  name: string;
  icon: string | null;
  description: string | null;
  grade_range: string | null;
}

export interface Question {
  id: string;
  content: string;
  answer?: string;
  explanation?: string;
  difficulty: number;
  question_type?: string;
  source?: string;
}

export interface PracticeSessionResult {
  session_id: string;
  total: number;
  correct: number;
  score: number;
  time_spent: number;
}

export async function fetchSubjects(): Promise<Subject[]> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/subjects/`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return [];
  return resp.json();
}

export async function generateAndStartPractice(params: {
  child_id: string;
  subject_id: string;
  subject_name?: string;
  grade_level?: string;
  difficulty?: number;
  count?: number;
}): Promise<{ session_id: string; questions: Question[] }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/practice/generate-and-start`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  if (!resp.ok) throw new Error("Failed to generate and start practice");
  return resp.json();
}

export async function startPractice(params: {
  child_id: string;
  subject_id: string;
  question_ids?: string[];
}): Promise<{ session_id: string; questions: Question[] }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/practice/start`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  if (!resp.ok) throw new Error("Failed to start practice");
  return resp.json();
}

export async function submitAnswer(
  session_id: string,
  params: {
    question_id: string;
    child_answer: string;
    time_spent?: number;
  }
): Promise<{ is_correct: boolean; correct_answer: string | null; explanation: string | null }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/practice/${session_id}/answer`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  if (!resp.ok) throw new Error("Failed to submit answer");
  return resp.json();
}

export async function endPractice(session_id: string): Promise<PracticeSessionResult> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/practice/${session_id}/end`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) throw new Error("Failed to end practice");
  return resp.json();
}

// ── Error Book API ──

export interface ErrorRecord {
  id: string;
  child_id: string;
  question_id: string | null;
  image_path: string | null;
  child_answer: string | null;
  correct_answer: string | null;
  error_type: string | null;
  explanation: string | null;
  mastery_status: string;
  review_count: number;
  question?: Question;
  question_text?: string;
  error_context?: Record<string, unknown>;
}

export interface ReviewSummary {
  total_errors: number;
  due_today: number;
  due_this_week: number;
  mastered: number;
  unmastered: number;
}

export async function fetchErrorBook(childId: string): Promise<ErrorRecord[]> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/error-book/${childId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return [];
  return resp.json();
}

export async function fetchErrorAnalysis(childId: string): Promise<{ total_errors: number; by_type: Record<string, number>; by_mastery: Record<string, number> }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/error-book/${childId}/analysis`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return { total_errors: 0, by_type: {}, by_mastery: {} };
  return resp.json();
}

export async function fetchReviewSummary(childId: string): Promise<ReviewSummary> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/error-book/${childId}/review-summary`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return { total_errors: 0, due_today: 0, due_this_week: 0, mastered: 0, unmastered: 0 };
  return resp.json();
}

export async function fetchDueReviews(childId: string): Promise<ErrorRecord[]> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/error-book/${childId}/due-reviews`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return [];
  return resp.json();
}

export async function analyzeError(recordId: string): Promise<{ classification: Record<string, any>; similar_questions: any[] }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/error-book/${recordId}/analyze`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) throw new Error("Failed to analyze error");
  return resp.json();
}

export async function getErrorExplanation(recordId: string): Promise<{ explanation: string }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/error-book/${recordId}/explain`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) throw new Error("Failed to get explanation");
  return resp.json();
}

export async function submitReview(recordId: string, isCorrect: boolean): Promise<{ record_id: string; mastery_status: string; review_count: number }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/error-book/review/${recordId}?is_correct=${isCorrect}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) throw new Error("Failed to submit review");
  return resp.json();
}

export async function uploadErrorPhoto(childId: string, imageFile: File): Promise<ErrorRecord> {
  const token = localStorage.getItem("token");
  const formData = new FormData();
  formData.append("child_id", childId);
  formData.append("file", imageFile);

  const resp = await fetch(`${API_URL}/api/v1/error-book/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: "上传失败" }));
    throw new Error(err.detail || "上传失败");
  }
  return resp.json();
}

export function getErrorImage(recordId: string): string {
  return `${API_URL}/api/v1/error-book/${recordId}/image`;
}

// ── Knowledge & Progress API ──

export interface KnowledgeNode {
  id: string;
  name: string;
  description: string | null;
  grade_level: string | null;
  children: KnowledgeNode[];
}

export interface MasteryEntry {
  knowledge_point_id: string;
  knowledge_point_name: string;
  mastery_score: number;
  p_known: number;
}

export interface ProgressData {
  total_sessions: number;
  total_practice_questions: number;
  avg_score: number;
  unmastered_errors: number;
  mastery_map: MasteryEntry[];
  recommendations: { knowledge_point_id: string; knowledge_point_name: string; mastery_score: number; priority: string }[];
  recent_sessions: { id: string; subject_id: string; session_type: string; score: string | null; start_time: string }[];
}

export async function fetchKnowledgeTree(subjectId: string): Promise<KnowledgeNode[]> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/subjects/${subjectId}/knowledge-tree`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return [];
  return resp.json();
}

export async function fetchProgress(childId: string): Promise<ProgressData> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/progress/${childId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) {
    return {
      total_sessions: 0,
      total_practice_questions: 0,
      avg_score: 0,
      unmastered_errors: 0,
      mastery_map: [],
      recommendations: [],
      recent_sessions: [],
    };
  }
  return resp.json();
}

export async function fetchRecommendations(childId: string): Promise<{ knowledge_point_id: string; knowledge_point_name: string; mastery_score: number; priority: string }[]> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/progress/${childId}/recommendations`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return [];
  return resp.json();
}

// ── Parent Dashboard API ──

export interface ChildDashboardData {
  id: string;
  name: string;
  grade: string | null;
  space_id: string | null;
  total_errors: number;
  due_today: number;
  mastered: number;
  unmastered: number;
  practice_sessions: number;
  avg_score: number;
  weak_points: { knowledge_point: string; mastery_score: number }[];
}

export interface ParentDashboardData {
  family_name: string;
  children: ChildDashboardData[];
  total_errors: number;
  total_sessions: number;
  avg_score_overall: number;
}

export async function fetchParentDashboard(): Promise<ParentDashboardData> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/parent/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) throw new Error("Failed to fetch parent dashboard");
  return resp.json();
}

export async function exportChildData(childId: string): Promise<void> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/parent/export/${childId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) throw new Error("Failed to export data");
  const data = await resp.json();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `child_${childId}_export.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Question Bank API ──

export interface QuestionBankEntry {
  id: string;
  subject_id: string;
  grade_level: string | null;
  content: string;
  answer: string | null;
  explanation: string | null;
  difficulty: number;
  knowledge_points: string[] | null;
  question_type: string | null;
  source: string;
  image_path: string | null;
}

export async function fetchQuestions(params?: {
  subject_id?: string;
  grade_level?: string;
  difficulty?: number;
}): Promise<QuestionBankEntry[]> {
  const token = localStorage.getItem("token");
  const qs = new URLSearchParams();
  if (params?.subject_id) qs.set("subject_id", params.subject_id);
  if (params?.grade_level) qs.set("grade_level", params.grade_level);
  if (params?.difficulty) qs.set("difficulty", String(params.difficulty));
  const resp = await fetch(`${API_URL}/api/v1/questions/?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) return [];
  return resp.json();
}

export async function createQuestion(data: {
  subject_id: string;
  content: string;
  answer?: string;
  explanation?: string;
  difficulty?: number;
  question_type?: string;
  grade_level?: string;
}): Promise<QuestionBankEntry> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/questions/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ ...data, difficulty: data.difficulty || 1, source: "manual" }),
  });
  if (!resp.ok) throw new Error("Failed to create question");
  return resp.json();
}

export async function deleteQuestion(questionId: string): Promise<void> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/questions/${questionId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!resp.ok) throw new Error("Failed to delete question");
}

export async function generateQuestions(data: {
  subject: string;
  grade_level: string;
  knowledge_points?: string[];
  difficulty?: number;
  question_type?: string;
  count?: number;
}): Promise<{ generated: number; questions: QuestionBankEntry[] }> {
  const token = localStorage.getItem("token");
  const resp = await fetch(`${API_URL}/api/v1/questions/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });
  if (!resp.ok) throw new Error("Failed to generate questions");
  return resp.json();
}

export async function importQuestionFromImage(
  file: File,
  subject_id?: string,
  subject_name?: string,
  grade_level?: string,
  difficulty?: number,
): Promise<QuestionBankEntry> {
  const token = localStorage.getItem("token");
  const formData = new FormData();
  formData.append("file", file);
  if (subject_id) formData.append("subject_id", subject_id);
  if (subject_name) formData.append("subject_name", subject_name);
  if (grade_level) formData.append("grade_level", grade_level);
  if (difficulty) formData.append("difficulty", String(difficulty));

  const resp = await fetch(`${API_URL}/api/v1/questions/import/image`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: "导入失败" }));
    throw new Error(err.detail || "导入失败");
  }
  return resp.json();
}

export async function importQuestionsFromCSV(
  file: File,
  subject_id?: string,
  subject_name?: string,
): Promise<{ created: number; skipped: number }> {
  const token = localStorage.getItem("token");
  const formData = new FormData();
  formData.append("file", file);
  if (subject_id) formData.append("subject_id", subject_id);
  if (subject_name) formData.append("subject_name", subject_name);

  const resp = await fetch(`${API_URL}/api/v1/questions/import/csv`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: "导入失败" }));
    throw new Error(err.detail || "导入失败");
  }
  return resp.json();
}

export async function importQuestionsFromDocument(
  file: File,
  subject_id?: string,
  subject_name?: string,
): Promise<{ created: number; total_sections: number }> {
  const token = localStorage.getItem("token");
  const formData = new FormData();
  formData.append("file", file);
  if (subject_id) formData.append("subject_id", subject_id);
  if (subject_name) formData.append("subject_name", subject_name);

  const resp = await fetch(`${API_URL}/api/v1/questions/import/document`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: "导入失败" }));
    throw new Error(err.detail || "导入失败");
  }
  return resp.json();
}
export function getQuestionImage(questionId: string): string {
  return `${API_URL}/api/v1/questions/${questionId}/image`;
}
