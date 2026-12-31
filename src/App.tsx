import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Clock3,
  Cpu,
  FileText,
  LogIn,
  LogOut,
  Play,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  UsersRound,
  X,
} from "lucide-react";
import { StudioPanel } from "./components/StudioPanel";
import { FormattedArticle } from "./components/ArticleContent";
import {
  supabase,
  thumbnailBucket,
  type InitPromptPost,
  type ReactionCount,
  type ReactionType,
} from "./lib/supabase";

type Theme = "AI & Technology" | "Leadership" | "Career Growth" | "Workplace Insights";
type Format = "Video" | "Article";
type Story = {
  id: number | string;
  title: string;
  excerpt: string;
  theme: Theme;
  format: Format;
  length: string;
  date: string;
  art: string;
  tag: string;
  body: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
};
type AuthUser = {
  id: string;
  email?: string;
  app_metadata: Record<string, unknown>;
};

function authUserFromResponse(value: unknown): AuthUser | null {
  if (typeof value !== "object" || value === null || !("user" in value)) return null;
  const user = value.user;
  if (typeof user !== "object" || user === null) return null;
  const candidate = user as Record<string, unknown>;
  if (
    typeof candidate.id !== "string" ||
    typeof candidate.app_metadata !== "object" ||
    candidate.app_metadata === null
  ) {
    return null;
  }
  return candidate as AuthUser;
}

const themes: { name: Theme; description: string; icon: typeof Cpu; count: string }[] = [
  {
    name: "AI & Technology",
    description: "Make sense of the tools changing the way we work.",
    icon: Cpu,
    count: "01",
  },
  {
    name: "Leadership",
    description: "Lead with more clarity, trust and intention.",
    icon: UsersRound,
    count: "02",
  },
  {
    name: "Career Growth",
    description: "Build a career that moves in the direction you choose.",
    icon: TrendingUp,
    count: "03",
  },
  {
    name: "Workplace Insights",
    description: "Small shifts that make work better for everyone.",
    icon: BriefcaseBusiness,
    count: "04",
  },
];

const seedStories: Story[] = [
  {
    id: 1,
    title: "The AI skill nobody puts on their résumé",
    excerpt: "It isn't knowing every tool. It's knowing how to ask a better question.",
    theme: "AI & Technology",
    format: "Video",
    length: "2 min",
    date: "Dec 18, 2025",
    art: "art-orbit",
    tag: "A better way to work",
    body: "The most useful AI skill is not memorizing a list of tools. It is being able to describe the problem clearly: what you know, what you need, and what a good answer would look like. Start there, then let the tool help you get to the next question.",
  },
  {
    id: 2,
    title: "Good managers make the next step obvious",
    excerpt: "A practical way to replace vague feedback with a conversation people can act on.",
    theme: "Leadership",
    format: "Article",
    length: "5 min read",
    date: "Dec 16, 2025",
    art: "art-leadership",
    tag: "Lead with clarity",
    body: "Clear feedback does not have to be complicated. Describe what you noticed, explain why it mattered, and agree on one next step together. The aim is not to have the perfect words; it is to make the path forward visible, specific and shared.",
  },
  {
    id: 3,
    title: "A career plan for people who hate career plans",
    excerpt: "Trade the five-year map for a handful of useful, low-pressure experiments.",
    theme: "Career Growth",
    format: "Video",
    length: "3 min",
    date: "Dec 12, 2025",
    art: "art-growth",
    tag: "Make your next move",
    body: "You do not need to predict exactly where you will be in five years. Pick a direction that feels interesting, find a small way to try it, and notice what you learn. A few thoughtful experiments can tell you more than a perfect plan ever could.",
  },
  {
    id: 4,
    title: "The meeting after the meeting is the real problem",
    excerpt: "When decisions happen in the hallway, trust and momentum quietly disappear.",
    theme: "Workplace Insights",
    format: "Article",
    length: "4 min read",
    date: "Dec 09, 2025",
    art: "art-workplace",
    tag: "Better work, together",
    body: "If the real decision happens after the meeting, the meeting is not doing its job. Make room for dissent before you close, name who owns the next step, and write down what was decided. Shared context is not admin: it is how teams move together.",
  },
  {
    id: 5,
    title: "What to automate — and what to keep human",
    excerpt: "A quick filter for deciding where AI helps and where your judgment matters most.",
    theme: "AI & Technology",
    format: "Article",
    length: "6 min read",
    date: "Dec 05, 2025",
    art: "art-tech",
    tag: "Use AI thoughtfully",
    body: "A good first candidate for automation is repetitive work with a clear definition of done. A poor candidate is work where context, empathy or accountability are the point. Try automating a small, reversible task, then review the result before you scale it.",
  },
  {
    id: 6,
    title: "How the best teams disagree without getting stuck",
    excerpt: "Healthy disagreement is a team skill, not a personality trait.",
    theme: "Leadership",
    format: "Video",
    length: "2 min",
    date: "Dec 02, 2025",
    art: "art-team",
    tag: "Make room for ideas",
    body: "Teams work through disagreement when it is safe to challenge an idea and clear how a decision gets made. Separate exploring options from choosing one. Invite the strongest counterargument, decide who owns the call, then commit as a team.",
  },
];

