import { createClient } from "@supabase/supabase-js";

type InitPromptPost = {
  id: string;
  title: string;
  excerpt: string;
  body: string;
  theme: string;
  format: string;
  duration_minutes: number;
  tag: string;
  video_url: string | null;
  author_id: string | null;
  published_at: string;
  created_at: string;
};

type InitPromptPostInsert = Omit<InitPromptPost, "id" | "created_at" | "published_at"> & {
  id?: string;
  created_at?: string;
  published_at?: string;
};

type Database = {
  public: {
    Tables: {
      initprompt_posts: {
        Row: InitPromptPost;
        Insert: InitPromptPostInsert;
        Update: Partial<InitPromptPostInsert>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient<Database>(supabaseUrl, supabaseAnonKey)
    : null;

export type { InitPromptPost };
