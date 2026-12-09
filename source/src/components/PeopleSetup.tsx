import { useState } from 'react'
import { useAppContext } from '../context/AppContext.tsx'
import { sharePercent, countPhrase, PEOPLE_FORMS, arNum } from '../utils.ts'
import { IconTrash } from './Icons.tsx'

export default function PeopleSetup() {
  const { state, patch } = useAppContext()
  const { people, weights, expenses } = state
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  function addPerson() {
    const trimmed = name.trim().replace(/\s+/g, ' ')
    if (!trimmed) return
    if (people.includes(trimmed)) {
      setError('الاسم ده موجود بالفعل')
      return
    }
    if (people.length >= 20) {
      setError('الحد الأقصى ٢٠ شخصًا')
      return
    }
    patch({ people: [...people, trimmed], weights: { ...weights, [trimmed]: 1 } })
    setName('')
    setError('')
  }

  function removePerson(person: string) {
    const nextWeights = { ...weights }
    delete nextWeights[person]
    patch({
      people: people.filter(p => p !== person),
      expenses: expenses
        .filter(e => e.paidBy !== person)
        .map(e => e.participants
          ? { ...e, participants: e.participants.filter(p => p !== person) }
          : e),
      weights: nextWeights,
    })
  }

  function setWeight(person: string, raw: string) {
    const val = parseFloat(raw)
    if (isNaN(val) || val <= 0 || val > 99) return
    patch({ weights: { ...weights, [person]: val } })
  }

  const allEqual = people.length > 1 && people.every(p => (weights[p] ?? 1) === (weights[people[0]] ?? 1))

  return (
    <section className="step-card">
      <div className="step-header">
        <span className="step-badge">١</span>
        <div>
          <h2>مين معانا في الحساب؟</h2>
          <p className="step-sub">ضيف كل الأسماء، ولو حد حصته مختلفة عدّل النسبة.</p>
        </div>
      </div>

      <div className="add-row">
        <input
          className="add-input"
          type="text"
          placeholder="اسم الشخص…"
          value={name}
          maxLength={24}
          onChange={e => { setName(e.target.value); setError('') }}
          onKeyDown={e => e.key === 'Enter' && addPerson()}
          aria-label="اسم الشخص"
        />
        <button className="btn-primary" onClick={addPerson} disabled={!name.trim()}>
          + إضافة
        </button>
      </div>
      {error && <p className="form-error">{error}</p>}

      {people.length === 0 ? (
        <p className="empty-hint">محتاج شخصين على الأقل عشان تبدأ.</p>
      ) : (
        <div className="people-ratios">
          <div className="people-ratios-header">
            <span className="section-label">الاسم</span>
            <span className="section-label">النسبة</span>
            <span className="section-label">الحصة</span>
            <span />
          </div>
          <ul className="ratios-list">
            {people.map(p => {
              const pct = sharePercent(p, people, weights)
              return (
                <li key={p} className="ratio-item">
                  <span className="ratio-name">{p}</span>
                  <div className="ratio-input-wrap">
                    <input
                      type="number"
                      className="ratio-input"
                      value={weights[p] ?? 1}
                      min="0.1"
                      max="99"
                      step="0.1"
                      onChange={e => setWeight(p, e.target.value)}
                      aria-label={`نسبة ${p}`}
                    />
                    <span className="ratio-x">×</span>
                  </div>
                  <span className="ratio-pct">{arNum(pct.toFixed(pct % 1 === 0 ? 0 : 1)).replace('.', '٫')}٪</span>
                  <button
                    className="ratio-remove"
                    onClick={() => removePerson(p)}
                    aria-label={`حذف ${p}`}
                  >
                    <IconTrash />
                  </button>
                </li>
              )
            })}
          </ul>
          {people.length > 1 && !allEqual && (
            <div className="ratios-footer">
              <span className="ratios-badge">توزيع مخصّص</span>
              <button
                className="btn-ghost small"
                onClick={() => patch({ weights: Object.fromEntries(people.map(p => [p, 1])) })}
              >
                رجّع التوزيع المتساوي
              </button>
            </div>
          )}
        </div>
      )}

      <button
        className="btn-primary full-width"
        onClick={() => patch({ step: 'expenses' })}
        disabled={people.length < 2}
      >
        {people.length < 2
          ? (2 - people.length === 1 ? 'محتاج شخص واحد كمان عشان تكمّل' : 'محتاج شخصين كمان عشان تكمّل')
          : `كمّل مع ${countPhrase(people.length, PEOPLE_FORMS)}`}
      </button>
    </section>
  )
}
