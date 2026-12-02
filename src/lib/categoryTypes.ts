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
};

export type Fact = {
  id: string;
  couple_id: string;
  created_by: string | null;
  title: string;
  value: string;
  updated_at: string;
};
