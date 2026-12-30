import { useState, type FormEvent } from "react";
import { ArrowRight, Check, FileText, Play, Send } from "lucide-react";
import { themes, type Story } from "../lib/stories";
import { supabase } from "../lib/supabase";

type StudioPanelProps = {
  authorId: string;
  localMode: boolean;
  onPublished: (story: Story) => void;
};

export function StudioPanel({ authorId, localMode, onPublished }: StudioPanelProps) {
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [theme, setTheme] = useState<(typeof themes)[number]["name"]>(themes[0].name);
  const [format, setFormat] = useState<"Article" | "Video">("Article");
  const [duration, setDuration] = useState("4");
  const [tag, setTag] = useState("");
  const [body, setBody] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(false);

  const publish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase && !localMode) {
      setError("Supabase is not configured. Add the project URL and anon key to .env.local.");
      return;
    }

    setSaving(true);
    setError(null);
    setPublished(false);
    if (localMode) {
      const story: Story = {
        id: crypto.randomUUID(),
        title: title.trim(),
        excerpt: excerpt.trim(),
        theme,
        format,
        length: `${Number(duration)} min${format === "Article" ? " read" : ""}`,
        date: new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "2-digit",
          year: "numeric",
        }),
        art: themes.find((item) => item.name === theme)?.art ?? "art-orbit",
        tag: tag.trim(),
        body: body.trim(),
        ...(format === "Video" && videoUrl.trim() ? { videoUrl: videoUrl.trim() } : {}),
      };
      try {
        onPublished(story);
      } catch (publishError) {
        setError(
          publishError instanceof Error
            ? `Could not save this local post: ${publishError.message}`
            : "Could not save this local post.",
        );
        setSaving(false);
        return;
      }
      setSaving(false);
      setTitle("");
      setExcerpt("");
      setTag("");
      setBody("");
      setVideoUrl("");
      setPublished(true);
      return;
    }

    if (!supabase) {
      setSaving(false);
      setError("Supabase is not configured.");
      return;
    }
    const { data, error: publishError } = await supabase
      .from("initprompt_posts")
      .insert({
        title: title.trim(),
        excerpt: excerpt.trim(),
        body: body.trim(),
        theme,
        format,
        duration_minutes: Number(duration),
        tag: tag.trim(),
        video_url: format === "Video" && videoUrl.trim() ? videoUrl.trim() : null,
        author_id: authorId,
      })
      .select()
      .single();
    setSaving(false);

    if (publishError) {
      setError(`Could not publish this post: ${publishError.message}`);
      return;
    }

    const story: Story = {
      id: data.id,
      title: data.title,
      excerpt: data.excerpt,
      theme: data.theme as Story["theme"],
      format: data.format as Story["format"],
      length: `${data.duration_minutes} min${data.format === "Article" ? " read" : ""}`,
      date: new Date(data.published_at).toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
        timeZone: "UTC",
      }),
      art: themes.find((item) => item.name === data.theme)?.art ?? "art-orbit",
      tag: data.tag,
      body: data.body,
      ...(data.video_url ? { videoUrl: data.video_url } : {}),
    };
    onPublished(story);
    setTitle("");
    setExcerpt("");
    setTag("");
    setBody("");
    setVideoUrl("");
    setPublished(true);
  };

  return (
    <section className="studio-page section-wrap" aria-labelledby="studio-title">
      <div className="studio-heading">
        <div>
          <p className="section-kicker">Publisher workspace</p>
          <h1 id="studio-title">Create a new post.</h1>
          <p>Publish a clear article or short video to any InitPrompt theme.</p>
        </div>
        <span className={localMode ? "studio-admin-badge studio-demo-badge" : "studio-admin-badge"}>
          <Check size={14} /> {localMode ? "Local preview" : "Admin access"}
        </span>
      </div>

      {localMode && (
        <p className="studio-message studio-error" role="status">
          Local preview only: posts are stored in this browser and are not published to Supabase.
        </p>
      )}

      <form className="studio-form" onSubmit={publish}>
        <div className="studio-form-heading">
          <span className="studio-form-icon"><FileText size={18} /></span>
          <div><h2>Post details</h2><p>All four themes are available for every format.</p></div>
        </div>

        <label className="studio-field">
          <span>Title</span>
          <input required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Give your idea a clear title" />
        </label>

        <label className="studio-field">
          <span>Short description</span>
          <textarea required maxLength={240} rows={2} value={excerpt} onChange={(event) => setExcerpt(event.target.value)} placeholder="What will someone take away from this?" />
        </label>

        <div className="studio-form-row">
          <label className="studio-field">
            <span>Theme</span>
            <select value={theme} onChange={(event) => setTheme(event.target.value as typeof theme)}>
              {themes.map((item) => <option value={item.name} key={item.name}>{item.name}</option>)}
            </select>
          </label>
          <label className="studio-field">
            <span>Format</span>
            <select value={format} onChange={(event) => setFormat(event.target.value as typeof format)}>
              <option value="Article">Article</option>
              <option value="Video">Short video</option>
            </select>
          </label>
        </div>

        <div className="studio-form-row">
          <label className="studio-field">
            <span>{format === "Video" ? "Video length (minutes)" : "Reading time (minutes)"}</span>
            <input type="number" min="1" max="120" required value={duration} onChange={(event) => setDuration(event.target.value)} />
          </label>
          <label className="studio-field">
            <span>Card label</span>
            <input required maxLength={40} value={tag} onChange={(event) => setTag(event.target.value)} placeholder="e.g. A better way to work" />
          </label>
        </div>

        {format === "Video" && (
          <label className="studio-field">
            <span>Video link <small>Optional</small></span>
            <input type="url" maxLength={500} value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://…" />
          </label>
        )}

        <label className="studio-field">
          <span>{format === "Video" ? "Video notes / transcript" : "Article content"}</span>
          <textarea required minLength={10} rows={8} value={body} onChange={(event) => setBody(event.target.value)} placeholder={format === "Video" ? "Add a transcript or a short summary to accompany the video." : "Write the article content here."} />
        </label>

        {error && <p className="studio-message studio-error" role="alert">{error}</p>}
        {published && <p className="studio-message studio-success" role="status"><Check size={16} /> {localMode ? "Post saved locally and added to the library." : "Post published. It is now available in the public library."}</p>}

        <div className="studio-form-footer">
          <p><span>{format === "Video" ? <Play size={14} /> : <FileText size={14} />}</span> {localMode ? "This post will be saved in this browser." : "This post will be published immediately."}</p>
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? "Publishing…" : "Publish post"} {saving ? null : <><Send size={15} /><ArrowRight size={15} /></>}
          </button>
        </div>
      </form>
    </section>
  );
}
