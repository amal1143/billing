import { useMemo, useState } from 'react'
import {
  Calendar,
  Eye,
  IndianRupee,
  Loader2,
  PlusCircle,
  Receipt,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { EXPENSE_CATEGORIES } from '../data/defaultData'
import {
  formatCompactINR,
  formatDisplayDateTime,
  formatMoney,
  getLocalDateParts,
} from '../utils/storage'
import ConfirmModal from './ConfirmModal'

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export default function Reports({
  sales,
  expenses,
  isSaving,
  onAddExpense,
  onDeleteExpense,
  onOpenInvoiceModal,
  onNotify,
}) {
  const todayParts = useMemo(() => getLocalDateParts(), [])
  const monthStartIso = `${todayParts.year}-${todayParts.month}-01`

  const [filterMode, setFilterMode] = useState('monthly') // 'monthly' | 'range'
  const [selectedYear, setSelectedYear] = useState(todayParts.year)
  const [selectedMonth, setSelectedMonth] = useState(todayParts.month)

  // Custom date range state
  const [fromDate, setFromDate] = useState(monthStartIso)
  const [toDate, setToDate] = useState(todayParts.isoDate)

  // Expense form state
  const [expTitle, setExpTitle] = useState('')
  const [expAmount, setExpAmount] = useState('')
  const [expCategory, setExpCategory] = useState('Stock')
  const [expDate, setExpDate] = useState(todayParts.isoDate)
  const [deleteExpenseTarget, setDeleteExpenseTarget] = useState(null)
  const [submittingExp, setSubmittingExp] = useState(false)

  const selectedMonthKey = `${selectedYear}-${selectedMonth}`

  const normalizedRange = useMemo(() => {
    const start = fromDate || monthStartIso
    const end = toDate || todayParts.isoDate
    return start <= end ? { start, end } : { start: end, end: start }
  }, [fromDate, toDate, monthStartIso, todayParts.isoDate])

  const applyPreset = (preset) => {
    const now = new Date()
    const endParts = getLocalDateParts(now)
    if (preset === 'today') {
      setFromDate(endParts.isoDate)
      setToDate(endParts.isoDate)
    } else if (preset === 'last7') {
      const startObj = new Date(now)
      startObj.setDate(now.getDate() - 6)
      const startParts = getLocalDateParts(startObj)
      setFromDate(startParts.isoDate)
      setToDate(endParts.isoDate)
    } else if (preset === 'thisMonth') {
      setFromDate(`${endParts.year}-${endParts.month}-01`)
      setToDate(endParts.isoDate)
    }
  }

  const sevenDaysAgoIso = useMemo(() => {
    const startObj = new Date(
      Number(todayParts.year),
      Number(todayParts.month) - 1,
      Number(todayParts.day) - 6
    )
    return getLocalDateParts(startObj).isoDate
  }, [todayParts.year, todayParts.month, todayParts.day])

  const activePreset = useMemo(() => {
    const end = todayParts.isoDate
    if (fromDate === end && toDate === end) return 'today'
    if (fromDate === sevenDaysAgoIso && toDate === end) return 'last7'
    if (fromDate === monthStartIso && toDate === end) return 'thisMonth'
    return ''
  }, [fromDate, toDate, todayParts.isoDate, sevenDaysAgoIso, monthStartIso])

  const availableYears = useMemo(() => {
    const yearSet = new Set([
      Number(todayParts.year) - 1,
      Number(todayParts.year),
      Number(todayParts.year) + 1,
    ])
    for (const s of sales) {
      if (s.monthKey) yearSet.add(Number(s.monthKey.slice(0, 4)))
    }
    for (const ex of expenses) {
      if (ex.date) yearSet.add(Number(ex.date.slice(0, 4)))
    }
    return Array.from(yearSet)
      .filter((y) => !Number.isNaN(y))
      .sort((a, b) => b - a)
      .map(String)
  }, [sales, expenses, todayParts.year])

  const filteredSales = useMemo(() => {
    return sales
      .filter((sale) => {
        if (filterMode === 'monthly') {
          const key = sale.monthKey || getLocalDateParts(sale.createdAt).monthKey
          return key === selectedMonthKey
        }
        const dateKey = sale.dateKey || getLocalDateParts(sale.createdAt).isoDate
        return dateKey >= normalizedRange.start && dateKey <= normalizedRange.end
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [sales, filterMode, selectedMonthKey, normalizedRange])

  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((exp) => {
        const expDateStr = String(exp.date || '')
        if (filterMode === 'monthly') {
          return expDateStr.slice(0, 7) === selectedMonthKey
        }
        return expDateStr >= normalizedRange.start && expDateStr <= normalizedRange.end
      })
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
  }, [expenses, filterMode, selectedMonthKey, normalizedRange])

  const kpis = useMemo(() => {
    const billCount = filteredSales.length
    const salesTotal = filteredSales.reduce((sum, s) => sum + (Number(s.grandTotal) || 0), 0)
    const expenseTotal = filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
    const netIncome = salesTotal - expenseTotal
    return { billCount, salesTotal, expenseTotal, netIncome }
  }, [filteredSales, filteredExpenses])

  const handleExpenseSubmit = async (e) => {
    e.preventDefault()
    if (submittingExp || isSaving) return
    const title = expTitle.trim()
    const amount = Number(expAmount)

    if (!title) {
      onNotify('warning', 'Please enter an expense title.')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify('warning', 'Please enter a valid expense amount greater than 0.')
      return
    }
    if (!expDate) {
      onNotify('warning', 'Please choose an expense date.')
      return
    }

    setSubmittingExp(true)
    try {
      const ok = await onAddExpense({
        title,
        amount: Math.round(amount * 100) / 100,
        category: expCategory,
        date: expDate,
      })

      if (ok) {
        setExpTitle('')
        setExpAmount('')
        onNotify('success', `Recorded expense "${title}" (${formatMoney(amount)}).`)
      }
    } finally {
      setSubmittingExp(false)
    }
  }

  const confirmDeleteExpense = async () => {
    if (!deleteExpenseTarget || submittingExp) return
    const target = deleteExpenseTarget
    setSubmittingExp(true)
    try {
      const ok = await onDeleteExpense(target.id)
      if (ok) {
        onNotify('success', `Deleted expense "${target.title}".`)
        setDeleteExpenseTarget(null)
      }
    } finally {
      setSubmittingExp(false)
    }
  }

  const isProfitPositive = kpis.netIncome >= 0
  const periodLabel =
    filterMode === 'monthly'
      ? `${MONTH_NAMES[Number(selectedMonth) - 1]} ${selectedYear}`
      : `${normalizedRange.start} to ${normalizedRange.end}`

  return (
    <div className="space-y-5">
      {/* Filter Bar: Monthly / Date Range */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Business Reports
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing data for {periodLabel}
              </p>
            </div>
          </div>

          {/* Filter Mode Toggle Tabs */}
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-1 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setFilterMode('monthly')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold active:scale-95 transition-all ${
                filterMode === 'monthly'
                  ? 'bg-white dark:bg-slate-900 text-navy dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('range')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold active:scale-95 transition-all ${
                filterMode === 'range'
                  ? 'bg-white dark:bg-slate-900 text-navy dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Date Range
            </button>
          </div>
        </div>

        {filterMode === 'monthly' ? (
          <div className="grid grid-cols-2 sm:flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <select
              aria-label="Select Month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
            >
              {MONTH_NAMES.map((name, idx) => {
                const val = String(idx + 1).padStart(2, '0')
                return (
                  <option key={val} value={val}>
                    {name}
                  </option>
                )
              })}
            </select>

            <select
              aria-label="Select Year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            {/* Quick Preset Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyPreset('today')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold border active:scale-95 transition-all ${
                  activePreset === 'today'
                    ? 'bg-navy dark:bg-royal text-white border-navy dark:border-royal'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => applyPreset('last7')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold border active:scale-95 transition-all ${
                  activePreset === 'last7'
                    ? 'bg-navy dark:bg-royal text-white border-navy dark:border-royal'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => applyPreset('thisMonth')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold border active:scale-95 transition-all ${
                  activePreset === 'thisMonth'
                    ? 'bg-navy dark:bg-royal text-white border-navy dark:border-royal'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                This Month
              </button>
            </div>

            {/* From Date & To Date Pickers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-3.5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Sales (Bills)
            </span>
            <div className="w-8 h-8 rounded-lg bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-blue-400 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-extrabold text-navy dark:text-white tabular-nums">
            {kpis.billCount}
          </p>
          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400 dark:text-slate-500">
            Invoices in period
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Sales Amount
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-royal dark:text-blue-400 flex items-center justify-center shrink-0">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-extrabold text-navy dark:text-blue-400 tabular-nums truncate">
            {formatCompactINR(kpis.salesTotal)}
          </p>
          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400 dark:text-slate-500">
            Gross billing total
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Total Expenses
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums truncate">
            {formatCompactINR(kpis.expenseTotal)}
          </p>
          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400 dark:text-slate-500">
            {filteredExpenses.length} {filteredExpenses.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>

        <div
          className={`rounded-2xl border shadow-sm p-3.5 sm:p-4 ${
            isProfitPositive
              ? 'bg-emerald-50/70 dark:bg-emerald-950/35 border-emerald-200/80 dark:border-emerald-900'
              : 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-200/80 dark:border-rose-900'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                isProfitPositive
                  ? 'text-emerald-800 dark:text-emerald-300'
                  : 'text-rose-800 dark:text-rose-300'
              }`}
            >
              Net Income / Profit
            </span>
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                isProfitPositive
                  ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
              }`}
            >
              {isProfitPositive ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
            </div>
          </div>
          <p
            className={`mt-2 text-xl sm:text-2xl font-extrabold tabular-nums truncate ${
              isProfitPositive
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {kpis.netIncome < 0 ? '-' : ''}
            {formatCompactINR(Math.abs(kpis.netIncome))}
          </p>
          <p
            className={`mt-0.5 text-[11px] sm:text-xs font-medium ${
              isProfitPositive
                ? 'text-emerald-700/80 dark:text-emerald-300/70'
                : 'text-rose-700/80 dark:text-rose-300/70'
            }`}
          >
            Sales minus expenses
          </p>
        </div>
      </div>

      {/* Main Content Grid: Expenses & Sales History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Expense Tracker */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Expense Tracker
            </h3>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {filteredExpenses.length} entries
            </span>
          </div>

          <form
            onSubmit={handleExpenseSubmit}
            className="p-4 sm:p-5 bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Expense Title *
              </label>
              <input
                type="text"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                placeholder="e.g., Shop Rent, Stock Purchase"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-royal"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Amount (₹) *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="500"
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-royal"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Category
                </label>
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-royal"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full min-h-[44px] px-2.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-royal"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingExp || isSaving}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700 disabled:opacity-50 active:scale-95 text-white text-sm font-semibold shadow-xs transition-all"
            >
              {submittingExp ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PlusCircle className="w-4 h-4" />
              )}
              {submittingExp ? 'Saving...' : 'Add Expense'}
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {filteredExpenses.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No expenses recorded for {periodLabel}.
              </div>
            ) : (
              filteredExpenses.map((exp) => (
                <div
                  key={exp.id}
                  className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {exp.category}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums">
                        {exp.date}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {exp.title}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                      - {formatMoney(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeleteExpenseTarget(exp)}
                      aria-label={`Delete expense ${exp.title}`}
                      className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 active:scale-95 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sales History */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Sales History
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap any bill to view or re-download invoice image
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {filteredSales.length} {filteredSales.length === 1 ? 'bill' : 'bills'}
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {filteredSales.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No sales recorded for {periodLabel}.
              </div>
            ) : (
              filteredSales.map((sale) => {
                const isSettled = sale.paymentStatus === 'Cleared / Settled'
                return (
                  <button
                    key={sale.id}
                    type="button"
                    onClick={() => onOpenInvoiceModal(sale)}
                    className="w-full min-h-[64px] text-left px-4 sm:px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 active:scale-[0.99] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-extrabold text-navy dark:text-white">
                          #{sale.invoiceNo}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-blue-300">
                          {sale.paymentMode}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            isSettled
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {sale.paymentStatus}
                        </span>
                      </div>
                      <p className="mt-1 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {sale.customerName || 'Walk-in Customer'}
                        {sale.customerPhone ? ` • ${sale.customerPhone}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                        {formatDisplayDateTime(sale.createdAt)} • Billed by {sale.billedBy || 'sanu'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-base font-extrabold text-navy dark:text-blue-400 tabular-nums">
                        {formatMoney(sale.grandTotal)}
                      </span>
                      <span className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold">
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Delete Expense Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteExpenseTarget)}
        title="Delete Expense Entry"
        message={
          deleteExpenseTarget
            ? `Remove "${deleteExpenseTarget.title}" (${formatMoney(deleteExpenseTarget.amount)}) from expenses?`
            : ''
        }
        confirmLabel={submittingExp ? 'Deleting...' : 'Delete Expense'}
        variant="danger"
        isBusy={submittingExp}
        onConfirm={confirmDeleteExpense}
        onCancel={() => {
          if (!submittingExp) setDeleteExpenseTarget(null)
        }}
      />
    </div>
  )
}
