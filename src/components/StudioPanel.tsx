import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowRight, Check, FileText, Pencil, Play, Send, Trash2, X } from "lucide-react";
import { ArticleBodyEditor } from "./ArticleContent";
import { themes, type Story } from "../lib/stories";
import { supabase, thumbnailBucket, type InitPromptPost } from "../lib/supabase";

type StudioPanelProps = {
  authorId: string;
  localMode: boolean;
  stories: Story[];
  onPublished: (story: Story) => void;
  onUpdated: (story: Story) => void;
  onDeleted: (id: string) => void;
};

function postToStory(post: InitPromptPost): Story {
  const theme = themes.find((item) => item.name === post.theme);
  if (!theme || (post.format !== "Article" && post.format !== "Video")) {
    throw new Error(`Post ${post.id} has an unsupported theme or format.`);
  }
  return {
    id: post.id,
    title: post.title,
    excerpt: post.excerpt,
    theme: theme.name,
    format: post.format,
    length: `${post.duration_minutes} min${post.format === "Article" ? " read" : ""}`,
    date: new Date(post.published_at).toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }),
    art: theme.art,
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

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("The thumbnail could not be read."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("The thumbnail could not be read."));
    reader.readAsDataURL(file);
  });
}

export function StudioPanel({
  authorId,
  localMode,
  stories,
  onPublished,
  onUpdated,
  onDeleted,
}: StudioPanelProps) {
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [theme, setTheme] = useState<(typeof themes)[number]["name"]>(themes[0].name);
  const [format, setFormat] = useState<"Article" | "Video">("Article");
  const [duration, setDuration] = useState("4");
  const [tag, setTag] = useState("");
  const [body, setBody] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [removeThumbnail, setRemoveThumbnail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const thumbnailInput = useRef<HTMLInputElement>(null);
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!thumbnailFile) {
      setThumbnailPreviewUrl(null);
      return;
    }
    const previewUrl = URL.createObjectURL(thumbnailFile);
    setThumbnailPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [thumbnailFile]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setExcerpt("");
    setTheme(themes[0].name);
    setFormat("Article");
    setDuration("4");
    setTag("");
    setBody("");
    setVideoUrl("");
    setThumbnailUrl(null);
    setThumbnailFile(null);
    setRemoveThumbnail(false);
    if (thumbnailInput.current) thumbnailInput.current.value = "";
    setError(null);
    setPublished(false);
  };

  const editStory = (story: Story) => {
    setEditingId(String(story.id));
    setTitle(story.title);
    setExcerpt(story.excerpt);
    setTheme(story.theme);
    setFormat(story.format);
    setDuration(String(Number.parseInt(story.length, 10) || 1));
    setTag(story.tag);
    setBody(story.body);
    setVideoUrl(story.videoUrl ?? "");
    setThumbnailUrl(story.thumbnailUrl ?? null);
    setThumbnailFile(null);
    setRemoveThumbnail(false);
    if (thumbnailInput.current) thumbnailInput.current.value = "";
    setError(null);
    setPublished(false);
    document.getElementById("studio-title")?.scrollIntoView({ behavior: "smooth" });
  };

  const selectThumbnail = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
    const maxSize = localMode ? 1024 * 1024 : 5 * 1024 * 1024;
    if (!acceptedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size > maxSize) {
      setError(localMode
        ? "Local preview thumbnails must be 1 MB or smaller."
        : "Thumbnails must be 5 MB or smaller.");
      event.currentTarget.value = "";
      return;
    }
    setThumbnailFile(file);
    setRemoveThumbnail(false);
    setError(null);
  };

  const clearThumbnail = () => {
    setThumbnailFile(null);
    setThumbnailUrl(null);
    setRemoveThumbnail(true);
    if (thumbnailInput.current) thumbnailInput.current.value = "";
  };

  const savePost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase && !localMode) {
      setError("Supabase is not configured. Add the project URL and anon key to .env.local.");
      return;
    }

    setSaving(true);
    setError(null);
    setPublished(false);
    if (localMode) {
      try {
        const existingStory = stories.find((story) => String(story.id) === editingId);
        if (editingId && !existingStory) {
          throw new Error("This post is no longer available. Refresh the page and try again.");
        }
        const savedThumbnailUrl = thumbnailFile
          ? await fileToDataUrl(thumbnailFile)
          : removeThumbnail
            ? undefined
            : thumbnailUrl ?? undefined;
        const story: Story = {
          id: existingStory?.id ?? crypto.randomUUID(),
          title: title.trim(),
          excerpt: excerpt.trim(),
          theme,
          format,
          length: `${Number(duration)} min${format === "Article" ? " read" : ""}`,
          date: existingStory?.date ?? new Date().toLocaleDateString("en-US", {
            month: "short",
            day: "2-digit",
            year: "numeric",
          }),
          art: themes.find((item) => item.name === theme)?.art ?? "art-orbit",
          tag: tag.trim(),
          body: body.trim(),
          ...(format === "Video" && videoUrl.trim() ? { videoUrl: videoUrl.trim() } : {}),
          ...(savedThumbnailUrl ? { thumbnailUrl: savedThumbnailUrl } : {}),
        };
        if (editingId) onUpdated(story);
        else onPublished(story);
        setThumbnailUrl(savedThumbnailUrl ?? null);
        setThumbnailFile(null);
        setRemoveThumbnail(false);
      } catch (saveError) {
        setError(
          saveError instanceof Error
            ? `Could not save this local post: ${saveError.message}`
            : "Could not save this local post.",
        );
        setSaving(false);
        return;
      }
      setSaving(false);
      if (!editingId) resetForm();
      setPublished(true);
      return;
    }

    if (!supabase) {
      setSaving(false);
      setError("Supabase is not configured.");
      return;
    }
    let uploadedPath: string | null = null;
    try {
      const editingStory = editingId
        ? stories.find((story) => String(story.id) === editingId)
        : undefined;
      if (editingId && !editingStory) {
        throw new Error("This post is no longer available. Refresh the page and try again.");
      }
      const postId = editingId ?? crypto.randomUUID();
      let finalThumbnailPath = removeThumbnail ? null : editingStory?.thumbnailPath ?? null;
      if (thumbnailFile) {
        const path = `${postId}/${crypto.randomUUID()}`;
        const { error: uploadError } = await supabase.storage
          .from(thumbnailBucket)
          .upload(path, thumbnailFile, {
            cacheControl: "3600",
            contentType: thumbnailFile.type,
            upsert: false,
          });
        if (uploadError) throw new Error(`Could not upload this thumbnail: ${uploadError.message}`);
        uploadedPath = path;
        finalThumbnailPath = path;
      }
      const values = {
        title: title.trim(),
        excerpt: excerpt.trim(),
        body: body.trim(),
        theme,
        format,
        duration_minutes: Number(duration),
        tag: tag.trim(),
        video_url: format === "Video" && videoUrl.trim() ? videoUrl.trim() : null,
        thumbnail_path: finalThumbnailPath,
      };
      if (editingId) {
        const { data, error: updateError } = await supabase
          .from("initprompt_posts")
          .update(values)
          .eq("id", editingId)
          .select()
          .single();
        if (updateError) throw new Error(`Could not update this post: ${updateError.message}`);
        const updatedStory = postToStory(data);
        onUpdated(updatedStory);
        setThumbnailUrl(updatedStory.thumbnailUrl ?? null);
        setThumbnailFile(null);
        setRemoveThumbnail(false);
        setPublished(true);
        if (
          editingStory?.thumbnailPath &&
          (removeThumbnail || uploadedPath) &&
          editingStory.thumbnailPath !== finalThumbnailPath
        ) {
          const { error: cleanupError } = await supabase.storage
            .from(thumbnailBucket)
            .remove([editingStory.thumbnailPath]);
          if (cleanupError) {
            setError(`Post saved, but its previous thumbnail could not be removed: ${cleanupError.message}`);
          }
        }
      } else {
        const { data, error: publishError } = await supabase
          .from("initprompt_posts")
          .insert({ ...values, id: postId, author_id: authorId })
          .select()
          .single();
        if (publishError) throw new Error(`Could not publish this post: ${publishError.message}`);
        const newStory = postToStory(data);
        onPublished(newStory);
        setThumbnailUrl(newStory.thumbnailUrl ?? null);
        setThumbnailFile(null);
        setRemoveThumbnail(false);
        resetForm();
        setPublished(true);
      }
    } catch (saveError) {
      let message = saveError instanceof Error ? saveError.message : "Could not save this post.";
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from(thumbnailBucket)
          .remove([uploadedPath]);
        if (cleanupError) {
          message += ` Thumbnail cleanup failed: ${cleanupError.message}`;
        }
      }
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const deleteStory = async (story: Story) => {
    const id = String(story.id);
    if (!window.confirm(`Delete "${story.title}"? This cannot be undone.`)) return;
    setSaving(true);
    setError(null);
    try {
      if (!localMode) {
        if (!supabase) throw new Error("Supabase is not configured.");
        const { error: deleteError } = await supabase
          .from("initprompt_posts")
          .delete()
          .eq("id", id);
        if (deleteError) throw new Error(`Could not delete this post: ${deleteError.message}`);
      }
      onDeleted(id);
      if (editingId === id) resetForm();
      if (!localMode && story.thumbnailPath && supabase) {
        const { error: cleanupError } = await supabase.storage
          .from(thumbnailBucket)
          .remove([story.thumbnailPath]);
        if (cleanupError) {
          throw new Error(`Post deleted, but its thumbnail could not be removed: ${cleanupError.message}`);
        }
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this post.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="studio-page section-wrap" aria-labelledby="studio-title">
      <div className="studio-heading">
        <div>
          <p className="section-kicker">Publisher workspace</p>
          <h1 id="studio-title">{editingId ? "Edit post." : "Manage your posts."}</h1>
          <p>Create, update, or remove published articles and videos.</p>
        </div>
        <span className={localMode ? "studio-admin-badge studio-demo-badge" : "studio-admin-badge"}>
          <Check size={14} /> {localMode ? "Local preview" : "Admin access"}
        </span>
      </div>

      {localMode && (
        <p className="studio-message studio-error" role="status">
          Local preview only: changes are saved in this browser and are not published to Supabase.
        </p>
      )}

      <form className="studio-form" onSubmit={savePost}>
        <div className="studio-form-heading">
          <span className="studio-form-icon">{editingId ? <Pencil size={18} /> : <FileText size={18} />}</span>
          <div><h2>{editingId ? "Edit post details" : "Create a post"}</h2><p>All four themes are available for every format.</p></div>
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
            <span>YouTube or Facebook link <small>Optional</small></span>
            <input type="url" maxLength={500} value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://www.youtube.com/… or facebook.com/…" />
          </label>
        )}

        <div className="studio-field">
          <label htmlFor="post-thumbnail">Thumbnail image <small>Optional · JPG, PNG, WebP</small></label>
          <input
            ref={thumbnailInput}
            id="post-thumbnail"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={selectThumbnail}
          />
          <small>{localMode ? "Local preview: up to 1 MB. Supabase uploads: up to 5 MB." : "Up to 5 MB. This image appears on the post card."}</small>
          {(thumbnailPreviewUrl || thumbnailUrl) && !removeThumbnail && (
            <div className="studio-thumbnail-preview">
              <img src={thumbnailPreviewUrl ?? thumbnailUrl ?? ""} alt="Selected post thumbnail preview" />
              <button type="button" className="studio-manage-button studio-delete-button" onClick={clearThumbnail} disabled={saving}>
                <Trash2 size={14} /> Remove thumbnail
              </button>
            </div>
          )}
        </div>

        <label className="studio-field">
          <span>{format === "Video" ? "Video notes / transcript" : "Article content"}</span>
          {format === "Article" ? (
            <ArticleBodyEditor value={body} onChange={setBody} />
          ) : (
            <textarea required minLength={10} rows={8} value={body} onChange={(event) => setBody(event.target.value)} placeholder="Add a transcript or a short summary to accompany the video." />
          )}
        </label>

        {error && <p className="studio-message studio-error" role="alert">{error}</p>}
        {published && <p className="studio-message studio-success" role="status"><Check size={16} /> {editingId ? "Post updated." : localMode ? "Post saved locally and added to the library." : "Post published. It is now available in the public library."}</p>}

        <div className="studio-form-footer">
          <p><span>{format === "Video" ? <Play size={14} /> : <FileText size={14} />}</span> {editingId ? "Changes will be visible immediately." : localMode ? "This post will be saved in this browser." : "This post will be published immediately."}</p>
          <div className="studio-form-actions">
            {editingId && <button type="button" className="button button-quiet" onClick={resetForm} disabled={saving}><X size={15} /> Cancel edit</button>}
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? "Saving…" : editingId ? "Save changes" : "Publish post"} {saving ? null : <>{editingId ? <Check size={15} /> : <><Send size={15} /><ArrowRight size={15} /></>}</>}
            </button>
          </div>
        </div>
      </form>

      <section className="studio-posts" aria-labelledby="studio-posts-title">
        <div className="studio-posts-heading">
          <div><p className="section-kicker">Published content</p><h2 id="studio-posts-title">Manage existing posts</h2></div>
          <span>{stories.length} {stories.length === 1 ? "post" : "posts"}</span>
        </div>
        {stories.length ? (
          <ul className="studio-post-list">
            {stories.map((story) => (
              <li className="studio-post-row" key={story.id}>
                <div className="studio-post-copy">
                  <strong>{story.title}</strong>
                  <span>{story.theme} · {story.format} · {story.date}</span>
                </div>
                <div className="studio-post-actions">
                  <button type="button" className="studio-manage-button" onClick={() => editStory(story)} disabled={saving} aria-label={`Edit ${story.title}`}>
                    <Pencil size={14} /> Edit
                  </button>
                  <button type="button" className="studio-manage-button studio-delete-button" onClick={() => { void deleteStory(story); }} disabled={saving} aria-label={`Delete ${story.title}`}>
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="studio-empty-posts">No publisher posts yet. Publish one above to manage it here.</p>
        )}
      </section>
    </section>
  );
}
