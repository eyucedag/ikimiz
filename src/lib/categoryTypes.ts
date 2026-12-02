export type NotebookEntry = {
  id: string;
  couple_id: string;
  created_by: string | null;
  updated_by: string | null;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
};

export type Task = {
  id: string;
  couple_id: string;
  created_by: string | null;
  title: string;
  description: string | null;
  done: boolean;
  done_by: string | null;
  done_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Song = {
  id: string;
  couple_id: string;
  user_id: string;
  song_date: string;
  title: string;
  artist: string;
  url: string | null;
  updated_at: string;
};

export type Gift = {
  id: string;
  couple_id: string;
  created_by: string | null;
  name: string;
  description: string | null;
  price: number | null;
  url: string | null;
  created_at: string;
  updated_at: string;
};

export type Fact = {
  id: string;
  couple_id: string;
  created_by: string | null;
  title: string;
  value: string;
  updated_at: string;
};

export type DocumentItem = {
  id: string;
  couple_id: string;
  created_by: string | null;
  kind: "link" | "file";
  name: string;
  url: string | null;
  path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
  updated_at: string;
};

export type VoiceMemory = {
  id: string;
  couple_id: string;
  created_by: string | null;
  title: string;
  path: string;
  duration_ms: number;
  created_at: string;
  updated_at: string;
};

export type Place = {
  id: string;
  couple_id: string;
  created_by: string | null;
  name: string;
  visited_on: string | null;
  lat: number | null;
  lng: number | null;
  note: string | null;
  created_at: string;
  updated_at: string;
};

export type StepDay = {
  id: string;
  couple_id: string;
  user_id: string;
  step_date: string;
  steps: number;
  updated_at: string;
};

export type QuestionAnswer = {
  id: string;
  couple_id: string;
  user_id: string;
  answer_date: string;
  question_index: number;
  answer: string;
  created_at: string;
  updated_at: string;
};

export type Expense = {
  id: string;
  couple_id: string;
  created_by: string | null;
  kind: "harcama" | "odeme";
  paid_by: string;
  amount: number;
  description: string;
  category: string;
  payer_share: number;
  spent_on: string;
  created_at: string;
  updated_at: string;
};
