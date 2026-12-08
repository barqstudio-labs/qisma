import type { Expense, Transfer } from './types.ts'

/*
 * calcSettlement is adapted from the Settl project (https://github.com/lewis0926/settl),
 * Copyright (c) 2026 Lewis Shum, MIT License. See LICENSE and NOTICE.
 * Changes in Qisma: Arabic error messages, no console output in production builds,
 * and rounding is applied per transfer so the printed sheet always adds up.
 */

// Calculates the minimal set of transfers to settle all debts.
// weights: relative share multipliers per person (defaults to 1 = equal split).
// Each expense may carry a participants list; only those people share its cost,
// with weights re-normalised within that subset.
export function calcSettlement(
  people: string[],
  expenses: Expense[],
  weights: Record<string, number> = {},
): Transfer[] {
  if (people.length < 2 || expenses.length === 0) return []

  const w = (p: string) => weights[p] ?? 1

  // Phase 1: net balance per person. Payer is credited, participants are debited.
  const balance: Record<string, number> = {}
  for (const p of people) balance[p] = 0

  for (const exp of expenses) {
    if (!(exp.paidBy in balance)) continue
    balance[exp.paidBy] = (balance[exp.paidBy] ?? 0) + exp.amount
    const parts = exp.participants?.length ? exp.participants.filter(p => p in balance) : people
    const partWeight = parts.reduce((s, p) => s + w(p), 0)
    if (partWeight <= 0) continue
    for (const p of parts) {
      balance[p] = (balance[p] ?? 0) - exp.amount * w(p) / partWeight
    }
  }

  // Phase 2: creditors (net positive) and debtors (net negative).
  const creditors: { name: string; amount: number }[] = []
  const debtors: { name: string; amount: number }[] = []

  for (const [name, bal] of Object.entries(balance)) {
    const rounded = Math.round(bal * 100) / 100
    if (rounded > 0.005) creditors.push({ name, amount: rounded })
    else if (rounded < -0.005) debtors.push({ name, amount: -rounded })
  }

  // Phase 3: greedy two-pointer, largest creditor against largest debtor.
  const transfers: Transfer[] = []
  creditors.sort((a, b) => b.amount - a.amount)
  debtors.sort((a, b) => b.amount - a.amount)

  let ci = 0
  let di = 0

  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci]
    const d = debtors[di]
    const amount = Math.round(Math.min(c.amount, d.amount) * 100) / 100
    if (amount > 0) transfers.push({ from: d.name, to: c.name, amount })
    c.amount -= amount
    d.amount -= amount
    if (c.amount < 0.005) ci++
    if (d.amount < 0.005) di++
  }

  // Phase 4: assign any leftover cent to the last transfer so the sheet closes at 100%.
  const leftover = creditors.reduce((s, c) => s + Math.max(0, c.amount), 0)
  if (leftover > 0.004 && transfers.length > 0) {
    const last = transfers[transfers.length - 1]
    last.amount = Math.round((last.amount + leftover) * 100) / 100
  }

  return transfers
}

export function sharePercent(person: string, people: string[], weights: Record<string, number>): number {
  const w = (p: string) => weights[p] ?? 1
  const totalWeight = people.reduce((s, p) => s + w(p), 0)
  return totalWeight === 0 ? 0 : (w(person) / totalWeight) * 100
}

export const CURRENCIES = ['EGP', 'SAR', 'AED', 'USD', 'KWD', 'QAR'] as const
export type Currency = typeof CURRENCIES[number]
export const DEFAULT_CURRENCY: Currency = 'EGP'

export const CURRENCY_NAMES: Record<string, string> = {
  EGP: 'جنيه مصري',
  SAR: 'ريال سعودي',
  AED: 'درهم إماراتي',
  USD: 'دولار أمريكي',
  KWD: 'دينار كويتي',
  QAR: 'ريال قطري',
}

export const CURRENCY_SIGNS: Record<string, string> = {
  EGP: 'ج.م',
  SAR: 'ر.س',
  AED: 'د.إ',
  USD: '$',
  KWD: 'د.ك',
  QAR: 'ر.ق',
}

