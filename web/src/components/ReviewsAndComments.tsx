import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Heart,
  MessageSquare,
  Pencil,
  Reply,
  Star,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import {
  addComment,
  addReply,
  deleteReview,
  getCommentsForTarget,
  getReviewsForTarget,
  getWatchedEpisode,
  reportComment,
  reportReview,
  saveReview,
  setWatchedEpisode,
  toggleCommentLike,
  toggleReviewHelpful,
} from "../lib/data/SpotinDataAdapter";
import { formatRelativeTime } from "../lib/url";
import type {
  ReviewTag,
  SocialTargetType,
  ThreadedComment,
  UserReview,
} from "../types/spotin";

const REVIEW_TAGS: ReadonlyArray<ReviewTag> = [
  "Must Watch",
  "Regional Gem",
  "Rewatch",
  "Skip",
];

interface ReviewsAndCommentsProps {
  targetType: SocialTargetType;
  targetId: string;
  currentUserId: string;
  currentUserName: string;
  onNotify?: (message: string) => void;
  onBeforePersist?: () => void;
  onRatingChange?: (average: number | null, count: number) => void;
}

export function ReviewsAndComments({
  targetType,
  targetId,
  currentUserId,
  currentUserName,
  onNotify,
  onBeforePersist,
  onRatingChange,
}: ReviewsAndCommentsProps) {
  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [comments, setComments] = useState<ThreadedComment[]>([]);
  const [activeTab, setActiveTab] = useState<"reviews" | "comments">("reviews");

  // Review composer
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [reviewTag, setReviewTag] = useState<ReviewTag | null>(null);
  const [reviewBody, setReviewBody] = useState("");
  const [reviewSpoiler, setReviewSpoiler] = useState(false);

  // Comment composer
  const [commentBody, setCommentBody] = useState("");
  const [commentSpoiler, setCommentSpoiler] = useState(false);
  const [commentEpisode, setCommentEpisode] = useState<string>("");
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");

  // Spoiler reveals & episode check-in
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [watchedEp, setWatchedEp] = useState<number>(0);

  const isEpisodic = targetType === "anime" || targetType === "series";

  useEffect(() => {
    setReviews(getReviewsForTarget(targetType, targetId));
    setComments(getCommentsForTarget(targetType, targetId));
    setWatchedEp(isEpisodic ? getWatchedEpisode(targetId) : 0);
    setEditingReviewId(null);
    setReviewBody("");
    setReviewTag(null);
    setCommentBody("");
    setReplyingToId(null);
  }, [targetType, targetId, isEpisodic]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return null;
    return Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1));
  }, [reviews]);

  const onRatingChangeRef = useRef(onRatingChange);
  useEffect(() => {
    onRatingChangeRef.current = onRatingChange;
  });

  useEffect(() => {
    onRatingChangeRef.current?.(averageRating, reviews.length);
  }, [averageRating, reviews.length]);

  const totalCommentCount = useMemo(
    () => comments.reduce((acc, c) => acc + 1 + c.replies.length, 0),
    [comments]
  );

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSaveReview = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = reviewBody.trim();
    onBeforePersist?.();
    saveReview({
      id: editingReviewId ?? undefined,
      targetType,
      targetId,
      authorId: currentUserId,
      authorName: currentUserName,
      rating,
      body: clean,
      tag: reviewTag,
      isSpoiler: reviewSpoiler,
    });
    setReviews(getReviewsForTarget(targetType, targetId));
    setReviewBody("");
    setReviewTag(null);
    setReviewSpoiler(false);
    setEditingReviewId(null);
    onNotify?.(
      editingReviewId
        ? "Rating & review updated."
        : clean
          ? "Thanks for sharing your review!"
          : `Saved your ${rating}/5 rating!`
    );
  };

  const handleEditReview = (review: UserReview) => {
    setEditingReviewId(review.id);
    setRating(review.rating);
    setReviewTag(review.tag ?? null);
    setReviewBody(review.body);
    setReviewSpoiler(review.isSpoiler);
  };

  const handleDeleteReview = (reviewId: string) => {
    deleteReview(reviewId);
    setReviews(getReviewsForTarget(targetType, targetId));
    onNotify?.("Review removed.");
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = commentBody.trim();
    if (!clean) return;
    const epNum = commentEpisode.trim() ? Number(commentEpisode) : null;
    addComment({
      targetType,
      targetId,
      authorId: currentUserId,
      authorName: currentUserName,
      body: clean,
      isSpoiler: commentSpoiler,
      episodeNumber: epNum && Number.isFinite(epNum) && epNum > 0 ? Math.floor(epNum) : null,
    });
    setComments(getCommentsForTarget(targetType, targetId));
    setCommentBody("");
    setCommentSpoiler(false);
    setCommentEpisode("");
    onNotify?.("Comment posted.");
  };

  const handleAddReply = (commentId: string) => {
    const clean = replyBody.trim();
    if (!clean) return;
    addReply(commentId, {
      authorId: currentUserId,
      authorName: currentUserName,
      body: clean,
      isSpoiler: false,
    });
    setComments(getCommentsForTarget(targetType, targetId));
    setReplyBody("");
    setReplyingToId(null);
  };

  const handleMarkEpisode = (nextEp: number) => {
    const saved = setWatchedEpisode(targetId, nextEp);
    setWatchedEp(saved);
    onNotify?.(`Checked in through Episode ${saved}.`);
  };

  return (
    <section
      aria-label="Ratings, reviews, and comments"
      className="space-y-4 border-t border-[var(--border)] pt-5"
    >
      {/* Header + Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl bg-[var(--surface-elevated)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("reviews")}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "reviews"
                ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            <Star className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
            <span>Reviews ({reviews.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("comments")}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "comments"
                ? "bg-[var(--surface)] text-[var(--text)] shadow-sm"
                : "text-[var(--muted)] hover:text-[var(--text)]"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden={true} />
            <span>Comments ({totalCommentCount})</span>
          </button>
        </div>

        {averageRating !== null && (
          <p className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[var(--text)]">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden={true} />
            <span className="font-semibold">{averageRating.toFixed(1)} / 5</span>
            <span className="text-[var(--muted)]">({(averageRating * 2).toFixed(1)}/10 · {reviews.length})</span>
          </p>
        )}
      </div>

      {/* Episode Check-In for Anime & Series */}
      {isEpisodic && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[var(--text)]">
            <CheckCircle2 className="h-4 w-4 text-[var(--accent)] shrink-0" aria-hidden={true} />
            <span>
              {watchedEp > 0
                ? `Unlocked discussion up to Ep ${watchedEp}`
                : "Check in to hide spoilers for later episodes"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {watchedEp > 0 && (
              <button
                type="button"
                onClick={() => handleMarkEpisode(watchedEp - 1)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-medium text-[var(--muted)] hover:text-[var(--text)]"
              >
                -1
              </button>
            )}
            <button
              type="button"
              onClick={() => handleMarkEpisode(watchedEp + 1)}
              className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-[var(--accent-fg)]"
            >
              Mark Ep {watchedEp + 1} Watched
            </button>
          </div>
        </div>
      )}

      {/* REVIEWS TAB */}
      {activeTab === "reviews" && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveReview}
            className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text)]">
                {editingReviewId ? "Edit your review" : "Rate & write a review"}
              </span>
              <div className="flex items-center gap-1" role="group" aria-label="Select star rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} star${star === 1 ? "" : "s"}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-[var(--muted)]/60"
                      }`}
                      aria-hidden={true}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Optional quick reaction tag */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Optional review tag">
              {REVIEW_TAGS.map((tag) => {
                const active = reviewTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setReviewTag((prev) => (prev === tag ? null : tag))}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      active ? "spotin-chip-active" : "spotin-chip-inactive"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={2}
              value={reviewBody}
              maxLength={1200}
              onChange={(e) => setReviewBody(e.target.value)}
              placeholder="Optional: share what stood out, acting, music, or a quick tip..."
              className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent-soft)] focus:outline-none sm:text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--muted)]">
                <input
                  type="checkbox"
                  checked={reviewSpoiler}
                  onChange={(e) => setReviewSpoiler(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>Contains spoilers</span>
              </label>

              <div className="flex items-center gap-2">
                {editingReviewId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReviewId(null);
                      setReviewTag(null);
                      setReviewBody("");
                    }}
                    className="spotin-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="spotin-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
                >
                  {editingReviewId
                    ? "Save Changes"
                    : reviewBody.trim()
                      ? "Post Review"
                      : `Submit ${rating}★ Rating`}
                </button>
              </div>
            </div>
          </form>

          {reviews.length === 0 ? (
            <p className="py-3 text-center text-xs text-[var(--muted)]">
              No reviews yet — be the first to rate this!
            </p>
          ) : (
            <ul className="space-y-3">
              {reviews.map((review) => {
                const isOwn = review.authorId === currentUserId;
                const blurred = review.isSpoiler && !revealedIds.has(review.id);
                return (
                  <li
                    key={review.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-[var(--text)]">
                          {review.authorName}
                          <span className="ml-2 font-mono font-normal tabular-nums text-[var(--muted)]">
                            {formatRelativeTime(review.createdAt)}
                          </span>
                        </p>
                        {review.tag && (
                          <span className="rounded-full border border-[var(--btn-secondary-border)] bg-[var(--btn-secondary-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--btn-secondary-text)]">
                            {review.tag}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-amber-400">
                        <Star className="h-3.5 w-3.5 fill-amber-400" aria-hidden={true} />
                        <span>{review.rating}/5</span>
                      </span>
                    </div>

                    {review.body ? (
                      blurred ? (
                        <button
                          type="button"
                          onClick={() => toggleReveal(review.id)}
                          className="spotin-btn-secondary mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden={true} />
                          <span>Spoiler hidden — tap to reveal</span>
                        </button>
                      ) : (
                        <p className="mt-2 leading-relaxed text-[var(--text)]/90">{review.body}</p>
                      )
                    ) : null}

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
                      <button
                        type="button"
                        onClick={() => {
                          toggleReviewHelpful(review.id);
                          setReviews(getReviewsForTarget(targetType, targetId));
                        }}
                        className={`inline-flex items-center gap-1 hover:text-[var(--text)] ${
                          review.helpfulByMe ? "font-semibold text-[var(--accent)]" : ""
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" aria-hidden={true} />
                        <span>Helpful ({review.helpfulCount})</span>
                      </button>

                      {isOwn && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleEditReview(review)}
                            className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden={true} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReview(review.id)}
                            className="inline-flex items-center gap-1 hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden={true} />
                            <span>Delete</span>
                          </button>
                        </>
                      )}

                      {!isOwn && (
                        <button
                          type="button"
                          onClick={() => {
                            reportReview(review.id);
                            setReviews(getReviewsForTarget(targetType, targetId));
                            onNotify?.("Thanks — review flagged for moderation.");
                          }}
                          className="inline-flex items-center gap-1 hover:text-rose-500"
                        >
                          <Flag className="h-3 w-3" aria-hidden={true} />
                          <span>{review.reported ? "Reported" : "Report"}</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* COMMENTS TAB */}
      {activeTab === "comments" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddComment}
            className="space-y-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4"
          >
            <textarea
              rows={2}
              value={commentBody}
              maxLength={800}
              onChange={(e) => setCommentBody(e.target.value)}
              placeholder="Join the conversation..."
              className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none sm:text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--muted)]">
                  <input
                    type="checkbox"
                    checked={commentSpoiler}
                    onChange={(e) => setCommentSpoiler(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>Spoiler</span>
                </label>
                {isEpisodic && (
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={commentEpisode}
                    onChange={(e) => setCommentEpisode(e.target.value)}
                    placeholder="Ep #"
                    aria-label="Episode number"
                    className="w-16 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)] placeholder:text-[var(--muted)]"
                  />
                )}
              </div>
              <button
                type="submit"
                disabled={!commentBody.trim()}
                className="spotin-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
              >
                Post Comment
              </button>
            </div>
          </form>

          {comments.length === 0 ? (
            <p className="py-3 text-center text-xs text-[var(--muted)]">
              No comments yet — start the thread!
            </p>
          ) : (
            <ul className="space-y-3">
              {comments.map((comment) => {
                const lockedByEpisode =
                  isEpisodic &&
                  typeof comment.episodeNumber === "number" &&
                  comment.episodeNumber > watchedEp;
                const blurred =
                  (comment.isSpoiler || lockedByEpisode) && !revealedIds.has(comment.id);

                return (
                  <li
                    key={comment.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[var(--text)]">
                        {comment.authorName}
                        {comment.episodeNumber ? (
                          <span className="ml-1.5 font-normal text-[var(--accent)]">
                            · Ep {comment.episodeNumber}
                          </span>
                        ) : null}
                      </p>
                      <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">
                        {formatRelativeTime(comment.createdAt)}
                      </span>
                    </div>

                    {blurred ? (
                      <button
                        type="button"
                        onClick={() => toggleReveal(comment.id)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden={true} />
                        <span>
                          {lockedByEpisode
                            ? `Episode ${comment.episodeNumber} spoiler — tap to peek`
                            : "Spoiler hidden — tap to reveal"}
                        </span>
                      </button>
                    ) : (
                      <p className="mt-2 leading-relaxed text-[var(--text)]/90">
                        {comment.body}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--muted)]">
                      <button
                        type="button"
                        onClick={() => {
                          toggleCommentLike(comment.id);
                          setComments(getCommentsForTarget(targetType, targetId));
                        }}
                        className={`inline-flex items-center gap-1 hover:text-[var(--text)] ${
                          comment.likedByMe ? "font-semibold text-[var(--accent)]" : ""
                        }`}
                      >
                        <Heart className="h-3 w-3" aria-hidden={true} />
                        <span>{comment.likes}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReplyingToId((prev) =>
                            prev === comment.id ? null : comment.id
                          )
                        }
                        className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                      >
                        <Reply className="h-3 w-3" aria-hidden={true} />
                        <span>Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          reportComment(comment.id);
                          setComments(getCommentsForTarget(targetType, targetId));
                          onNotify?.("Thanks — comment flagged for review.");
                        }}
                        className="inline-flex items-center gap-1 hover:text-rose-500"
                      >
                        <Flag className="h-3 w-3" aria-hidden={true} />
                        <span>{comment.reported ? "Reported" : "Report"}</span>
                      </button>
                    </div>

                    {/* 1-Level Threaded Replies */}
                    {comment.replies.length > 0 && (
                      <ul className="mt-3 space-y-2 border-t border-[var(--border)]/70 pl-3 pt-2.5">
                        {comment.replies.map((reply) => (
                          <li key={reply.id} className="space-y-0.5">
                            <p className="text-[11px] font-semibold text-[var(--text)]">
                              {reply.authorName}
                              <span className="ml-1.5 font-mono font-normal tabular-nums text-[var(--muted)]">
                                {formatRelativeTime(reply.createdAt)}
                              </span>
                            </p>
                            <p className="text-xs text-[var(--text)]/85">{reply.body}</p>
                          </li>
                        ))}
                      </ul>
                    )}

                    {replyingToId === comment.id && (
                      <div className="mt-3 flex items-center gap-2">
                        <input
                          type="text"
                          value={replyBody}
                          maxLength={600}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="Write a reply..."
                          className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddReply(comment.id)}
                          disabled={!replyBody.trim()}
                          className="spotin-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                        >
                          Send
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
