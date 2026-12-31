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
  thumbnail_path: string | null;
  author_id: string | null;
  published_at: string;
  created_at: string;
};

type InitPromptPostInsert = Omit<InitPromptPost, "id" | "created_at" | "published_at"> & {
  id?: string;
  created_at?: string;
  published_at?: string;
};

type ReactionType = "like" | "dislike";
type ReactionCount = {
  story_id: string;
  likes: number;
  dislikes: number;
  user_reaction: ReactionType | null;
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
    Functions: {
      get_initprompt_reaction_counts: {
        Args: { p_story_ids: string[]; p_visitor_id: string };
        Returns: ReactionCount[];
      };
      set_initprompt_story_reaction: {
        Args: { p_story_id: string; p_visitor_id: string; p_reaction: ReactionType | "clear" };
        Returns: Omit<ReactionCount, "story_id">[];
      };
    };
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

export const thumbnailBucket = "initprompt-thumbnails";
export type { InitPromptPost, ReactionCount, ReactionType };
