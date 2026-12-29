import type { Contact, Show } from "../demo/model";

export type LedgerRow = { id: string; category: "crew" | "van" | "other"; name: string; role: string; personId: string | null; cents: number };
export const paymentStatuses = ["ยังไม่มัดจำ", "มัดจำ 50%", "ชำระครบ 100%", "ทำจ่ายแล้ว"] as const;
export type PaymentStatus = typeof paymentStatuses[number];

export function normalizePaymentStatus(value: unknown): PaymentStatus | undefined {
  if (value === "รอมัดจำ") return "ยังไม่มัดจำ";
  // A legacy pending payout does not confirm that the payout happened.
  return paymentStatuses.find(status => status === value);
}

export type Ledger = { paymentStatus?: PaymentStatus; travelIncome: number; fuel: number; toll: number; food: number; rows: LedgerRow[] };
export const toCents = (amount: number) => Math.round((amount + Number.EPSILON) * 100);
const validAmount = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 1e12;

export function validLedger(value: unknown): value is Ledger {
  if (!value || typeof value !== "object") return false;
  const ledger = value as Ledger;
  return (ledger.paymentStatus === undefined || paymentStatuses.includes(ledger.paymentStatus)) &&
    [ledger.travelIncome, ledger.fuel, ledger.toll, ledger.food].every(validAmount) &&
    Array.isArray(ledger.rows) && ledger.rows.length <= 5000 && ledger.rows.every(row =>
      row && ["crew", "van", "other"].includes(row.category) && validAmount(row.cents) &&
      [row.id, row.name, row.role].every(v => typeof v === "string" && v.length <= 1000) &&
      row.id.length > 0 && row.name.trim() && (row.category !== "crew" || row.role.trim()) &&
      (row.personId === null || typeof row.personId === "string") && (row.category !== "van" || !!row.personId)) &&
    new Set(ledger.rows.map(row => row.id)).size === ledger.rows.length;
}

export function initialLedger(show: Show): Ledger {
  if (show.ledger) {
    return {
      ...show.ledger,
      paymentStatus: normalizePaymentStatus(show.ledger.paymentStatus),
      rows: show.ledger.rows.map(row => ({ ...row, personId: row.personId ?? null })),
    };
  }
  return { travelIncome: 0, fuel: 0, toll: 0, food: 0, rows: show.expenses ? [
    { id: "legacy", category: "other", name: "ค่าใช้จ่ายเดิม", role: "", personId: null, cents: toCents(show.expenses) },
  ] : [] };
}

export function calculateFinance(show: Show, contacts: Contact[], ledger = initialLedger(show), fee = show.fee) {
  const assigned = new Map<string, Contact>();
  for (const member of show.members) {
    const person = contacts.find(c => c.id === member) ?? contacts.find(c => c.name === member);
    if (person) assigned.set(person.id, person);
  }
  const band: Contact[] = [];
  const rows = ledger.rows.filter(row => row.personId === null);
  const saved = new Map(ledger.rows.map(row => [row.id, row]));
  for (const person of assigned.values()) {
    const roles = new Set(person.roles.length ? person.roles : ["No position"]);
    for (const role of roles) {
      const normalized = role.trim().toLowerCase();
      if (["band", "band member"].includes(normalized)) {
        if (!band.includes(person)) band.push(person);
        continue;
      }
      const category = normalized === "van" ? "van" : "crew";
      const id = JSON.stringify([person.id, role]);
      rows.push({ id, personId: person.id, role, category, name: person.name, cents: saved.get(id)?.cents ?? 0 });
    }
  }
  band.sort((a, b) => a.id.localeCompare(b.id, "en"));
  const feeCents = toCents(fee);
  const income = feeCents + ledger.travelIncome;
  const deduction = Math.round(feeCents / 10);
  const subtotals = { crew: 0, van: ledger.fuel + ledger.toll, other: ledger.food };
  for (const row of rows) subtotals[row.category] += row.cents;
  const costs = deduction + subtotals.crew + subtotals.van + subtotals.other;
  const pool = income - costs;
  const available = Math.max(0, pool);
  const artists = band.map(({ id, name }, i) => ({ id, name, cents: Math.floor(available / band.length) + Number(i < available % band.length) }));
  const expenses = costs + artists.reduce((sum, artist) => sum + artist.cents, 0);
  return { income, deduction, subtotals, costs, pool, artists, expenses, balance: income - expenses, rows };
}