/** Amount of `from` converted to `to` using EGP-per-unit rates. */
export function convert(amount: number, from: string, to: string, rates: Record<string, number> = {}): number {
  if (from === to) return amount
  const rf = rates[from] ?? 0
  const rt = rates[to] ?? 0
  if (rf <= 0 || rt <= 0) return amount
  return (amount * rf) / rt
}

export function fmt(amount: number): string {
  return (Math.round(amount * 100) / 100).toLocaleString('ar-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function fmtMoney(amount: number, currency: string): string {
  return `${fmt(amount)} ${CURRENCY_SIGNS[currency] ?? currency}`
}

export function arNum(v: number | string): string {
  return String(v).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3)
}

/** WhatsApp-ready summary of the settlement, in Egyptian Arabic. */
export function buildShareText(
  title: string,
  people: string[],
  transfers: Transfer[],
  total: number,
  currency: string,
): string {
  const lines: string[] = []
  lines.push(`*${title || 'قسمة الحساب'}*`)
  lines.push(`الإجمالي: ${fmtMoney(total, currency)} — ${people.length} أشخاص`)
  lines.push('')
  if (transfers.length === 0) {
    lines.push('الحساب متساوي، مفيش تحويلات مطلوبة ✅')
  } else {
    lines.push('*التسوية:*')
    for (const t of transfers) {
      lines.push(`• ${t.from} يدفع لـ ${t.to}: ${fmtMoney(t.amount, currency)}`)
    }
  }
  lines.push('')
  lines.push('— من تطبيق قسمة')
  return lines.join('\n')
}

/**
 * Splits a total into per-person amounts that add up to the total exactly,
 * and percentages that add up to 100. Uses largest-remainder rounding so the
 * shares column never drifts from the total by a cent or a percent.
 */
export function splitShares(
  people: string[],
  amounts: number[],
  total: number,
): { name: string; amount: number; pct: number }[] {
  const totalCents = Math.round(total * 100)
  const rawCents = amounts.map(a => a * 100)
  const base = rawCents.map(c => Math.floor(c))
  let remainder = totalCents - base.reduce((s, c) => s + c, 0)
  const order = rawCents
    .map((c, i) => ({ i, frac: c - Math.floor(c) }))
    .sort((a, b) => b.frac - a.frac)
  const cents = [...base]
  for (let k = 0; k < order.length && remainder > 0; k++) {
    cents[order[k].i] += 1
    remainder -= 1
  }
  // Any leftover (negative) is taken from the smallest fractional parts.
  for (let k = order.length - 1; k >= 0 && remainder < 0; k--) {
    if (cents[order[k].i] > 0) {
      cents[order[k].i] -= 1
      remainder += 1
    }
  }

  const pcts = cents.map(c => (totalCents > 0 ? Math.round((c / totalCents) * 100) : 0))
  let pctSum = pcts.reduce((s, p) => s + p, 0)
  if (totalCents > 0) {
    while (pctSum !== 100) {
      const step = pctSum < 100 ? 1 : -1
      const idx = pcts
        .map((p, i) => ({ i, w: cents[i] }))
        .sort((a, b) => (step > 0 ? b.w - a.w : a.w - b.w))[0].i
      pcts[idx] += step
      pctSum += step
    }
  }

  return people.map((name, i) => ({ name, amount: cents[i] / 100, pct: pcts[i] }))
}

export function plural(n: number, forms: [string, string, string, string]): string {
  if (n === 1) return forms[0]
  if (n === 2) return forms[1]
  const x = n % 100
  if (x >= 3 && x <= 10) return forms[2]
  return forms[3]
}

export const PEOPLE_FORMS: [string, string, string, string] = ['شخص واحد', 'شخصين', 'أشخاص', 'شخصًا']
export const EXPENSE_FORMS: [string, string, string, string] = ['مصروف واحد', 'مصروفين', 'مصاريف', 'مصروفًا']

export function countPhrase(n: number, forms: [string, string, string, string]): string {
  const p = plural(n, forms)
  return n === 1 || n === 2 ? p : `${arNum(n)} ${p}`
}
