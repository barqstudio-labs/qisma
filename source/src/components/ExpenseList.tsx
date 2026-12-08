import { useEffect, useState } from 'react'
import { uid, fmtMoney, CURRENCIES, CURRENCY_NAMES, DEFAULT_CURRENCY , arNum } from '../utils.ts'
import { useAppContext } from '../context/AppContext.tsx'
import Dropdown from './Dropdown.tsx'
import { IconTrash, IconPencil } from './Icons.tsx'

export default function ExpenseList() {
  const { state, patch } = useAppContext()
  const { people, expenses, multiCurrency, splitByPerson, rates } = state

  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [paidBy, setPaidBy] = useState(people[0] ?? '')
  const [currency, setCurrency] = useState<string>(DEFAULT_CURRENCY)
  const [participants, setParticipants] = useState<string[]>([...people])
  const [editingId, setEditingId] = useState<string | null>(null)

  useEffect(() => {
    setParticipants([...people])
    if (!people.includes(paidBy)) setPaidBy(people[0] ?? '')
  }, [people.join('|')])

  function setRate(cur: string, raw: string) {
    const val = parseFloat(raw)
    if (isNaN(val) || val <= 0) return
    patch({ rates: { ...rates, [cur]: val } })
  }

  function toggleSplitByPerson() {
    patch({ splitByPerson: !splitByPerson })
    setParticipants([...people])
  }

  function toggleParticipant(person: string) {
    setParticipants(prev =>
      prev.includes(person) ? prev.filter(p => p !== person) : [...prev, person],
    )
  }

  function startEdit(id: string) {
    const e = expenses.find(ex => ex.id === id)
    if (!e) return
    setEditingId(id)
    setDesc(e.description)
    setAmount(String(e.amount))
    setPaidBy(e.paidBy)
    setCurrency(e.currency ?? DEFAULT_CURRENCY)
    setParticipants(e.participants ?? [...people])
  }

  function cancelEdit() {
    setEditingId(null)
    setDesc('')
    setAmount('')
    setParticipants([...people])
  }

  function saveExpense() {
    const parsed = parseFloat(amount)
    if (!desc.trim() || isNaN(parsed) || parsed <= 0 || !paidBy) return
    if (splitByPerson && participants.length === 0) return
    const parts = splitByPerson ? participants : undefined
    const updated = {
      id: editingId ?? uid(),
      description: desc.trim(),
      amount: Math.round(parsed * 100) / 100,
      currency: multiCurrency ? currency : DEFAULT_CURRENCY,
      paidBy,
      ...(parts !== undefined ? { participants: parts } : {}),
    }
    patch({
      expenses: editingId
        ? expenses.map(e => (e.id === editingId ? updated : e))
        : [...expenses, updated],
    })
    setEditingId(null)
    setDesc('')
    setAmount('')
    setParticipants([...people])
  }

  function removeExpense(id: string) {
    if (editingId === id) cancelEdit()
    patch({ expenses: expenses.filter(e => e.id !== id) })
  }

  const needsRate = multiCurrency && currency !== 'EGP' && !(rates[currency] > 0)
  const canAdd = !!desc.trim() && parseFloat(amount) > 0 && !!paidBy && !needsRate
    && (!splitByPerson || participants.length > 0)
  const uniquePayers = new Set(expenses.map(e => e.paidBy)).size
  const canSettle = expenses.length > 0 && people.length >= 2 && uniquePayers >= 1

  return (
    <section className="step-card">
      <div className="step-header">
        <span className="step-badge">٢</span>
        <div>
          <h2>المصاريف</h2>
          <p className="step-sub">مين دفع إيه؟ الحصص بتتوزّع حسب النسب اللي حددتها.</p>
        </div>
      </div>

      <div className="toggle-bar">
        <div className="toggle-info">
          <span className="toggle-title">أكتر من عملة</span>
          <span className="toggle-sub">مثلاً دفعت بالدولار في الرحلة</span>
        </div>
        <button
          className={`switch${multiCurrency ? ' on' : ''}`}
          onClick={() => patch({ multiCurrency: !multiCurrency })}
          aria-pressed={multiCurrency}
        >
          <span className="switch-dot" />
          {multiCurrency ? 'مفعّل' : 'مقفول'}
        </button>
      </div>

      <div className="toggle-bar">
        <div className="toggle-info">
          <span className="toggle-title">تقسيم حسب الأشخاص</span>
          <span className="toggle-sub">استثني حد من مصروف معيّن</span>
        </div>
        <button
          className={`switch${splitByPerson ? ' on' : ''}`}
          onClick={toggleSplitByPerson}
          aria-pressed={splitByPerson}
        >
          <span className="switch-dot" />
          {splitByPerson ? 'مفعّل' : 'مقفول'}
        </button>
      </div>

      <div className="expense-form">
        <div className="field">
          <label htmlFor="exp-desc">المصروف</label>
          <input
            id="exp-desc"
            type="text"
            placeholder="مثال: عشاء، تاكسي، سوبر ماركت"
            value={desc}
            onChange={e => setDesc(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && saveExpense()}
            maxLength={80}
          />
        </div>

        <div className={`field-row${multiCurrency ? ' three-col' : ''}`}>
          <div className="field">
            <label htmlFor="exp-amount">المبلغ</label>
            <input
              id="exp-amount"
              type="number"
              inputMode="decimal"
              placeholder="٠٫٠٠"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveExpense()}
            />
          </div>

          {multiCurrency && (
            <div className="field">
              <label>العملة</label>
              <Dropdown
                options={[...CURRENCIES]}
                value={currency}
                onChange={setCurrency}
                render={c => `${CURRENCY_NAMES[c] ?? c} (${c})`}
              />
            </div>
          )}

          <div className="field">
            <label>دفعها</label>
            <Dropdown options={people} value={paidBy} onChange={setPaidBy} placeholder="اختار شخص" />
          </div>
        </div>

        {needsRate && (
          <div className="rate-box">
            <label htmlFor="rate-input">سعر الصرف: 1 {currency} = كم جنيه مصري؟</label>
            <input
              id="rate-input"
              type="number"
              inputMode="decimal"
              min="0.0001"
              step="0.01"
              placeholder="مثال: 48.5"
              onChange={e => setRate(currency, e.target.value)}
            />
            <span className="rate-hint">بيتحفظ على جهازك، ومفيش أي اتصال بموقع أسعار.</span>
          </div>
        )}

        {splitByPerson && (
          <div className="field">
            <label>المشمولين في المصروف</label>
            <div className="participant-pills">
              {people.map(p => (
                <button
                  key={p}
                  type="button"
                  className={`participant-pill${participants.includes(p) ? ' on' : ''}`}
                  onClick={() => toggleParticipant(p)}
                  aria-pressed={participants.includes(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="form-actions">
          <button className="btn-primary" onClick={saveExpense} disabled={!canAdd}>
            {editingId ? 'حفظ التعديل' : '+ إضافة مصروف'}
          </button>
          {editingId && (
            <button className="btn-ghost" onClick={cancelEdit}>إلغاء</button>
          )}
        </div>
      </div>

      {expenses.length > 0 && (
        <ul className="expense-list">
          {expenses.map(e => (
            <li key={e.id} className={`expense-item${editingId === e.id ? ' editing' : ''}`}>
              <div className="expense-info">
                <span className="expense-desc">{e.description}</span>
                <span className="expense-meta">
                  دفعها {e.paidBy}
                  {splitByPerson && e.participants && e.participants.length < people.length && (
                    <> · {arNum(e.participants.length)} من {arNum(people.length)}</>
                  )}
                </span>
              </div>
              <div className="expense-right">
                <span className="expense-amount">
                  {fmtMoney(e.amount, multiCurrency ? e.currency : DEFAULT_CURRENCY)}
                </span>
                <button
                  className="icon-btn"
                  onClick={() => (editingId === e.id ? cancelEdit() : startEdit(e.id))}
                  aria-label={`تعديل ${e.description}`}
                >
                  <IconPencil />
                </button>
                <button
                  className="icon-btn danger"
                  onClick={() => removeExpense(e.id)}
                  aria-label={`حذف ${e.description}`}
                >
                  <IconTrash />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="nav-row">
        <button className="btn-ghost" onClick={() => patch({ step: 'setup' })}>→ الأشخاص</button>
        <button className="btn-primary" onClick={() => patch({ step: 'settlement' })} disabled={!canSettle}>
          التسوية ←
        </button>
      </div>
    </section>
  )
}