const featured = seedStories[0]!;
const filters = ["Everything", "Videos", "Articles"] as const;
type Filter = (typeof filters)[number];
const LOCAL_POSTS_KEY = "initprompt.local-posts";
const LOCAL_REACTIONS_KEY = "initprompt.local-reactions";
type ReactionCounts = Omit<ReactionCount, "story_id">;

const isTheme = (value: string): value is Theme =>
  value === "AI & Technology" ||
  value === "Leadership" ||
  value === "Career Growth" ||
  value === "Workplace Insights";

const isFormat = (value: string): value is Format => value === "Video" || value === "Article";

function postToStory(post: InitPromptPost): Story {
  if (!isTheme(post.theme) || !isFormat(post.format)) {
    throw new Error(`Post ${post.id} has an unsupported theme or format.`);
  }
  const artByTheme: Record<Theme, string> = {
    "AI & Technology": "art-orbit",
    Leadership: "art-leadership",
    "Career Growth": "art-growth",
    "Workplace Insights": "art-workplace",
  };
  return {
    id: post.id,
    title: post.title,
    excerpt: post.excerpt,
    theme: post.theme,
    format: post.format,
    length: `${post.duration_minutes} min${post.format === "Article" ? " read" : ""}`,
    date: new Date(post.published_at).toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }),
    art: artByTheme[post.theme],
    tag: post.tag,
    body: post.body,
    ...(post.video_url ? { videoUrl: post.video_url } : {}),
    ...(post.thumbnail_path && supabase
      ? {
          thumbnailPath: post.thumbnail_path,
          thumbnailUrl: supabase.storage
            .from(thumbnailBucket)
            .getPublicUrl(post.thumbnail_path).data.publicUrl,
        }
      : {}),
  };
}

function isLocalStory(value: unknown): value is Story {
  if (typeof value !== "object" || value === null) return false;
  const story = value as Record<string, unknown>;
  return (
    typeof story.id === "string" &&
    typeof story.title === "string" &&
    typeof story.excerpt === "string" &&
    typeof story.theme === "string" &&
    isTheme(story.theme) &&
    typeof story.format === "string" &&
    isFormat(story.format) &&
    typeof story.length === "string" &&
    typeof story.date === "string" &&
    typeof story.art === "string" &&
    typeof story.tag === "string" &&
    typeof story.body === "string" &&
    (story.videoUrl === undefined || typeof story.videoUrl === "string") &&
    (story.thumbnailUrl === undefined || typeof story.thumbnailUrl === "string") &&
    (story.thumbnailPath === undefined || typeof story.thumbnailPath === "string")
  );
}

function readLocalPosts(): Story[] {
  const raw = window.localStorage.getItem(LOCAL_POSTS_KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed) || !parsed.every(isLocalStory)) {
    throw new Error("Saved local posts are invalid. Clear this site's local storage and try again.");
  }
  return parsed;
}

function readLocalReactions(): Record<string, ReactionType> {
  const raw = window.localStorage.getItem(LOCAL_REACTIONS_KEY);
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Saved local reactions are invalid.");
  }
  const reactions: Record<string, ReactionType> = {};
  for (const [storyId, reaction] of Object.entries(parsed)) {
    if (reaction !== "like" && reaction !== "dislike") {
      throw new Error("Saved local reactions are invalid.");
    }
    reactions[storyId] = reaction;
  }
  return reactions;
}

