import { useEffect, useMemo, useState } from "react";
import { ID, Permission, Query, Role } from "appwrite";
import {
  Eye,
  EyeOff,
  Flag,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  ThumbsUp,
  VolumeX,
  X,
} from "lucide-react";
import { isAppwriteConfigured, TABLE_IDS, tablesDB, APPWRITE_CONFIG } from "../lib/appwrite";
import { formatRelativeTime } from "../lib/url";
import type {
  AuthUser,
  CommunityComment,
  CommunityPost,
  CommunityTopic,
  ReportReason,
} from "../types/spotin";

interface CommunitiesProps {
  user: AuthUser | null;
  onOpenAuth: () => void;
  onNotify?: (message: string) => void;
}

export const COMMUNITY_TOPICS: ReadonlyArray<CommunityTopic> = [
  "Anime Hub",
  "Movies & Cinema",
  "Series & Streaming",
  "Local Hangouts & Offers",
  "Sports Talk",
];

const REPORT_REASONS: ReadonlyArray<{ id: ReportReason; label: string; hint: string }> = [
  { id: "spam", label: "Spam", hint: "Repeated promotions, bots, or off-topic clutter." },
  { id: "harassment", label: "Harassment", hint: "Abusive, threatening, or disrespectful behavior." },
  { id: "piracy link", label: "Piracy link", hint: "Unauthorized streams, torrents, or illegal downloads." },
  { id: "inaccurate offer", label: "Inaccurate offer", hint: "Expired promo, fake venue, or misleading terms." },
];

const nowOffsetIso = (hoursAgo: number) =>
  new Date(Date.now() - hoursAgo * 3_600_000).toISOString();

const PREVIEW_POSTS: ReadonlyArray<CommunityPost> = [
  {
    id: "post_anime_1",
    topic: "Anime Hub",
    title: "Winter cour standouts worth following week-to-week",
    body: "Loving how tight the pacing has been on the new sci-fi mystery premieres this season. Drop your spoiler-free episode-one impressions below—please tag plot twists before posting!",
    authorName: "Arjun K.",
    isSpoiler: false,
    likes: 28,
    createdAt: nowOffsetIso(3),
    source: "preview",
    comments: [
      {
        id: "c_anime_1",
        authorName: "Meera R.",
        body: "The sound design in episode 2 completely caught me off guard—reminded me of classic late-night thrillers.",
        createdAt: nowOffsetIso(2),
      },
    ],
  },
  {
    id: "post_anime_spoiler",
    topic: "Anime Hub",
    title: "Episode 8 ending reveal — did anyone catch the train sign?",
    body: "Right before the final cut, the station destination switches back to the protagonist's hometown from episode 1—confirming the entire mid-season arc was a loop before the treaty vote.",
    authorName: "Nikhil V.",
    isSpoiler: true,
    likes: 19,
    createdAt: nowOffsetIso(7),
    source: "preview",
    comments: [],
  },
  {
    id: "post_movies_1",
    topic: "Movies & Cinema",
    title: "Best single-screen or IMAX auditoriums for night shows?",
    body: "Comparing projection brightness and seating angles across Hyderabad, Bengaluru, and Visakhapatnam. Which halls actually keep the lobby quiet and start trailers on time?",
    authorName: "Sanya D.",
    isSpoiler: false,
    likes: 34,
    createdAt: nowOffsetIso(11),
    source: "preview",
    comments: [
      {
        id: "c_movies_1",
        authorName: "Karthik M.",
        body: "Middle rows F–H at the downtown laser screen have been consistently great with zero glare.",
        createdAt: nowOffsetIso(9),
      },
    ],
  },
  {
    id: "post_series_1",
    topic: "Series & Streaming",
    title: "Which returning drama surprised you most after a long break?",
    body: "Sometimes a two-year gap between seasons hurts momentum, yet a few shows came back sharper than ever. Looking for grounded mysteries or slow-burn thrillers to queue in my Watchlist.",
    authorName: "Priya N.",
    isSpoiler: false,
    likes: 16,
    createdAt: nowOffsetIso(18),
    source: "preview",
    comments: [],
  },
  {
    id: "post_local_1",
    topic: "Local Hangouts & Offers",
    title: "Confirmed: weekday acoustic evenings near Beach Road cafes",
    body: "Visited two cafes along the waterfront last Friday—no cover charge with a regular coffee order and great seating before 7 PM. Always double-check store hours before heading out.",
    authorName: "Rohan S.",
    isSpoiler: false,
    likes: 22,
    createdAt: nowOffsetIso(24),
    source: "preview",
    comments: [],
  },
  {
    id: "post_sports_1",
    topic: "Sports Talk",
    title: "Weekend watch-party thread: cricket + evening football slate",
    body: "Three headline fixtures line up back-to-back this weekend. Which matches are you pinning in the Sports tab, and any quiet coffee shops screening games legally?",
    authorName: "Vikram T.",
    isSpoiler: false,
    likes: 25,
    createdAt: nowOffsetIso(14),
    source: "preview",
    comments: [],
  },
];

