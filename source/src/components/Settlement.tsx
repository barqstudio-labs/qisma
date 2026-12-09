import { useMemo, useRef, useState } from 'react'
import { useAppContext } from '../context/AppContext.tsx'
import { calcSettlement, convert, fmtMoney, buildShareText, splitShares, DEFAULT_CURRENCY, arNum, countPhrase, PEOPLE_FORMS, EXPENSE_FORMS } from '../utils.ts'
import type { AppState, Expense } from '../types.ts'
import { IconWhatsApp, IconCopy, IconPrint, IconDownload, IconUpload, IconChevron } from './Icons.tsx'

export default function Settlement() {
  const { state, patch, reset, replace } = useAppContext()
  const { people, weights, expenses, multiCurrency, splitByPerson, rates, settleCurrency, title } = state

  const outCurrency = multiCurrency ? settleCurrency : DEFAULT_CURRENCY
  const fileRef = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  const [importMsg, setImportMsg] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const normalised: Expense[] = useMemo(() => expenses.map(e => ({
    ...e,
    amount: multiCurrency ? convert(e.amount, e.currency ?? DEFAULT_CURRENCY, outCurrency, rates) : e.amount,
    currency: outCurrency,
    participants: splitByPerson ? e.participants : undefined,
  })), [expenses, multiCurrency, outCurrency, rates, splitByPerson])

  const transfers = useMemo(() => calcSettlement(people, normalised, weights), [people, normalised, weights])
  const total = normalised.reduce((s, e) => s + e.amount, 0)
  const display = (amount: number) => fmtMoney(amount, outCurrency)

  const w = (p: string) => weights[p] ?? 1
  const perPerson = (name: string) => normalised.reduce((s, e) => {
    const parts = e.participants?.length ? e.participants : people
    if (!parts.includes(name)) return s
    const partWeight = parts.reduce((acc, p) => acc + w(p), 0)
    return partWeight > 0 ? s + (e.amount * w(name)) / partWeight : s
  }, 0)

  // Shares are rounded so the column adds up to the total exactly (largest remainder).
  const shares = useMemo(() => splitShares(people, people.map(p => perPerson(p)), total), [people, normalised, weights, total])

  const shareText = buildShareText(title, people, transfers, total, outCurrency)

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(shareText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setImportMsg('المتصفح مش سامح بالنسخ، حدّد النص وانسخه يدوي.')
    }
  }

  function exportBackup() {
    const payload = JSON.stringify({ app: 'qisma', version: 1, exportedAt: new Date().toISOString(), state }, null, 2)
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `qisma-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function importBackup(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        const next = (parsed?.state ?? parsed) as AppState
        if (!next || !Array.isArray(next.people) || !Array.isArray(next.expenses)) {
          throw new Error('bad file')
        }
        replace({ ...next, step: 'settlement' })
        setImportMsg('تم استرجاع الحساب من الملف ✅')
      } catch {
        setImportMsg('الملف مش نسخة قسمة صحيحة.')
      }
    }
    reader.readAsText(file)
  }

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <section className="step-card">
      <div className="step-header">
        <span className="step-badge settled">✓</span>
        <div>
          <h2>{title.trim() || 'التسوية'}</h2>
          <p className="step-sub">{countPhrase(people.length, PEOPLE_FORMS)} · {countPhrase(expenses.length, EXPENSE_FORMS)} · الإجمالي {display(total)}</p>
        </div>
      </div>

      <div className="print-area">
        {transfers.length === 0 ? (
          <div className="all-even">
            <span className="all-even-icon">✓</span>
            <p>الحساب متساوي، مفيش تحويلات مطلوبة.</p>
          </div>
        ) : (
          <ul className="transfer-list">
            {transfers.map((t, i) => (
              <li key={`${t.from}-${t.to}-${i}`} className="transfer-item">
                <span className="transfer-from">{t.from}</span>
                <span className="transfer-arrow">يدفع لـ</span>
                <span className="transfer-to">{t.to}</span>
                <span className="transfer-amount">{display(t.amount)}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="breakdown">
          <h3>حصص الأشخاص</h3>
          <ul className="breakdown-list">
            {shares.map(s => (
              <li key={s.name} className="breakdown-item">
                <span className="breakdown-desc">{s.name}</span>
                <span className="breakdown-meta">
                  <span className="breakdown-paid">{total > 0 ? `${arNum(Math.round(s.pct))}٪` : '٠٪'}</span>
                  <span className="breakdown-amount">{display(s.amount)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="breakdown">
          <h3>تفصيل المصاريف</h3>
          <ul className="breakdown-list">
            {expenses.map(e => {
              const isPartial = splitByPerson && !!e.participants && e.participants.length < people.length
              const isOpen = expanded.has(e.id)
              return (
                <li key={e.id} className={`breakdown-item${isPartial ? ' expandable' : ''}`}>
                  <span className="breakdown-desc" onClick={() => isPartial && toggleExpand(e.id)}>
                    {e.description}
                    {isPartial && <IconChevron className={`breakdown-chevron${isOpen ? ' open' : ''}`} />}
                  </span>
                  <span className="breakdown-meta">
                    <span className="breakdown-paid">
                      {e.paidBy}
                      {isPartial && <> · {arNum(e.participants!.length)} من {arNum(people.length)}</>}
                    </span>
                    <span className="breakdown-amount">
                      {fmtMoney(e.amount, multiCurrency ? e.currency : DEFAULT_CURRENCY)}
                    </span>
                  </span>
                  {isPartial && isOpen && (
                    <span className="breakdown-participants">{e.participants!.join(' · ')}</span>
                  )}
                </li>
              )
            })}
            <li className="breakdown-item total">
              <span className="breakdown-desc">الإجمالي{multiCurrency ? ` (${outCurrency})` : ''}</span>
              <span className="breakdown-meta">
                <span className="breakdown-amount strong">{display(total)}</span>
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="share-row">
        <a
          className="btn-whatsapp"
          href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <IconWhatsApp /> ابعت على واتساب
        </a>
        <button className="btn-secondary" onClick={copySummary}>
          <IconCopy /> {copied ? 'اتنسخ ✓' : 'انسخ الملخص'}
        </button>
        <button className="btn-secondary" onClick={() => window.print()}>
          <IconPrint /> طباعة
        </button>
      </div>

      <details className="backup" open>
        <summary>نسخة احتياطية من الحساب</summary>
        <p className="backup-hint">
          كل حاجة متخزنة على جهازك بس. لو هتغيّر المتصفح أو تحب تحتفظ بالحساب، صدّر ملف واحتفظ بيه.
        </p>
        <div className="backup-actions">
          <button className="btn-secondary" onClick={exportBackup}>
            <IconDownload /> تصدير ملف
          </button>
          <button className="btn-secondary" onClick={() => fileRef.current?.click()}>
            <IconUpload /> استيراد ملف
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={e => {
              const f = e.target.files?.[0]
              if (f) importBackup(f)
              e.target.value = ''
            }}
          />
        </div>
        {importMsg && <p className="form-note">{importMsg}</p>}
      </details>

      <div className="nav-row">
        <button className="btn-ghost" onClick={() => patch({ step: 'expenses' })}>→ تعديل المصاريف</button>
        <button className="btn-danger" onClick={() => { if (confirm('تحب تبدأ حساب جديد؟ البيانات الحالية هتتمسح.')) reset() }}>
          حساب جديد
        </button>
      </div>
    </section>
  )
}