function ReactionBar({
  storyId,
  counts,
  disabled,
  onReaction,
  className = "",
}: {
  storyId: number | string;
  counts: ReactionCounts;
  disabled: boolean;
  onReaction: (storyId: number | string, reaction: ReactionType) => void;
  className?: string;
}) {
  return (
    <div className={`reaction-bar ${className}`} role="group" aria-label="Rate this story">
      <button
        type="button"
        className={counts.user_reaction === "like" ? "reaction-button reaction-active" : "reaction-button"}
        aria-label={`Like, ${counts.likes} likes`}
        aria-pressed={counts.user_reaction === "like"}
        disabled={disabled}
        onClick={() => onReaction(storyId, "like")}
      >
        <ThumbsUp size={14} /> <span>{counts.likes}</span>
      </button>
      <button
        type="button"
        className={counts.user_reaction === "dislike" ? "reaction-button reaction-active reaction-negative" : "reaction-button reaction-negative"}
        aria-label={`Dislike, ${counts.dislikes} dislikes`}
        aria-pressed={counts.user_reaction === "dislike"}
        disabled={disabled}
        onClick={() => onReaction(storyId, "dislike")}
      >
        <ThumbsDown size={14} /> <span>{counts.dislikes}</span>
      </button>
    </div>
  );
}

function Logo({ small = false }: { small?: boolean }) {
  return (
    <a className={`brand ${small ? "brand-small" : ""}`} href="#top" aria-label="InitPrompt home">
      <span className="brand-word">Init<span>Prompt</span></span>
    </a>
  );
}

