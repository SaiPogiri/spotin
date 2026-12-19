import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Database,
  FileText,
  Flag,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";

export type LegalSectionId = "terms" | "privacy" | "sources";

interface LegalPageProps {
  initialSection?: LegalSectionId;
  onBack?: () => void;
  onOpenCommunities?: () => void;
}

const SECTIONS: Array<{ id: LegalSectionId; label: string }> = [
  { id: "terms", label: "Terms & Conditions" },
  { id: "privacy", label: "Privacy Policy" },
  { id: "sources", label: "Sources & Acknowledgements" },
];

export function LegalPage({
  initialSection,
  onBack,
  onOpenCommunities,
}: LegalPageProps) {
  const [activeSection, setActiveSection] = useState<LegalSectionId>(
    initialSection ?? "terms"
  );
  const [reportSubmitted, setReportSubmitted] = useState(false);

  useEffect(() => {
    const hash = window.location.hash.replace("#", "").toLowerCase();
    const target: LegalSectionId | null =
      hash === "privacy" || hash === "sources" || hash === "terms"
        ? hash
        : initialSection ?? null;

    if (target) {
      setActiveSection(target);
      const timer = window.setTimeout(() => {
        document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return () => window.clearTimeout(timer);
    }

    const path = window.location.pathname.toLowerCase();
    if (path.startsWith("/privacy")) {
      setActiveSection("privacy");
      document.getElementById("privacy")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (path.startsWith("/terms")) {
      setActiveSection("terms");
      document.getElementById("terms")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return undefined;
  }, [initialSection]);

  const jumpTo = (id: LegalSectionId) => {
    setActiveSection(id);
    try {
      window.history.replaceState({}, "", `/legal#${id}`);
    } catch {
      // Ignore history restriction in embedded frames
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-12">
      {/* Header Card */}
      <div className="spotin-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Built by Spotin</span>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] transition hover:border-[var(--accent)] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
          Terms, Privacy &amp; Sources
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          Discover. Rate. Gather. Spotin is an independent discovery, ratings, reviews, and
          community event platform built and owned by Spotin. Below are our plain-English terms,
          privacy commitments, and data source acknowledgements.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
          <span className="font-medium text-[var(--text)]">
            © 2026 Spotin. All rights reserved.
          </span>
          <span>Last updated: December 2026</span>
        </div>

        <nav aria-label="Legal sections" className="mt-5 flex flex-wrap gap-2">
          {SECTIONS.map((section) => {
            const isActive = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => jumpTo(section.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] ${
                  isActive
                    ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--text)]"
                }`}
              >
                {section.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* 1. Terms & Conditions */}
      <section id="terms" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[var(--text)]">
              Terms &amp; Conditions
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[var(--muted)]">
            Last updated: December 2026
          </span>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-[var(--muted)]">
          <div>
            <h3 className="flex items-center gap-2 font-semibold text-[var(--text)]">
              <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              About Spotin
            </h3>
            <p className="mt-1.5">
              Spotin is an independent discovery, ratings, reviews, and community event platform
              built by Spotin for audiences across India and beyond. Spotin does{" "}
              <strong className="text-[var(--text)]">not</strong> host or stream full movies,
              shows, or anime episodes, and does <strong className="text-[var(--text)]">not</strong>{" "}
              sell event tickets directly.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">Listings &amp; Accuracy</h3>
            <p className="mt-1.5">
              Event dates, venues, prices, offers, and release schedules come from public sources
              and organiser or community submissions and may change or be cancelled at any time.
              Always verify final details, entry fees, and eligibility on the official source page
              or directly with the venue before attending or paying.
            </p>
          </div>

          <div>
            <h3 className="flex items-center gap-2 font-semibold text-[var(--text)]">
              <Users className="h-4 w-4 text-violet-400" aria-hidden="true" />
              User Content &amp; Conduct
            </h3>
            <p className="mt-1.5">
              You retain ownership of the reviews, comments, saved lists, and submitted events you
              create on Spotin, while granting Spotin a non-exclusive permission to display and
              organize them inside the platform. Keep the community respectful: no spam, hate
              speech, harassment, illegal content, unauthorized stream links, or fake and misleading
              event listings. Never post phone numbers, payment details, or private home addresses
              in public fields.
            </p>
          </div>

          <div>
            <h3 className="flex items-center gap-2 font-semibold text-[var(--text)]">
              <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Private &amp; Group Events
            </h3>
            <p className="mt-1.5">
              Organisers of private, invite-only events (such as apartments, gated societies,
              friend groups, families, or clubs) are solely responsible for whom they share invite
              links or codes with, guest screening, and venue safety.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">Moderation &amp; Takedown</h3>
            <p className="mt-1.5">
              Spotin may review submissions, update listing statuses (such as verification pending,
              date changed, or cancelled), or hide and remove reported or policy-violating listings,
              reviews, and comments to keep discovery accurate and safe for everyone.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">External Links &amp; Liability</h3>
            <p className="mt-1.5">
              Links to official booking platforms, trailers, publisher articles, and Google Maps
              directions are governed by those third-party sites. Spotin is provided &ldquo;as
              is&rdquo; without warranties regarding third-party venues, pricing, transactions, or
              event outcomes.
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4">
            <h3 className="flex items-center gap-2 font-semibold text-[var(--text)]">
              <Flag className="h-4 w-4 text-rose-400" aria-hidden="true" />
              Changes &amp; Contact
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              We may update these terms as Spotin grows. The latest version date is always listed
              at the top of this page (Last updated: December 2026). To report an inaccurate
              listing, request a takedown, or reach Spotin, use the{" "}
              <strong className="text-[var(--text)]">Report Issue</strong> option inside any event
              or title card, or report directly from Communities.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setReportSubmitted(true);
                  if (onOpenCommunities) {
                    onOpenCommunities();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[#061018] transition hover:opacity-90 active:scale-[0.98]"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Report / Contact Spotin</span>
              </button>
              {reportSubmitted && !onOpenCommunities && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Open any listing and tap &ldquo;Report Issue&rdquo; to send details straight to our team.
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Privacy Policy */}
      <section id="privacy" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5 text-emerald-400" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[var(--text)]">
              Privacy Policy
            </h2>
          </div>
          <span className="text-[11px] font-medium text-[var(--muted)]">
            Last updated: December 2026
          </span>
        </div>

        <div className="mt-5 space-y-5 text-sm leading-relaxed text-[var(--muted)]">
          <div>
            <h3 className="font-semibold text-[var(--text)]">Location Data</h3>
            <p className="mt-1.5">
              Spotin does <strong className="text-[var(--text)]">not</strong> continuously track
              your GPS in the background. Your device location is requested only when you explicitly
              tap <strong className="text-[var(--text)]">Use My Location</strong> to discover nearby
              events and calculate distances for your current session. Manual city selection is
              always available at any time.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">What We Store</h3>
            <p className="mt-1.5">
              You can browse Spotin as a guest without creating an account. When you sign in or
              interact with features, we store only what powers your experience: account/profile
              details, saved watchlists and custom lists, RSVPs (Interested / Going), ratings,
              reviews, comments, submitted events, and your chosen city and interests.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">Private Invite-Only Events</h3>
            <p className="mt-1.5">
              Private events created for apartments, friend groups, families, or clubs are excluded
              from public feeds, public maps, and public search results. They are accessible only to
              people who have the event&rsquo;s invite link or code.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">Cookies &amp; Local Storage</h3>
            <p className="mt-1.5">
              Spotin uses lightweight local storage and caching for your theme preference (dark or
              light mode), selected city, guest watchlists, interest choices, and faster loading.
              We do not run invasive advertising trackers or sell personal information.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">Notifications</h3>
            <p className="mt-1.5">
              Reminders and updates are strictly opt-in. You can enable or turn them off at any
              time from your menu or profile preferences.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">Your Controls</h3>
            <p className="mt-1.5">
              You can edit or delete your own reviews, comments, saved lists, and preferences at
              any time. To request permanent removal of your account or submitted event data, use
              the in-app Report / Contact option so our team can verify and remove it.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text)]">Third-Party Services</h3>
            <p className="mt-1.5">
              When you open an external link—such as Google Maps directions, official booking
              pages, trailers, or news publisher articles—that site&rsquo;s own privacy policy
              applies.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Sources & Acknowledgements */}
      <section id="sources" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-violet-400" aria-hidden="true" />
          <h2 className="font-display text-xl font-semibold text-[var(--text)]">
            Sources &amp; Acknowledgements
          </h2>
        </div>

        <div className="mt-4 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/8 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
            <BookOpen className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Built by Spotin</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
            Spotin is designed, engineered, and operated independently by Spotin. © 2026
            Spotin. All rights reserved.
          </p>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">
          To keep schedules, maps, and entertainment metadata open and accurate, Spotin gratefully
          acknowledges the following open-source projects and public data sources. None of these
          third parties built, own, or endorse Spotin, and all trademarks remain the property of
          their respective owners.
        </p>

        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
            >
              OpenStreetMap contributors
            </a>
            <p className="mt-1 text-[var(--muted)]">Open map data powering local venue pins.</p>
          </li>
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
            <a
              href="https://openfreemap.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
            >
              OpenFreeMap
            </a>
            <p className="mt-1 text-[var(--muted)]">Open-source map styling and tile ecosystem.</p>
          </li>
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
            <a
              href="https://www.tvmaze.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
            >
              TVmaze
            </a>
            <p className="mt-1 text-[var(--muted)]">
              TV series metadata and episode schedules (CC BY-SA).
            </p>
          </li>
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
            <a
              href="https://anilist.co"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
            >
              AniList
            </a>
            <p className="mt-1 text-[var(--muted)]">Anime catalog and airing schedules.</p>
          </li>
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
            <a
              href="https://jikan.moe"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
            >
              Jikan
            </a>
            <p className="mt-1 text-[var(--muted)]">Public anime and manga discovery catalog.</p>
          </li>
          <li className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-3.5 text-xs">
            <a
              href="https://kitsu.io"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--text)] underline-offset-2 hover:text-[var(--accent)] hover:underline"
            >
              Kitsu
            </a>
            <p className="mt-1 text-[var(--muted)]">Community anime and manga metadata.</p>
          </li>
        </ul>

        <p className="mt-4 text-xs leading-relaxed text-[var(--muted)]">
          Movie, series, and anime news headlines link directly out to their original publishers,
          including Variety, Deadline, The Hollywood Reporter, IndieWire, FirstShowing, Collider,
          Screen Rant, Anime News Network, and MyAnimeList.
        </p>
      </section>
    </div>
  );
}