function stripControlChars(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function CommunitiesPage({ user, onOpenAuth, onNotify }: CommunitiesProps) {
  const [selectedTopic, setSelectedTopic] = useState<CommunityTopic | "All">("All");
  const [posts, setPosts] = useState<CommunityPost[]>(() => [...PREVIEW_POSTS]);
  const [storageMode, setStorageMode] = useState<"appwrite" | "preview">("preview");
  const [loadingRemote, setLoadingRemote] = useState(false);

  const [revealedSpoilerIds, setRevealedSpoilerIds] = useState<string[]>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [mutedIds, setMutedIds] = useState<string[]>([]);
  const [expandedPostIds, setExpandedPostIds] = useState<string[]>(["post_anime_1"]);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Composer state
  const [composerTopic, setComposerTopic] = useState<CommunityTopic>("Anime Hub");
  const [composerTitle, setComposerTitle] = useState("");
  const [composerBody, setComposerBody] = useState("");
  const [composerSpoiler, setComposerSpoiler] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);

  // Report modal state
  const [reportingPost, setReportingPost] = useState<CommunityPost | null>(null);
  const [reportReason, setReportReason] = useState<ReportReason>("spam");
  const [reportNote, setReportNote] = useState("");
  const [reportedIds, setReportedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isAppwriteConfigured) return;
    let active = true;

    const loadPosts = async () => {
      setLoadingRemote(true);
      try {
        const res = await tablesDB.listRows({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: TABLE_IDS.posts,
          queries: [Query.orderDesc("$createdAt"), Query.limit(40)],
        });

        if (!active) return;

        if (res.rows.length > 0) {
          const remote: CommunityPost[] = res.rows.map((row) => {
            const rawTopic = String(row.topic ?? "Movies & Cinema");
            const topic = COMMUNITY_TOPICS.includes(rawTopic as CommunityTopic)
              ? (rawTopic as CommunityTopic)
              : "Movies & Cinema";
            return {
              id: row.$id,
              topic,
              title: String(row.title ?? "Untitled Discussion"),
              body: String(row.body ?? ""),
              authorName: String(row.author_name ?? "SpotIn Member"),
              isSpoiler: Boolean(row.is_spoiler),
              likes: Number(row.likes ?? 0) || 0,
              createdAt: String(row.$createdAt ?? new Date().toISOString()),
              source: "appwrite",
              comments: [],
            };
          });
          setPosts(remote);
          setStorageMode("appwrite");
        }
      } catch {
        // Keep curated preview gracefully if posts table is not created yet
        if (active) setStorageMode("preview");
      } finally {
        if (active) setLoadingRemote(false);
      }
    };

    void loadPosts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!reportingPost) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReportingPost(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [reportingPost]);

  const topicCounts = useMemo(() => {
    const counts: Record<string, number> = { All: 0 };
    for (const topic of COMMUNITY_TOPICS) counts[topic] = 0;
    for (const post of posts) {
      if (mutedIds.includes(post.id)) continue;
      counts.All = (counts.All ?? 0) + 1;
      counts[post.topic] = (counts[post.topic] ?? 0) + 1;
    }
    return counts;
  }, [posts, mutedIds]);

  const visiblePosts = useMemo(
    () =>
      posts.filter((post) => {
        if (mutedIds.includes(post.id)) return false;
        return selectedTopic === "All" || post.topic === selectedTopic;
      }),
    [posts, selectedTopic, mutedIds]
  );

  const toggleSpoiler = (postId: string) => {
    setRevealedSpoilerIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const toggleLike = (postId: string) => {
    setLikedIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const toggleMute = (postId: string) => {
    setMutedIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
    onNotify?.("Discussion muted for this session.");
  };

  const toggleComments = (postId: string) => {
    setExpandedPostIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const handleAddComment = (postId: string) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    const text = stripControlChars(commentDrafts[postId] ?? "");
    if (text.length < 2) return;

    const newComment: CommunityComment = {
      id: `cmt_${Date.now()}`,
      authorName: user.name?.trim() || user.email.split("@")[0] || "Member",
      body: text,
      createdAt: new Date().toISOString(),
    };

    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? { ...post, comments: [...post.comments, newComment] }
          : post
      )
    );
    setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
    if (!expandedPostIds.includes(postId)) {
      setExpandedPostIds((prev) => [...prev, postId]);
    }
    onNotify?.("Comment added to thread.");
  };

  const handleCreatePost = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }

    const title = stripControlChars(composerTitle);
    const body = composerBody.trim();
    if (title.length < 4) {
      setComposerError("Please enter a title of at least 4 characters.");
      return;
    }
    if (body.length < 10) {
      setComposerError("Please write at least 10 characters in your post.");
      return;
    }

    setComposerError(null);
    setSubmittingPost(true);
    const authorName = user.name?.trim() || user.email.split("@")[0] || "Member";

    try {
      if (isAppwriteConfigured) {
        try {
          const created = await tablesDB.createRow({
            databaseId: APPWRITE_CONFIG.databaseId,
            tableId: TABLE_IDS.posts,
            rowId: ID.unique(),
            data: {
              topic: composerTopic,
              title,
              body,
              author_name: authorName,
              author_id: user.$id,
              is_spoiler: composerSpoiler,
              likes: 0,
            },
            permissions: [
              Permission.read(Role.any()),
              Permission.update(Role.user(user.$id)),
              Permission.delete(Role.user(user.$id)),
            ],
          });

          const newPost: CommunityPost = {
            id: created.$id,
            topic: composerTopic,
            title,
            body,
            authorName,
            isSpoiler: composerSpoiler,
            likes: 0,
            createdAt: created.$createdAt || new Date().toISOString(),
            source: "appwrite",
            comments: [],
          };
          setPosts((prev) => [newPost, ...prev]);
          setStorageMode("appwrite");
          onNotify?.("Discussion posted!");
        } catch {
          const localPost: CommunityPost = {
            id: `local_${Date.now()}`,
            topic: composerTopic,
            title,
            body,
            authorName,
            isSpoiler: composerSpoiler,
            likes: 0,
            createdAt: new Date().toISOString(),
            source: "preview",
            comments: [],
          };
          setPosts((prev) => [localPost, ...prev]);
          setStorageMode("preview");
          onNotify?.("Posted for this session.");
        }
      } else {
        const localPost: CommunityPost = {
          id: `local_${Date.now()}`,
          topic: composerTopic,
          title,
          body,
          authorName,
          isSpoiler: composerSpoiler,
          likes: 0,
          createdAt: new Date().toISOString(),
          source: "preview",
          comments: [],
        };
        setPosts((prev) => [localPost, ...prev]);
        onNotify?.("Posted for this session.");
      }

      setComposerTitle("");
      setComposerBody("");
      setComposerSpoiler(false);
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleSubmitReport = (event: React.FormEvent) => {
    event.preventDefault();
    if (!reportingPost) return;
    setReportedIds((prev) =>
      prev.includes(reportingPost.id) ? prev : [...prev, reportingPost.id]
    );
    setReportingPost(null);
    setReportNote("");
    setReportReason("spam");
    onNotify?.("Report submitted for moderation review.");
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 border-b border-[var(--border)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[var(--accent)]">
            Topic Discussions
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[var(--text)] sm:text-4xl">
            Communities
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
            Moderated spaces for anime, cinema, streaming series, verified local spots,
            and sports talk with built-in spoiler controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
          {mutedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setMutedIds([])}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-medium text-[var(--text)] transition-colors hover:border-[var(--accent)]/60"
            >
              Restore {mutedIds.length} muted
            </button>
          )}
          <span className="font-mono tabular-nums">
            {storageMode === "appwrite"
              ? "Live updates"
              : loadingRemote
                ? "Refreshing..."
                : "Featured picks for you"}
          </span>
        </div>
      </div>

      {/* Community Guidelines */}
      <div
        role="note"
        className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[var(--accent-secondary)]/30 bg-[var(--accent-secondary)]/10 px-4 py-3.5 text-xs leading-relaxed text-[var(--text)]"
      >
        <div className="flex items-start gap-2.5">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]"
            aria-hidden={true}
          />
          <p>
            <strong className="font-semibold">Community Guidelines:</strong> No piracy
            links, no spam or self-promotion floods, and no personal info (phone numbers,
            addresses, or payment details). Tag plot twists as spoilers.
          </p>
        </div>
      </div>

      {/* Topic Filters */}
      <div
        role="group"
        aria-label="Filter discussions by topic"
        className="flex flex-wrap items-center gap-2"
      >
        {(["All", ...COMMUNITY_TOPICS] as const).map((topic) => {
          const active = selectedTopic === topic;
          return (
            <button
              key={topic}
              type="button"
              onClick={() => setSelectedTopic(topic)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--accent)]/50 hover:text-[var(--text)]"
              }`}
            >
              <span>{topic}</span>
              <span className="ml-1.5 font-mono text-[11px] tabular-nums opacity-75">
                {topicCounts[topic] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Create Post Composer */}
      <section
        aria-label="Start a discussion"
        className="spotin-card rounded-2xl p-5 sm:p-6"
      >
        {user ? (
          <form onSubmit={(e) => void handleCreatePost(e)} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-[var(--text)]">
                Start a Discussion
              </h2>
              <select
                aria-label="Select topic"
                value={composerTopic}
                onChange={(e) => setComposerTopic(e.target.value as CommunityTopic)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
              >
                {COMMUNITY_TOPICS.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              maxLength={140}
              value={composerTitle}
              onChange={(e) => setComposerTitle(e.target.value)}
              placeholder="Discussion headline..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />

            <textarea
              rows={3}
              maxLength={1200}
              value={composerBody}
              onChange={(e) => setComposerBody(e.target.value)}
              placeholder="Share your thoughts cleanly (no piracy links or personal info)..."
              className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
            />

            {composerError && (
              <p
                role="alert"
                className="text-xs font-medium text-rose-600 dark:text-rose-300"
              >
                {composerError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--muted)]">
                <input
                  type="checkbox"
                  checked={composerSpoiler}
                  onChange={(e) => setComposerSpoiler(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--accent)]"
                />
                <span>Mark as spoiler (blur until clicked)</span>
              </label>

              <button
                type="submit"
                disabled={submittingPost}
                className="spotin-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden={true} />
                <span>{submittingPost ? "Posting..." : "Post Discussion"}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Lock
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]"
                aria-hidden={true}
              />
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text)]">
                  Sign in to post or comment
                </h2>
                <p className="mt-0.5 text-xs text-[var(--muted)]">
                  Guest Mode can browse discussions, reveal spoilers, and report unsafe
                  posts. Create an account to join threads.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="spotin-btn-primary rounded-xl px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Sign in / Register
            </button>
          </div>
        )}
      </section>

      {/* Posts Feed */}
      {visiblePosts.length === 0 ? (
        <div className="spotin-card rounded-2xl p-8 text-center text-sm text-[var(--muted)]">
          No visible posts in this topic right now.
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const isRevealed = revealedSpoilerIds.includes(post.id);
            const isBlurred = post.isSpoiler && !isRevealed;
            const isLiked = likedIds.includes(post.id);
            const isReported = reportedIds.includes(post.id);
            const commentsOpen = expandedPostIds.includes(post.id);
            const likeCount = post.likes + (isLiked ? 1 : 0);

            return (
              <article key={post.id} className="spotin-card rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                  <span>
                    {post.topic}
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[var(--text)]">{post.authorName}</span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatRelativeTime(post.createdAt)}
                    </span>
                    {post.isSpoiler && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-semibold text-[var(--accent-secondary)]">
                          Spoiler
                        </span>
                      </>
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleMute(post.id)}
                    aria-label={`Mute post "${post.title}"`}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[var(--muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                  >
                    <VolumeX className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Mute</span>
                  </button>
                </div>

                <h2 className="mt-2 font-display text-xl font-semibold text-[var(--text)]">
                  {post.title}
                </h2>

                <div className="relative mt-3">
                  <p
                    className={`text-sm leading-relaxed text-[var(--muted)] transition-all duration-200 ${
                      isBlurred ? "select-none blur-md" : ""
                    }`}
                  >
                    {post.body}
                  </p>

                  {isBlurred && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-[var(--surface)]/35">
                      <button
                        type="button"
                        onClick={() => toggleSpoiler(post.id)}
                        className="spotin-btn-primary inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>Reveal Spoiler</span>
                      </button>
                    </div>
                  )}
                </div>

                {post.isSpoiler && isRevealed && (
                  <button
                    type="button"
                    onClick={() => toggleSpoiler(post.id)}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Hide Spoiler</span>
                  </button>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleLike(post.id)}
                      aria-pressed={isLiked}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isLiked
                          ? "border-[var(--accent)]/50 bg-[var(--accent)]/12 text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)]"
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5" aria-hidden={true} />
                      <span className="font-mono tabular-nums">{likeCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleComments(post.id)}
                      aria-expanded={commentsOpen}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] transition-colors hover:text-[var(--text)] whitespace-nowrap shrink-0"
                    >
                      <MessageSquare className="h-3.5 w-3.5" aria-hidden={true} />
                      <span className="font-mono tabular-nums">
                        {post.comments.length}{" "}
                        {post.comments.length === 1 ? "Comment" : "Comments"}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isReported}
                    onClick={() => setReportingPost(post)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isReported
                        ? "text-[var(--accent-secondary)] cursor-default"
                        : "text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-300"
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>{isReported ? "Reported" : "Report"}</span>
                  </button>
                </div>

                {commentsOpen && (
                  <div className="mt-4 space-y-3 border-t border-[var(--border)] pt-4">
                    {post.comments.length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">
                        No replies yet. Be the first to add a thoughtful note.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {post.comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="border-b border-[var(--border)] pb-3 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                              <span className="font-medium text-[var(--text)]">
                                {comment.authorName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatRelativeTime(comment.createdAt)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                              {comment.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={400}
                        disabled={!user}
                        value={commentDrafts[post.id] ?? ""}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddComment(post.id);
                          }
                        }}
                        placeholder={
                          user
                            ? "Write a respectful reply..."
                            : "Sign in to reply to this thread"
                        }
                        className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddComment(post.id)}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text)] transition-colors hover:border-[var(--accent)]/60 hover:text-[var(--accent)] whitespace-nowrap shrink-0"
                      >
                        {user ? "Reply" : "Sign in"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Report Modal */}
      {reportingPost && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setReportingPost(null);
          }}
        >
          <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:p-6">
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border)] sm:hidden"
            />
            <button
              type="button"
              onClick={() => setReportingPost(null)}
              aria-label="Close report dialog"
              className="absolute right-3.5 top-3.5 inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:text-[var(--text)] active:scale-[0.96] sm:right-4 sm:top-4 sm:h-9 sm:w-9"
            >
              <X className="h-4 w-4" aria-hidden={true} />
            </button>

            <h2
              id="report-modal-title"
              className="font-display text-xl font-bold text-[var(--text)] pr-10"
            >
              Report Discussion
            </h2>
            <p className="mt-1 line-clamp-1 text-xs text-[var(--muted)]">
              {reportingPost.title}
            </p>

            <form onSubmit={handleSubmitReport} className="mt-4 space-y-3">
              {REPORT_REASONS.map((reason) => {
                const checked = reportReason === reason.id;
                return (
                  <label
                    key={reason.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition-colors ${
                      checked
                        ? "border-[var(--accent)] bg-[var(--accent)]/10"
                        : "border-[var(--border)] bg-[var(--surface-elevated)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="report-reason"
                      value={reason.id}
                      checked={checked}
                      onChange={() => setReportReason(reason.id)}
                      className="mt-0.5 accent-[var(--accent)]"
                    />
                    <span>
                      <span className="block font-semibold text-[var(--text)]">
                        {reason.label}
                      </span>
                      <span className="mt-0.5 block text-[var(--muted)]">
                        {reason.hint}
                      </span>
                    </span>
                  </label>
                );
              })}

              <textarea
                rows={2}
                maxLength={300}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
                placeholder="Optional context for moderators..."
                className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReportingPost(null)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="spotin-btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default CommunitiesPage;