function App() {
  const isLocalHost = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const localDemoMode = import.meta.env.DEV && !supabase && isLocalHost;
  const [allStories, setAllStories] = useState<Story[]>(seedStories);
  const [activeTheme, setActiveTheme] = useState<Theme | "All themes">("All themes");
  const [activeFilter, setActiveFilter] = useState<Filter>("Everything");
  const [search, setSearch] = useState("");
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const [savedIds, setSavedIds] = useState<Array<number | string>>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"home" | "studio">("home");
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase || localDemoMode));
  const [contentError, setContentError] = useState<string | null>(null);
  const [reactionVisitorId, setReactionVisitorId] = useState<string | null>(null);
  const [reactionCounts, setReactionCounts] = useState<Record<string, ReactionCounts>>({});
  const [reactionBusy, setReactionBusy] = useState<string[]>([]);
  const [reactionError, setReactionError] = useState<string | null>(null);
  const isAdmin = user?.app_metadata.role === "admin";

  useEffect(() => {
    let active = true;
    if (!supabase) {
      if (localDemoMode) {
        try {
          setAllStories([...readLocalPosts(), ...seedStories]);
        } catch (error) {
          setContentError(error instanceof Error ? error.message : "Local posts could not be loaded.");
        }
        void fetch("/api/local-auth/session", { credentials: "same-origin", cache: "no-store" })
          .then(async (response) => {
            if (response.status === 401) return;
            const result: unknown = await response.json();
            if (!response.ok) throw new Error("Local publisher session could not be checked.");
            const localUser = authUserFromResponse(result);
            if (!localUser) throw new Error("Local publisher session response was invalid.");
            if (active) setUser(localUser);
          })
          .catch((error: unknown) => {
            if (active) {
              setAuthError(
                error instanceof Error ? error.message : "Local publisher session could not be checked.",
              );
            }
          })
          .finally(() => {
            if (active) setAuthLoading(false);
          });
      } else {
        setAuthLoading(false);
      }
      return () => {
        active = false;
      };
    }

    const client = supabase;
    const loadPublishedPosts = async () => {
      const { data, error } = await client
        .from("initprompt_posts")
        .select("*")
        .order("published_at", { ascending: false });
      if (!active) return;
      if (error) {
        setContentError(`Published posts could not be loaded: ${error.message}`);
        return;
      }
      try {
        setAllStories([...data.map(postToStory), ...seedStories]);
      } catch (mappingError) {
        setContentError(
          mappingError instanceof Error
            ? mappingError.message
            : "A published post has invalid data.",
        );
        return;
      }
      setContentError(null);
    };

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      if (!session) setActiveTab("home");
      setAuthLoading(false);
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(`Could not check your session: ${error.message}`);
      setUser(data.session?.user ?? null);
      setAuthLoading(false);
    });
    void loadPublishedPosts();

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [localDemoMode]);

  useEffect(() => {
    try {
      let visitorId = window.localStorage.getItem("initprompt.reaction-visitor");
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        window.localStorage.setItem("initprompt.reaction-visitor", visitorId);
      }
      setReactionVisitorId(visitorId);
    } catch (error) {
      setReactionError(
        error instanceof Error
          ? `Reactions could not be initialized: ${error.message}`
          : "Reactions could not be initialized.",
      );
    }
  }, []);

  useEffect(() => {
    if (!reactionVisitorId) return;
    let active = true;
    const storyIds = [...new Set(allStories.map((story) => String(story.id)))];
    const loadReactionCounts = async () => {
      try {
        const countsById: Record<string, ReactionCounts> = {};
        for (const storyId of storyIds) {
          countsById[storyId] = { likes: 0, dislikes: 0, user_reaction: null };
        }
        if (supabase) {
          for (let offset = 0; offset < storyIds.length; offset += 100) {
            const { data, error } = await supabase.rpc("get_initprompt_reaction_counts", {
              p_story_ids: storyIds.slice(offset, offset + 100),
              p_visitor_id: reactionVisitorId,
            });
            if (error) throw new Error(error.message);
            for (const row of data) {
              countsById[row.story_id] = {
                likes: Number(row.likes),
                dislikes: Number(row.dislikes),
                user_reaction: row.user_reaction,
              };
            }
          }
        } else {
          const localReactions = readLocalReactions();
          for (const [storyId, reaction] of Object.entries(localReactions)) {
            if (countsById[storyId]) {
              countsById[storyId] = {
                likes: reaction === "like" ? 1 : 0,
                dislikes: reaction === "dislike" ? 1 : 0,
                user_reaction: reaction,
              };
            }
          }
        }
        if (active) {
          setReactionCounts(countsById);
          setReactionError(null);
        }
      } catch (error) {
        if (active) {
          setReactionError(
            error instanceof Error ? `Reactions could not be loaded: ${error.message}` : "Reactions could not be loaded.",
          );
        }
      }
    };
    void loadReactionCounts();
    return () => {
      active = false;
    };
  }, [allStories, reactionVisitorId]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedStory(null);
        setAuthDialogOpen(false);
      }
      if (
        event.key === "/" &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLTextAreaElement)
      ) {
        event.preventDefault();
        document.querySelector<HTMLInputElement>(".search-field input")?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const filteredStories = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allStories.filter((story) => {
      const matchesTheme = activeTheme === "All themes" || story.theme === activeTheme;
      const matchesFormat =
        activeFilter === "Everything" ||
        (activeFilter === "Videos" && story.format === "Video") ||
        (activeFilter === "Articles" && story.format === "Article");
      const matchesSearch =
        !query ||
        `${story.title} ${story.excerpt} ${story.theme} ${story.tag}`.toLowerCase().includes(query);
      return matchesTheme && matchesFormat && matchesSearch;
    });
  }, [activeFilter, activeTheme, allStories, search]);

  const toggleSaved = (id: number | string) => {
    setSavedIds((current) =>
      current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id],
    );
  };

  const handleReaction = async (id: number | string, reaction: ReactionType) => {
    const storyId = String(id);
    if (reactionBusy.includes(storyId) || !reactionVisitorId) return;
    setReactionBusy((current) => [...current, storyId]);
    setReactionError(null);
    try {
      const currentReaction = reactionCounts[storyId]?.user_reaction ?? null;
      if (supabase) {
        const { data, error } = await supabase.rpc("set_initprompt_story_reaction", {
          p_story_id: storyId,
          p_visitor_id: reactionVisitorId,
          p_reaction: currentReaction === reaction ? "clear" : reaction,
        });
        if (error) throw new Error(error.message);
        const result = data[0];
        if (!result) throw new Error("The updated reaction count was not returned.");
        setReactionCounts((current) => ({ ...current, [storyId]: result }));
      } else {
        const localReactions = readLocalReactions();
        if (localReactions[storyId] === reaction) delete localReactions[storyId];
        else localReactions[storyId] = reaction;
        window.localStorage.setItem(LOCAL_REACTIONS_KEY, JSON.stringify(localReactions));
        const newReaction = localReactions[storyId] ?? null;
        setReactionCounts((current) => ({
          ...current,
          [storyId]: {
            likes: newReaction === "like" ? 1 : 0,
            dislikes: newReaction === "dislike" ? 1 : 0,
            user_reaction: newReaction,
          },
        }));
      }
    } catch (error) {
      setReactionError(
        error instanceof Error ? `Your reaction could not be saved: ${error.message}` : "Your reaction could not be saved.",
      );
    } finally {
      setReactionBusy((current) => current.filter((busyId) => busyId !== storyId));
    }
  };

  const setTheme = (theme: Theme | "All themes") => {
    setActiveTheme(theme);
    document.getElementById("library")?.scrollIntoView({ behavior: "smooth" });
  };

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (localDemoMode) {
        const response = await fetch("/api/local-auth/sign-in", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail.trim(), password: authPassword }),
        });
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            typeof result === "object" && result !== null && "error" in result &&
            typeof result.error === "string"
              ? result.error
              : "Publisher sign-in failed.";
          throw new Error(message);
        }
        const localUser = authUserFromResponse(result);
        if (!localUser) throw new Error("Local publisher sign-in response was invalid.");
        setUser(localUser);
      } else {
        if (!supabase) throw new Error("Supabase is not configured for publisher sign-in.");
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) throw new Error(`Publisher sign-in failed: ${error.message}`);
        setUser(data.user);
      }
      setAuthPassword("");
      setAuthDialogOpen(false);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Publisher sign-in failed.");
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    if (localDemoMode) {
      try {
        const response = await fetch("/api/local-auth/sign-out", {
          method: "POST",
          credentials: "same-origin",
        });
        if (!response.ok) throw new Error("Local publisher sign-out failed.");
        setUser(null);
        setActiveTab("home");
      } catch (error) {
        setAuthError(error instanceof Error ? error.message : "Local publisher sign-out failed.");
      }
      return;
    }
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(`Sign-out failed: ${error.message}`);
      return;
    }
    setUser(null);
    setActiveTab("home");
  };

  const publishStory = (story: Story) => {
    if (localDemoMode) {
      const localPosts = [story, ...readLocalPosts()];
      window.localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(localPosts));
    }
    setAllStories((current) => [story, ...current]);
    setContentError(null);
  };

  const updateStory = (story: Story) => {
    if (localDemoMode) {
      const localPosts = readLocalPosts().map((post) => (post.id === story.id ? story : post));
      window.localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(localPosts));
    }
    setAllStories((current) =>
      current.map((existing) => (existing.id === story.id ? story : existing)),
    );
    setContentError(null);
  };

  const deleteStory = (id: string) => {
    if (localDemoMode) {
      const localPosts = readLocalPosts().filter((post) => post.id !== id);
      window.localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(localPosts));
    }
    setAllStories((current) => current.filter((story) => story.id !== id));
    setSavedIds((current) => current.filter((savedId) => savedId !== id));
    setSelectedStory((current) => (current?.id === id ? null : current));
    setContentError(null);
  };

  return (
    <div id="top" className="site-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Logo />
          <button
            type="button"
            className="menu-toggle"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={21} /> : <ChevronDown size={21} />}
          </button>
          <nav className={menuOpen ? "main-nav nav-open" : "main-nav"} aria-label="Main navigation">
            <a href="#themes" onClick={() => { setActiveTab("home"); setMenuOpen(false); }}>Explore</a>
            <a href="#library" onClick={() => { setActiveTab("home"); setMenuOpen(false); }}>Library</a>
            <a href="#about" onClick={() => { setActiveTab("home"); setMenuOpen(false); }}>About</a>
            {isAdmin && (
              <button
                type="button"
                className={activeTab === "studio" ? "nav-action nav-action-active" : "nav-action"}
                onClick={() => { setActiveTab("studio"); setMenuOpen(false); }}
              >
                <FileText size={14} /> Studio
              </button>
            )}
            {user ? (
              <button type="button" className="nav-action" onClick={() => { void signOut(); setMenuOpen(false); }}>
                <LogOut size={14} /> Sign out
              </button>
            ) : (
              <button type="button" className="nav-action" onClick={() => { setAuthDialogOpen(true); setMenuOpen(false); }}>
                <LogIn size={14} /> Publisher sign in
              </button>
            )}
            <a className="nav-cta" href="#library" onClick={() => { setActiveTab("home"); setMenuOpen(false); }}>
              Find your next idea <ArrowUpRight size={15} />
            </a>
          </nav>
        </div>
      </header>
      {authError && !authDialogOpen && <p className="global-error" role="alert">{authError}</p>}

      <main>
        {isAdmin && user && activeTab === "studio" ? (
          <StudioPanel
            authorId={user.id}
            localMode={localDemoMode}
            stories={allStories.filter((story) => typeof story.id === "string")}
            onPublished={publishStory}
            onUpdated={updateStory}
            onDeleted={deleteStory}
          />
        ) : (
          <>
        <section className="hero">
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-inner">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-dot" /> Ideas for how we work</div>
              <h1>Sharper thinking<br /><span>on AI, leadership<br />and the way we work.</span></h1>
              <p className="hero-description">
                Clear thinking for a changing world. Short videos and useful reads on AI, leadership,
                career growth and the workplace.
              </p>
              <div className="hero-actions">
                <a className="button button-primary" href="#library">
                  Explore the library <ArrowRight size={17} />
                </a>
                <a className="button button-quiet" href="#themes">
                  What we cover <ArrowDown size={16} />
                </a>
              </div>
              <div className="hero-note">
                <span className="note-line" />
                <span>Thoughtful ideas, made practical.</span>
              </div>
            </div>
            <div className="hero-visual">
              <div className="visual-orbit orbit-one" />
              <div className="visual-orbit orbit-two" />
              <div className="visual-core"><i /></div>
              <div className="visual-node node-one"><Cpu size={17} /></div>
              <div className="visual-node node-two"><UsersRound size={17} /></div>
              <div className="visual-node node-three"><TrendingUp size={17} /></div>
              <div className="visual-node node-four"><BriefcaseBusiness size={17} /></div>
              <div className="floating-label label-top"><span className="label-dot" /> Curious by nature</div>
              <div className="floating-label label-bottom"><Sparkles size={14} /> Practical by design</div>
              <button
                type="button"
                className="featured-mini"
                onClick={() => setSelectedStory(featured)}
                aria-label={`Open featured story: ${featured.title}`}
              >
                <span className="mini-play"><Play size={14} fill="currentColor" /></span>
                <span className="mini-copy"><small>THIS WEEK'S IDEA</small><strong>Ask a better question.</strong></span>
                <ArrowUpRight className="mini-arrow" size={16} />
              </button>
            </div>
          </div>
          <div className="hero-bottom">
            <span>Independent thinking for the curious</span><span className="hero-bottom-line" /><span>Scroll to explore</span>
          </div>
        </section>

        <section id="themes" className="themes-section section-wrap">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Four ways in</p>
              <h2>Work is changing.<br className="mobile-break" /> <span>Let’s make sense of it.</span></h2>
            </div>
            <p className="section-intro">Big shifts, everyday questions, and useful ways forward — explore what matters to you.</p>
          </div>
          <div className="theme-grid">
            {themes.map(({ name, description, icon: Icon, count }) => (
              <button
                className={`theme-card ${activeTheme === name ? "theme-card-active" : ""}`}
                key={name}
                type="button"
                onClick={() => setTheme(name)}
              >
                <span className="theme-topline"><span className="theme-icon"><Icon size={19} /></span><span className="theme-count">{count}</span></span>
                <span className="theme-title">{name}</span>
                <span className="theme-description">{description}</span>
                <span className="theme-link">Explore theme <ArrowRight size={15} /></span>
              </button>
            ))}
          </div>
        </section>

        <section id="library" className="library-section">
          <div className="section-wrap">
            <div className="library-heading">
              <div>
                <p className="section-kicker">The InitPrompt library</p>
                <h2>Ideas worth <span>your time.</span></h2>
              </div>
              <p className="library-subtitle">A small, growing collection of clear thinking for your next conversation, decision or big idea.</p>
            </div>
            <div className="library-tools">
              <div className="filter-tabs" role="group" aria-label="Filter by format">
                {filters.map((filter) => (
                  <button
                    className={activeFilter === filter ? "filter-tab filter-active" : "filter-tab"}
                    key={filter}
                    type="button"
                    aria-pressed={activeFilter === filter}
                    onClick={() => setActiveFilter(filter)}
                  >
                    {filter === "Videos" && <Play size={13} fill="currentColor" />}
                    {filter === "Articles" && <FileText size={13} />}
                    {filter}
                  </button>
                ))}
              </div>
              <label className="search-field">
                <Search size={16} />
                <input
                  type="search"
                  placeholder="Search ideas..."
                  aria-label="Search stories"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                <kbd>/</kbd>
              </label>
            </div>
            <div className="theme-pills" role="group" aria-label="Filter by theme">
              <button
                type="button"
                className={activeTheme === "All themes" ? "theme-pill pill-active" : "theme-pill"}
                onClick={() => setActiveTheme("All themes")}
              >All themes</button>
              {themes.map(({ name }) => (
                <button
                  type="button"
                  key={name}
                  className={activeTheme === name ? "theme-pill pill-active" : "theme-pill"}
                  onClick={() => setActiveTheme(name)}
                >{name}</button>
              ))}
            </div>
            <div className="stories-grid" aria-live="polite">
              {filteredStories.map((story) => (
                <article className="story-card" key={story.id}>
                  <button
                    type="button"
                    className={`story-art ${story.art}${story.thumbnailUrl ? " has-thumbnail" : ""}`}
                    onClick={() => setSelectedStory(story)}
                    aria-label={`${story.format === "Video" ? "Watch" : "Read"} ${story.title}`}
                  >
                    {story.thumbnailUrl && <img className="story-thumbnail" src={story.thumbnailUrl} alt="" />}
                    <span className="art-label">{story.tag}</span>
                    <span className="art-decoration" aria-hidden="true"><i /><i /><i /></span>
                    <span className="art-bottom">
                      <span className="play-control">{story.format === "Video" ? <Play size={15} fill="currentColor" /> : <ArrowUpRight size={17} />}</span>
                      <span className="art-duration">{story.length}</span>
                    </span>
                  </button>
                  <div className="story-content">
                    <div className="story-meta">
                      <span>{story.theme}</span><i />{story.format === "Video" ? "Short video" : "Article"}
                    </div>
                    <button className="story-title" type="button" onClick={() => setSelectedStory(story)}>{story.title}</button>
                    <p className="story-excerpt">{story.excerpt}</p>
                    <div className="story-footer">
                      <span className="story-date">{story.date}</span>
                      <button
                        type="button"
                        className={savedIds.includes(story.id) ? "save-button saved" : "save-button"}
                        aria-label={savedIds.includes(story.id) ? `Remove ${story.title} from saved` : `Save ${story.title}`}
                        aria-pressed={savedIds.includes(story.id)}
                        onClick={() => toggleSaved(story.id)}
                      >
                        {savedIds.includes(story.id) ? <Check size={15} /> : <Bookmark size={15} />}
                      </button>
                    </div>
                    <ReactionBar
                      storyId={story.id}
                      counts={reactionCounts[String(story.id)] ?? { likes: 0, dislikes: 0, user_reaction: null }}
                      disabled={!reactionVisitorId || reactionBusy.includes(String(story.id))}
                      onReaction={(storyId, reaction) => { void handleReaction(storyId, reaction); }}
                      className="reaction-bar-card"
                    />
                  </div>
                </article>
              ))}
            </div>
            {contentError && <p className="studio-message studio-error" role="alert">{contentError}</p>}
            {reactionError && <p className="studio-message studio-error" role="alert">{reactionError}</p>}
            {filteredStories.length === 0 && (
              <div className="empty-state">
                <Search size={23} />
                <h3>No ideas found</h3>
                <p>Try a different search or clear your filters.</p>
                <button type="button" className="text-button" onClick={() => { setSearch(""); setActiveTheme("All themes"); setActiveFilter("Everything"); }}>Clear filters <ArrowRight size={15} /></button>
              </div>
            )}
            <div className="library-bottom">
              <span><span className="live-dot" /> A growing library of useful ideas</span>
              <button type="button" className="text-button" onClick={() => { setActiveTheme("All themes"); setActiveFilter("Everything"); setSearch(""); }}>
                {activeTheme !== "All themes" || activeFilter !== "Everything" || search ? "Show all stories" : `${allStories.length} ideas to explore`} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </section>

        <section id="about" className="about-section section-wrap">
          <div className="about-mark"><div className="about-ring" /></div>
          <div className="about-copy">
            <p className="section-kicker">A little about us</p>
            <h2>Make room for<br /><span>a better prompt.</span></h2>
            <p>InitPrompt is an independent space for fresh perspectives on the things shaping our work and lives. No noise. No jargon. Just thoughtful ideas you can take with you.</p>
            <a className="text-button" href="#themes">See what we explore <ArrowRight size={15} /></a>
          </div>
          <div className="about-stat">
            <span className="stat-number">4</span>
            <span className="stat-label">themes.<br />One curious community.</span>
            <span className="stat-dash" />
          </div>
        </section>
          </>
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div className="footer-main">
            <Logo small />
            <p>Better questions.<br />Better work.</p>
          </div>
          <div className="footer-links">
            <a href="#themes">Explore themes</a><a href="#library">The library</a><a href="#about">About InitPrompt</a>
          </div>
          <div className="footer-note">Made for the curious.<br /><span>© 2025 InitPrompt</span></div>
        </div>
      </footer>

      {selectedStory && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedStory(null); }}>
          <section className="story-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button type="button" className="modal-close" onClick={() => setSelectedStory(null)} aria-label="Close story"><X size={19} /></button>
            <div className={`modal-art ${selectedStory.art}${selectedStory.thumbnailUrl ? " has-thumbnail" : ""}`}>
              {selectedStory.thumbnailUrl && <img className="story-thumbnail" src={selectedStory.thumbnailUrl} alt="" />}
              <span className="art-label">{selectedStory.tag}</span>
              <span className="modal-symbol">{selectedStory.format === "Video" ? <Play size={25} fill="currentColor" /> : <FileText size={24} />}</span>
              <span className="art-duration"><Clock3 size={13} /> {selectedStory.length}</span>
            </div>
            <div className="modal-body">
              <div className="story-meta"><span>{selectedStory.theme}</span><i />{selectedStory.format === "Video" ? "Short video" : "Article"}</div>
              <h2 id="modal-title">{selectedStory.title}</h2>
              <p className="modal-excerpt">{selectedStory.excerpt}</p>
              <div className="modal-rule" />
              {selectedStory.format === "Article"
                ? <FormattedArticle text={selectedStory.body} />
                : <p className="modal-text">{selectedStory.body}</p>}
              {selectedStory.format === "Video" && selectedStory.videoUrl && (
                <a className="button button-primary modal-video-link" href={selectedStory.videoUrl} target="_blank" rel="noreferrer">
                  Watch video <ArrowUpRight size={15} />
                </a>
              )}
              {reactionError && <p className="studio-message studio-error" role="alert">{reactionError}</p>}
              <ReactionBar
                storyId={selectedStory.id}
                counts={reactionCounts[String(selectedStory.id)] ?? { likes: 0, dislikes: 0, user_reaction: null }}
                disabled={!reactionVisitorId || reactionBusy.includes(String(selectedStory.id))}
                onReaction={(storyId, reaction) => { void handleReaction(storyId, reaction); }}
                className="reaction-bar-modal"
              />
              <div className="modal-byline"><span>InitPrompt editorial<span className="byline-date">{selectedStory.date}</span></span></div>
            </div>
          </section>
        </div>
      )}
      {authDialogOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setAuthDialogOpen(false); setAuthError(null); } }}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button type="button" className="modal-close" onClick={() => { setAuthDialogOpen(false); setAuthError(null); }} aria-label="Close sign-in"><X size={19} /></button>
            <span className="auth-icon"><LogIn size={20} /></span>
            <p className="section-kicker">Publisher access</p>
            <h2 id="auth-title">Publisher sign in</h2>
            <p className="auth-description">Sign in with your publisher email and password.</p>
            {localDemoMode ? (
              <p className="studio-message studio-error" role="status">
                Local development sign-in is checked by the dev server. Posts are saved in this browser and are not shared.
              </p>
            ) : !supabase ? (
              <p className="studio-message studio-error" role="status">
                Supabase is not configured for this deployment. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in the deployment build environment.
              </p>
            ) : null}
            {authError && <p className="studio-message studio-error" role="alert">{authError}</p>}
            <form className="auth-form" onSubmit={signIn}>
              <label className="studio-field">
                <span>Email</span>
                <input type="email" autoComplete="username" required disabled={(!supabase && !localDemoMode) || authBusy} value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} />
              </label>
              <label className="studio-field">
                <span>Password</span>
                <input type="password" autoComplete="current-password" required disabled={(!supabase && !localDemoMode) || authBusy} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} />
              </label>
              <button type="submit" className="button button-primary auth-submit" disabled={(!supabase && !localDemoMode) || authBusy || authLoading}>
                {authBusy ? "Signing in…" : "Sign in"} {!authBusy && <ArrowRight size={16} />}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
