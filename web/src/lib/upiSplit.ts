export interface SplitParticipant {
  id: string;
  name: string;
  amount: number;
  paid: boolean;
}

export interface EventUpiSplit {
  upiId: string;
  payeeName: string;
  totalAmount: number;
  headcount: number;
  note: string;
  participants: SplitParticipant[];
  updatedAt: string;
}

const STORAGE_KEY = "spotin-upi-splits-v1";
const UPI_ID_REGEX = /^[\w.-]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(raw: string): boolean {
  return UPI_ID_REGEX.test(raw.trim());
}

export function calculateEqualShare(
  totalAmount: number,
  headcount: number
): number {
  const safeTotal = Number.isFinite(totalAmount) && totalAmount > 0 ? totalAmount : 0;
  const safeCount = Math.max(1, Math.floor(headcount || 1));
  return Math.round((safeTotal / safeCount) * 100) / 100;
}

export function buildUpiPayUrl(params: {
  upiId: string;
  payeeName?: string;
  amount?: number;
  note?: string;
}): string | null {
  const cleanId = params.upiId.trim();
  if (!isValidUpiId(cleanId)) return null;

  const search = new URLSearchParams();
  search.set("pa", cleanId);
  search.set("pn", (params.payeeName || "Spotin Host").trim().slice(0, 60));
  if (typeof params.amount === "number" && Number.isFinite(params.amount) && params.amount > 0) {
    search.set("am", params.amount.toFixed(2));
  }
  search.set("cu", "INR");
  if (params.note?.trim()) {
    search.set("tn", params.note.trim().slice(0, 80));
  }
  return `upi://pay?${search.toString()}`;
}

export function buildUpiWhatsAppSummary(
  eventTitle: string,
  split: EventUpiSplit
): string {
  const share = calculateEqualShare(split.totalAmount, split.headcount);
  const paidCount = split.participants.filter((p) => p.paid).length;
  const lines = [
    `${eventTitle} — Bill Split`,
    `Total: ₹${split.totalAmount.toFixed(0)} ÷ ${split.headcount} = ₹${share.toFixed(0)}/person`,
    `UPI ID: ${split.upiId.trim()} (${split.payeeName.trim() || "Host"})`,
  ];
  if (split.participants.length > 0) {
    lines.push(`Checklist (${paidCount}/${split.participants.length} paid):`);
    split.participants.forEach((p) => {
      lines.push(`${p.paid ? "✅" : "⏳"} ${p.name} — ₹${p.amount.toFixed(0)}`);
    });
  }
  lines.push("Zero-fee split via Spotin.");
  return lines.join("\n");
}

function readAllSplits(): Record<string, EventUpiSplit> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function loadEventUpiSplit(eventId: string): EventUpiSplit | null {
  if (!eventId) return null;
  return readAllSplits()[eventId] ?? null;
}

export function saveEventUpiSplit(eventId: string, split: EventUpiSplit): void {
  if (!eventId) return;
  try {
    const all = readAllSplits();
    all[eventId] = { ...split, updatedAt: new Date().toISOString() };
    const entries = Object.entries(all)
      .sort((a, b) => (b[1].updatedAt || "").localeCompare(a[1].updatedAt || ""))
      .slice(0, 60);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearEventUpiSplit(eventId: string): void {
  if (!eventId) return;
  try {
    const all = readAllSplits();
    delete all[eventId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore
  }
}
