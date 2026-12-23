import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Copy,
  IndianRupee,
  Plus,
  Share2,
  Sun,
  Trash2,
  Umbrella,
} from "lucide-react";
import {
  buildUpiPayUrl,
  buildUpiWhatsAppSummary,
  calculateEqualShare,
  isValidUpiId,
  loadEventUpiSplit,
  saveEventUpiSplit,
  type EventUpiSplit,
  type SplitParticipant,
} from "../lib/upiSplit";
import {
  buildRainBackupMessage,
  fetchEventWeatherForecast,
  isOutdoorEvent,
  type EventWeatherForecast,
} from "../lib/weather";

interface EventExtrasPanelProps {
  eventId: string;
  title: string;
  category: string;
  city: string;
  venue: string;
  startDate?: string | null;
  mode?: string | null;
  lat?: number | null;
  lng?: number | null;
  defaultEntryFee?: number | null;
  onNotify?: (message: string) => void;
}

export function EventExtrasPanel({
  eventId,
  title,
  category,
  city,
  venue,
  startDate,
  mode,
  lat,
  lng,
  defaultEntryFee,
  onNotify,
}: EventExtrasPanelProps) {
  // --- Live Weather & Rain-Risk Badge (Open-Meteo keyless) ---
  const showWeather = isOutdoorEvent(category, mode);
  const [weather, setWeather] = useState<EventWeatherForecast | null>(null);
  const [showRainBackup, setShowRainBackup] = useState(false);
  const [backupVenue, setBackupVenue] = useState("");
  const [backupCopied, setBackupCopied] = useState(false);

  useEffect(() => {
    if (!showWeather) {
      setWeather(null);
      return;
    }
    let active = true;
    void fetchEventWeatherForecast({ city, lat, lng, startDate }).then((res) => {
      if (active) setWeather(res);
    });
    return () => {
      active = false;
    };
  }, [showWeather, city, lat, lng, startDate]);

  // --- Zero-Fee UPI Split & Paid/Pending Checklist ---
  const [splitOpen, setSplitOpen] = useState(false);
  const [upiId, setUpiId] = useState("");
  const [payeeName, setPayeeName] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [headcount, setHeadcount] = useState("4");
  const [participants, setParticipants] = useState<SplitParticipant[]>([]);
  const [newMemberName, setNewMemberName] = useState("");
  const [summaryCopied, setSummaryCopied] = useState(false);

  useEffect(() => {
    const saved = loadEventUpiSplit(eventId);
    if (saved) {
      setUpiId(saved.upiId);
      setPayeeName(saved.payeeName);
      setTotalAmount(saved.totalAmount > 0 ? String(saved.totalAmount) : "");
      setHeadcount(String(Math.max(1, saved.headcount)));
      setParticipants(saved.participants);
    } else {
      setUpiId("");
      setPayeeName("");
      setTotalAmount(
        typeof defaultEntryFee === "number" && defaultEntryFee > 0
          ? String(defaultEntryFee * 4)
          : ""
      );
      setHeadcount("4");
      setParticipants([]);
    }
  }, [eventId, defaultEntryFee]);

  const parsedTotal = Number(totalAmount) || 0;
  const parsedCount = Math.max(1, Math.floor(Number(headcount) || 1));
  const equalShare = useMemo(
    () => calculateEqualShare(parsedTotal, parsedCount),
    [parsedTotal, parsedCount]
  );
  const validUpi = isValidUpiId(upiId);
  const upiPayUrl = useMemo(
    () =>
      buildUpiPayUrl({
        upiId,
        payeeName: payeeName || "Spotin Host",
        amount: equalShare > 0 ? equalShare : undefined,
        note: `${title} split`,
      }),
    [upiId, payeeName, equalShare, title]
  );

  const persistSplit = (overrides?: Partial<EventUpiSplit>) => {
    const payload: EventUpiSplit = {
      upiId: overrides?.upiId ?? upiId,
      payeeName: overrides?.payeeName ?? payeeName,
      totalAmount: overrides?.totalAmount ?? parsedTotal,
      headcount: overrides?.headcount ?? parsedCount,
      note: title,
      participants: overrides?.participants ?? participants,
      updatedAt: new Date().toISOString(),
    };
    saveEventUpiSplit(eventId, payload);
  };

  const handleAddParticipant = () => {
    const clean = newMemberName.trim();
    if (!clean) return;
    const next: SplitParticipant[] = [
      ...participants,
      {
        id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: clean.slice(0, 40),
        amount: equalShare,
        paid: false,
      },
    ];
    setParticipants(next);
    setNewMemberName("");
    const nextCount = Math.max(parsedCount, next.length);
    setHeadcount(String(nextCount));
    persistSplit({ participants: next, headcount: nextCount });
  };

  const handleTogglePaid = (id: string) => {
    const next = participants.map((p) =>
      p.id === id ? { ...p, paid: !p.paid } : p
    );
    setParticipants(next);
    persistSplit({ participants: next });
  };

  const handleDeleteParticipant = (id: string) => {
    const next = participants.filter((p) => p.id !== id);
    setParticipants(next);
    persistSplit({ participants: next });
  };

  const handleSyncEqualAmounts = (nextTotal: string, nextCount: string) => {
    setTotalAmount(nextTotal);
    setHeadcount(nextCount);
    const t = Number(nextTotal) || 0;
    const c = Math.max(1, Math.floor(Number(nextCount) || 1));
    const perHead = calculateEqualShare(t, c);
    const nextList = participants.map((p) => ({ ...p, amount: perHead }));
    setParticipants(nextList);
    persistSplit({ totalAmount: t, headcount: c, participants: nextList });
  };

  const handleShareRainBackup = async () => {
    if (!weather) return;
    const text = buildRainBackupMessage({
      eventTitle: title,
      originalVenue: `${venue}, ${city}`,
      backupVenue,
      rainProb: weather.rainProb,
    });
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleCopyRainBackup = async () => {
    if (!weather) return;
    const text = buildRainBackupMessage({
      eventTitle: title,
      originalVenue: `${venue}, ${city}`,
      backupVenue,
      rainProb: weather.rainProb,
    });
    try {
      await navigator.clipboard.writeText(text);
      setBackupCopied(true);
      onNotify?.("Rain backup alert copied.");
      window.setTimeout(() => setBackupCopied(false), 2000);
    } catch {
      onNotify?.("Could not copy automatically.");
    }
  };

  const buildSplitSummaryText = () =>
    buildUpiWhatsAppSummary(title, {
      upiId,
      payeeName,
      totalAmount: parsedTotal,
      headcount: parsedCount,
      note: title,
      participants,
      updatedAt: new Date().toISOString(),
    });

  const handleShareSplitWhatsApp = () => {
    const text = buildSplitSummaryText();
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleCopySplitSummary = async () => {
    try {
      await navigator.clipboard.writeText(buildSplitSummaryText());
      setSummaryCopied(true);
      onNotify?.("UPI split summary copied.");
      window.setTimeout(() => setSummaryCopied(false), 2000);
    } catch {
      onNotify?.("Could not copy automatically.");
    }
  };

  const paidCount = participants.filter((p) => p.paid).length;

  return (
    <div className="space-y-3">
      {/* Live Weather & Rain-Backup Card */}
      {weather && (
        <div
          className={`rounded-2xl border p-3.5 ${
            weather.rainBackupRecommended
              ? "border-amber-500/35 bg-amber-500/10"
              : "border-[var(--border)] bg-[var(--surface-elevated)]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {weather.rainBackupRecommended ? (
                <CloudRain
                  className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-300"
                  aria-hidden={true}
                />
              ) : (
                <Sun
                  className="h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-300"
                  aria-hidden={true}
                />
              )}
              <div>
                <p className="text-xs font-semibold text-[var(--text)]">
                  {weather.label} · {weather.tempMaxC}°C · {weather.rainProb}% rain
                </p>
                <p className="text-[11px] text-[var(--muted)]">
                  Outdoor forecast for {city} ({weather.date})
                </p>
              </div>
            </div>

            {weather.rainBackupRecommended && (
              <button
                type="button"
                onClick={() => setShowRainBackup((v) => !v)}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-500/25 dark:text-amber-200"
              >
                <Umbrella className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Rain Backup</span>
              </button>
            )}
          </div>

          {showRainBackup && (
            <div className="mt-3 space-y-2 border-t border-amber-500/25 pt-3">
              <input
                type="text"
                value={backupVenue}
                onChange={(e) => setBackupVenue(e.target.value)}
                placeholder="Backup indoor venue (e.g., Covered Turf / Cafe nearby)"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-amber-400 focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleShareRainBackup}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                  <span>WhatsApp Backup Alert</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyRainBackup()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
                >
                  {backupCopied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden={true} />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden={true} />
                  )}
                  <span>{backupCopied ? "Copied" : "Copy Note"}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Zero-Fee UPI Split & Paid/Pending Checklist */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]">
        <button
          type="button"
          onClick={() => setSplitOpen((v) => !v)}
          aria-expanded={splitOpen}
          className="flex w-full items-center justify-between gap-3 p-3.5 text-left"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)]/15 text-[var(--accent)]">
              <IndianRupee className="h-4 w-4" aria-hidden={true} />
            </span>
            <div>
              <p className="text-xs font-semibold text-[var(--text)]">
                UPI Split &amp; Paid Checklist
                {participants.length > 0 && (
                  <span className="ml-2 font-mono text-[11px] text-emerald-600 dark:text-emerald-300">
                    {paidCount}/{participants.length} paid
                  </span>
                )}
              </p>
              <p className="text-[11px] text-[var(--muted)]">
                Zero-fee turf, dinner, or group split · saved on this device
              </p>
            </div>
          </div>
          {splitOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--muted)]" aria-hidden={true} />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--muted)]" aria-hidden={true} />
          )}
        </button>

        {splitOpen && (
          <div className="space-y-3 border-t border-[var(--border)] p-3.5">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--muted)]">
                  Host UPI ID
                </span>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => {
                    setUpiId(e.target.value);
                    persistSplit({ upiId: e.target.value });
                  }}
                  placeholder="name@okaxis / 98xxxx@ybl"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--muted)]">
                  Payee Name
                </span>
                <input
                  type="text"
                  value={payeeName}
                  onChange={(e) => {
                    setPayeeName(e.target.value);
                    persistSplit({ payeeName: e.target.value });
                  }}
                  placeholder="Organizer name"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--muted)]">
                  Total Bill (₹)
                </span>
                <input
                  type="number"
                  min={0}
                  value={totalAmount}
                  onChange={(e) => handleSyncEqualAmounts(e.target.value, headcount)}
                  placeholder="1200"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--muted)]">
                  People Splitting
                </span>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={headcount}
                  onChange={(e) => handleSyncEqualAmounts(totalAmount, e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>
            </div>

            {parsedTotal > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-2">
                <span className="text-xs text-[var(--text)]">
                  Per person:{" "}
                  <strong className="font-mono text-sm text-[var(--text)]">
                    ₹{equalShare.toFixed(0)}
                  </strong>
                </span>
                {upiPayUrl ? (
                  <a
                    href={upiPayUrl}
                    className="spotin-btn-primary inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                  >
                    <IndianRupee className="h-3.5 w-3.5" aria-hidden={true} />
                    <span>Pay ₹{equalShare.toFixed(0)} via UPI</span>
                  </a>
                ) : (
                  <span className="text-[11px] text-[var(--muted)]">
                    {upiId.trim() ? "Enter a valid UPI ID (e.g. name@upi)" : "Add UPI ID for 1-tap Pay link"}
                  </span>
                )}
              </div>
            )}

            {/* Add attendee row */}
            <div className="flex gap-2">
              <input
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddParticipant();
                  }
                }}
                placeholder="Add friend name to checklist..."
                className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddParticipant}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Add</span>
              </button>
            </div>

            {participants.length > 0 && (
              <div className="space-y-1.5">
                {participants.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => handleTogglePaid(p.id)}
                      className="flex flex-1 items-center gap-2 text-left"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          p.paid ? "text-emerald-500" : "text-[var(--muted)]/50"
                        }`}
                        aria-hidden={true}
                      />
                      <span
                        className={`text-xs font-medium ${
                          p.paid
                            ? "text-[var(--muted)] line-through"
                            : "text-[var(--text)]"
                        }`}
                      >
                        {p.name}
                      </span>
                    </button>
                    <span className="font-mono text-xs text-[var(--muted)]">
                      ₹{p.amount.toFixed(0)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTogglePaid(p.id)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        p.paid
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {p.paid ? "Paid" : "Pending"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteParticipant(p.id)}
                      aria-label={`Remove ${p.name}`}
                      className="p-1 text-[var(--muted)] hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden={true} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                disabled={!validUpi && parsedTotal <= 0}
                onClick={handleShareSplitWhatsApp}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-45"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden={true} />
                <span>Share Split on WhatsApp</span>
              </button>
              <button
                type="button"
                disabled={!validUpi && parsedTotal <= 0}
                onClick={() => void handleCopySplitSummary()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--accent)]/60 disabled:opacity-45"
              >
                {summaryCopied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden={true} />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden={true} />
                )}
                <span>{summaryCopied ? "Copied" : "Copy Summary"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
