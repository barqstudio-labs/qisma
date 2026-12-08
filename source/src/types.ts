export interface Expense {
  id: string
  description: string
  amount: number
  currency: string
  paidBy: string
  participants?: string[]
}

export type Step = 'setup' | 'expenses' | 'settlement'

export interface AppState {
  step: Step
  people: string[]
  weights: Record<string, number>
  expenses: Expense[]
  multiCurrency: boolean
  splitByPerson: boolean
  /** EGP per one unit of the currency. EGP is always 1. */
  rates: Record<string, number>
  settleCurrency: string
  title: string
}

export interface Transfer {
  from: string
  to: string
  amount: number
}
