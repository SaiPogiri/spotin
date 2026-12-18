import { ShieldCheck, FileText, MapPin, Trash2, Tag, Users, ArrowLeft } from "lucide-react";

interface LegalPageProps {
  onBack?: () => void;
}

const SECTIONS = [
  { id: "attribution", label: "Sources & Attribution" },
  { id: "community", label: "Community Guidelines" },
  { id: "privacy", label: "Privacy & Location" },
  { id: "account", label: "Account Data & Deletion" },
  { id: "offers", label: "Local Offers Disclaimer" },
] as const;

export function LegalPage({ onBack }: LegalPageProps) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-12">
      <div className="spotin-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Terms &amp; Privacy</span>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] transition hover:border-[var(--accent)] active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
          Terms of Use &amp; Privacy Policy
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
          Spotin helps you discover movies, TV series, anime, sports schedules, and verified local
          deals in one clean place. Below is how we treat third-party content, community
          contributions, your location, and your account data.
        </p>
        <p className="mt-2 text-xs text-[var(--muted)]">Last updated: December 2026</p>

        <nav aria-label="Legal sections" className="mt-5 flex flex-wrap gap-2">
          {SECTIONS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs font-medium text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--text)]"
            >
              {section.label}
            </a>
          ))}
        </nav>
      </div>

      <section id="attribution" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            1. Source Attribution &amp; No Unauthorized Streams
          </h2>
        </div>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)]">
          <p>
            Spotin is a discovery and schedule guide—not a streaming host. We do not host, mirror,
            or link to unauthorized video streams, pirated downloads, or copyrighted media files.
            Every external link opens the original publisher or official catalog page in a new tab.
          </p>
          <p>Entertainment listings and news are credited directly to their original sources:</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              TV listings and episode schedules provided by{" "}
              <a
                href="https://www.tvmaze.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--accent)] underline underline-offset-2 hover:opacity-80"
              >
                TVmaze
              </a>{" "}
              (licensed under CC BY-SA).
            </li>
            <li>
              Anime catalog and airing schedules provided by{" "}
              <a
                href="https://anilist.co"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--accent)] underline underline-offset-2 hover:opacity-80"
              >
                AniList
              </a>
              .
            </li>
            <li>
              Movie, entertainment, and anime news headlines link directly to their respective
              publishers, including Variety, Deadline, The Hollywood Reporter, IndieWire,
              FirstShowing, Collider, Screen Rant, Anime News Network, and MyAnimeList.
            </li>
          </ul>
          <p>
            All trademarks, posters, titles, and editorial summaries remain the property of their
            respective owners.
          </p>
        </div>
      </section>

      <section id="community" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Users className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            2. Community Guidelines &amp; Reporting
          </h2>
        </div>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)]">
          <p>
            By posting discussions or submitting local discoveries on Spotin, you agree to keep the
            community safe, helpful, and respectful:
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              No piracy links, unauthorized stream URLs, spam, scams, harassment, or hateful
              content.
            </li>
            <li>
              Mark plot twists and episode endings using the spoiler toggle so others can enjoy
              titles at their own pace.
            </li>
            <li>
              Never include phone numbers, payment details, home addresses, or other personal
              information in posts, descriptions, or proof photos.
            </li>
            <li>
              Only submit genuine, accurate local deals and events that you have firsthand
              knowledge of.
            </li>
          </ul>
          <p>
            You can report or mute unwanted posts directly inside the Communities tab. Reported
            items and copyright or takedown requests are reviewed promptly, and content that
            violates these guidelines may be hidden or removed without notice.
          </p>
        </div>
      </section>

      <section id="privacy" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <MapPin className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            3. Privacy-First Location Usage
          </h2>
        </div>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)]">
          <p>
            Spotin works completely without sharing your location. You can pick any city manually in
            Explore Nearby at any time.
          </p>
          <p>
            We never request your device location automatically when you open the app. Only when you
            explicitly tap <strong className="text-[var(--text)]">Use My Location</strong> will
            your browser ask for permission. Those coordinates stay strictly in your current
            session to calculate nearby distances and are never tracked in the background or saved
            as location history.
          </p>
          <p>
            We do not sell your personal information or track you across third-party advertising
            networks.
          </p>
        </div>
      </section>

      <section id="account" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Trash2 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            4. Account Data &amp; Deletion Rights
          </h2>
        </div>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)]">
          <p>
            You can browse Spotin as a guest without creating an account. In guest mode, any items
            you save to your Watchlist stay on your current device only.
          </p>
          <p>
            If you choose to create an account, we store only what is needed to run your experience:
            your display name, email address, saved watchlist items, and favourites. Your personal
            lists are private to your account and are never shared publicly. Passwords are never
            stored on your device.
          </p>
          <p>
            You may remove saved items, sign out, or clear device-only lists at any time from your
            Profile and Watchlist pages. To request permanent deletion of your account and
            associated saved data, sign out and contact the Spotin administrator with your
            registered email address; your account records will be permanently removed upon
            verification.
          </p>
        </div>
      </section>

      <section id="offers" className="spotin-card scroll-mt-24 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Tag className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            5. Local Offers &amp; Events Disclaimer
          </h2>
        </div>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--muted)]">
          <p>
            Local promotions, restaurant offers, store sales, and community events shown on Spotin
            may be submitted by venues or community members. Prices, minimum bills, availability,
            and expiry dates can change without warning.
          </p>
          <p>
            Always verify eligibility, final pricing, and terms directly with the venue before
            visiting or making a purchase. Spotin is not responsible for expired promotions, venue
            changes, or third-party transactions.
          </p>
        </div>
      </section>
    </div>
  );
}
