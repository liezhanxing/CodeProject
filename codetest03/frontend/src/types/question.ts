export interface Question {
  id: string;
  content: string;
  answer?: string;
  explanation?: string;
  difficulty: number;
  question_type?: string;
}

export interface QuestionCardProps {
  question: Question;
  index: number;
  total: number;
  onSubmit: (answer: string) => void;
  onNext: () => void;
  onPrev?: () => void;
  showFeedback: boolean;
  isCorrect: boolean | null;
  correctAnswer: string | null;
  explanation: string | null;
  userAnswer: string;
  onAnswerChange: (answer: string) => void;
}
