import { useEffect, useState } from 'react'
import { useTheme } from './hooks/useTheme.ts'
import { AppProvider, useAppContext } from './context/AppContext.tsx'
import PeopleSetup from './components/PeopleSetup.tsx'
import ExpenseList from './components/ExpenseList.tsx'
import Settlement from './components/Settlement.tsx'
import Logo from './components/Logo.tsx'
import type { Step } from './types.ts'
import { arNum, convert, fmtMoney } from './utils.ts'

const STEPS: { id: Step; label: string }[] = [
  { id: 'setup', label: 'الأشخاص' },
  { id: 'expenses', label: 'المصاريف' },
  { id: 'settlement', label: 'التسوية' },
]

function AppShell() {
  const { state, patch } = useAppContext()
  const { theme, toggle } = useTheme()
  const [updateReady, setUpdateReady] = useState(false)

  useEffect(() => {
    const onUpdate = () => setUpdateReady(true)
    window.addEventListener('app:sw-updated', onUpdate)
    return () => window.removeEventListener('app:sw-updated', onUpdate)
  }, [])
  const stepIndex = STEPS.findIndex(s => s.id === state.step)
  const total = state.expenses.reduce((sum, e) => sum + convert(e.amount, e.currency, state.settleCurrency, state.rates), 0)

  return (
    <div className="app">
      {updateReady && (
        <div className="update-banner" role="status">
          <span>نسخة جديدة متاحة</span>
          <button onClick={() => window.location.reload()}>تحديث الآن</button>
        </div>
      )}
      <header className="app-header">
        <div className="brand">
          <Logo />
          <div className="brand-text">
            <span className="brand-name">قسمة</span>
            <span className="brand-tag">قسّم الفاتورة بدون حساب</span>
          </div>
        </div>
        <button
          className="theme-toggle"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
          title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
        >
          {theme === 'dark' ? '☀︎' : '☾'}
        </button>
      </header>

      <div className="event-bar">
        <input
          className="event-title"
          type="text"
          value={state.title}
          onChange={e => patch({ title: e.target.value })}
          placeholder="اسم المناسبة (رحلة، عزومة، سكن…)"
          maxLength={48}
          aria-label="اسم المناسبة"
        />
      </div>

      <nav className="stepper" aria-label="خطوات الحساب">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            className={`stepper-item${state.step === s.id ? ' active' : ''}${i < stepIndex ? ' done' : ''}`}
            onClick={() => patch({ step: s.id })}
            aria-current={state.step === s.id ? 'step' : undefined}
          >
            <span className="stepper-num">{i < stepIndex ? '✓' : arNum(i + 1)}</span>
            <span className="stepper-label">{s.label}</span>
          </button>
        ))}
      </nav>

      <main className="app-main">
        <div className="app-col">
          {state.step === 'setup' && <PeopleSetup />}
          {state.step === 'expenses' && <ExpenseList />}
          {state.step === 'settlement' && <Settlement />}
        </div>
        <aside className="app-side" aria-label="ملخص الحساب">
          <h2 className="side-title">ملخص الحساب</h2>
          <dl className="side-list">
            <div>
              <dt>الأشخاص</dt>
              <dd>{arNum(state.people.length)}</dd>
            </div>
            <div>
              <dt>المصاريف</dt>
              <dd>{arNum(state.expenses.length)}</dd>
            </div>
            <div>
              <dt>الإجمالي</dt>
              <dd>{fmtMoney(total, state.settleCurrency)}</dd>
            </div>
          </dl>
          <p className="side-note">الملخص بيتحدّث لوحده مع كل بند بتضيفه، وبيفضل ظاهر وإنت بتنقّل بين الخطوات.</p>
        </aside>
      </main>

      <footer className="app-footer">
        <span>بدون تسجيل · بياناتك على جهازك · بدون إعلانات</span>
        <span className="footer-credit">
          مبني على مشروع Settl المفتوح — Copyright © 2026 Lewis Shum —{' '}
          <a className="footer-link" href={`${import.meta.env.BASE_URL}LICENSE`} target="_blank" rel="noopener noreferrer">الترخيص</a> · <a className="footer-link" href={`${import.meta.env.BASE_URL}NOTICE.txt`} target="_blank" rel="noopener noreferrer">
            الإشعار والترخيص (MIT)
          </a>
        </span>
        <details className="license-text">
          <summary>نص رخصة MIT</summary>
          <p>
            Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
            associated documentation files (the &quot;Software&quot;), to deal in the Software without restriction,
            including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense,
            and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so,
            subject to the following conditions: The above copyright notice and this permission notice shall be
            included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED &quot;AS IS&quot;,
            WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
            MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
            COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
            TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
            IN THE SOFTWARE.
          </p>
        </details>
      </footer>
    </div>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  )
}
