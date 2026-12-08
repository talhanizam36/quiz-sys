export type QuizDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type QuizStatus = 'draft' | 'published' | 'scheduled' | 'closed' | 'archived';
export type QuestionType = 'mcq_single' | 'mcq_multi' | 'code' | 'practical' | 'file_upload';

export interface PublicQuiz {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: QuizDifficulty;
  duration_minutes: number;
  status: QuizStatus;
  start_at: string | null;
  end_at: string | null;
  question_count: number;
  attempt_status: 'available' | 'upcoming' | 'completed' | 'in_progress';
}

export interface StudentQuestion {
  id: string;
  quiz_id: string;
  question_type: QuestionType;
  title: string;
  description: string;
  image_url?: string | null;
  code_snippet?: string | null;
  options?: string[];
  starter_code?: string;
  programming_language?: string;
  marks: number;
  difficulty: QuizDifficulty;
  public_tests?: Array<{ input: string; expected: string }>;
  criteria?: string[];
  display_order: number;
}

export interface StudentAnswerState {
  question_id: string;
  selected_answer?: string | string[] | null;
  submitted_code?: string | null;
}

export interface StudentSessionInfo {
  session_id: string;
  quiz_id: string;
  student_name: string;
  normalized_email: string;
  status: 'in_progress' | 'submitted' | 'expired';
  started_at: string;
  duration_minutes: number;
}

export interface AdminQuiz {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: QuizDifficulty;
  duration_minutes: number;
  passing_percentage: number;
  status: QuizStatus;
  start_at: string | null;
  end_at: string | null;
  randomize_questions: boolean;
  randomize_options: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminQuestion extends StudentQuestion {
  correct_answer?: string | string[] | null;
  evaluation_config?: Record<string, unknown>;
  explanation?: string;
}
