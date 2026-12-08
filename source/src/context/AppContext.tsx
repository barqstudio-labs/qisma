import { createContext, useContext } from 'react'
import type { AppState } from '../types.ts'
import { useLocalStorage } from '../hooks/useLocalStorage.ts'

interface AppContextValue {
  state: AppState
  patch: (partial: Partial<AppState>) => void
  reset: () => void
  replace: (next: AppState) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export const DEFAULT_STATE: AppState = {
  step: 'setup',
  people: [],
  weights: {},
  expenses: [],
  multiCurrency: false,
  splitByPerson: false,
  rates: { EGP: 1 },
  settleCurrency: 'EGP',
  title: '',
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [rawState, setState] = useLocalStorage<AppState>('qisma-state-v1', DEFAULT_STATE)
  const state: AppState = { ...DEFAULT_STATE, ...rawState }

  function patch(partial: Partial<AppState>) {
    setState(prev => ({ ...prev, ...partial }))
  }

  function reset() {
    setState(DEFAULT_STATE)
  }

  function replace(next: AppState) {
    setState({ ...DEFAULT_STATE, ...next })
  }

  return (
    <AppContext.Provider value={{ state, patch, reset, replace }}>
      {children}
    </AppContext.Provider>
  )
}

export function useAppContext() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useAppContext must be used within AppProvider')
  return ctx
}
