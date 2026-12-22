import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  Boxes,
  Cloud,
  Loader2,
  LogOut,
  Moon,
  ReceiptText,
  RefreshCw,
  Settings as SettingsIcon,
  Sun,
  WifiOff,
} from 'lucide-react'
import Billing from './components/Billing'
import Inventory from './components/Inventory'
import InvoiceModal from './components/InvoiceModal'
import Login from './components/Login'
import Reports from './components/Reports'
import Settings from './components/Settings'
import Toast from './components/Toast'
import { DEFAULT_SETTINGS, SHOP_INFO } from './data/defaultData'
import { loadTheme, saveTheme } from './utils/storage'
import {
  SETTINGS_KEYS,
  clearAllBusinessDataInDb,
  createSaleAndDeductStock,
  deleteExpenseById,
  deleteProductById,
  fetchAllPosData,
  fromDbExpense,
  fromDbProduct,
  fromDbSale,
  insertExpense,
  insertProduct,
  normalizeInvoiceSequences,
  normalizeShopSettings,
  restoreBackupToDb,
  saveShopSettingsToDb,
  signInWithEmail,
  signOutAuth,
  supabase,
  updateAuthPassword,
  updateProductById,
  verifyAuthPassword,
} from './utils/supabase'

const NAV_TABS = [
  { id: 'billing', label: 'Billing', icon: ReceiptText },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
]

function getErrorText(err, fallback) {
  if (!navigator.onLine) {
    return 'You appear to be offline. Please check your internet connection and retry.'
  }
  if (err && typeof err.message === 'string' && err.message.trim()) {
    return `${fallback} (${err.message})`
  }
  return fallback
}

export default function App() {
  const [authState, setAuthState] = useState({ checking: true, session: null })
  const [activeTab, setActiveTab] = useState('billing')
  const [theme, setTheme] = useState(() => loadTheme())

  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [expenses, setExpenses] = useState([])
  const [invoiceSequences, setInvoiceSequences] = useState({})
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS }))

  const [cloudStatus, setCloudStatus] = useState({ loaded: false, error: '', retrying: false })
  const [pendingOpsCount, setPendingOpsCount] = useState(0)

  const [invoiceModalBill, setInvoiceModalBill] = useState(null)
  const [toasts, setToasts] = useState([])
  const toastTimersRef = useRef(new Map())

  const session = authState.session
  const isAuthenticated = Boolean(session?.user)
  const userEmail = session?.user?.email || ''

  useEffect(() => {
    saveTheme(theme)
  }, [theme])

  useEffect(() => {
    const timersMap = toastTimersRef.current
    return () => {
      for (const timerId of timersMap.values()) {
        clearTimeout(timerId)
      }
      timersMap.clear()
    }
  }, [])

  // Check active Supabase Auth session and subscribe to auth changes
  useEffect(() => {
    let active = true

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        setAuthState({ checking: false, session: data?.session || null })
      })
      .catch(() => {
        if (!active) return
        setAuthState({ checking: false, session: null })
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setAuthState({ checking: false, session: nextSession || null })
      if (!nextSession) {
        setProducts([])
        setSales([])
        setExpenses([])
        setInvoiceSequences({})
        setInvoiceModalBill(null)
        setCloudStatus({ loaded: false, error: '', retrying: false })
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  const notify = useCallback((type, message) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev, { id, type, message }])
    const timerId = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
      toastTimersRef.current.delete(id)
    }, 4000)
    toastTimersRef.current.set(id, timerId)
  }, [])

  const dismissToast = useCallback((id) => {
    const timerId = toastTimersRef.current.get(id)
    if (timerId) {
      clearTimeout(timerId)
      toastTimersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const runWithSaving = useCallback(async (taskFn) => {
    setPendingOpsCount((c) => c + 1)
    try {
      return await taskFn()
    } finally {
      setPendingOpsCount((c) => Math.max(0, c - 1))
    }
  }, [])

  const applyCloudSnapshot = useCallback((data) => {
    setProducts(data.products)
    setSales(data.sales)
    setExpenses(data.expenses)
    setSettings(data.settings)
    setInvoiceSequences(data.invoiceSequences)
  }, [])

  const loadCloudData = useCallback(async () => {
    setCloudStatus((prev) => ({ ...prev, retrying: true, error: '' }))
    try {
      const data = await fetchAllPosData()
      applyCloudSnapshot(data)
      setCloudStatus({ loaded: true, error: '', retrying: false })
    } catch (err) {
      const msg = getErrorText(err, 'Could not load cloud data from Supabase.')
      setCloudStatus({ loaded: false, error: msg, retrying: false })
      notify('error', msg)
    }
  }, [applyCloudSnapshot, notify])

  // Load initial data + subscribe to Supabase Realtime when authenticated
  useEffect(() => {
    if (!isAuthenticated) return undefined
    let cancelled = false

    fetchAllPosData()
      .then((data) => {
        if (cancelled) return
        applyCloudSnapshot(data)
        setCloudStatus({ loaded: true, error: '', retrying: false })
      })
      .catch((err) => {
        if (cancelled) return
        const msg = getErrorText(err, 'Could not load cloud data from Supabase.')
        setCloudStatus({ loaded: false, error: msg, retrying: false })
        notify('error', msg)
      })

    const channel = supabase
      .channel('km-pos-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id
            if (deletedId) {
              setProducts((prev) => prev.filter((item) => item.id !== String(deletedId)))
            }
            return
          }
          if (payload.new) {
            const mapped = fromDbProduct(payload.new)
            setProducts((prev) => {
              const exists = prev.some((item) => item.id === mapped.id)
              const next = exists
                ? prev.map((item) => (item.id === mapped.id ? mapped : item))
                : [...prev, mapped]
              return next.sort((a, b) => a.name.localeCompare(b.name))
            })
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sales' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id
            if (deletedId) {
              setSales((prev) => prev.filter((item) => item.id !== String(deletedId)))
            }
            return
          }
          if (payload.new) {
            const mapped = fromDbSale(payload.new)
            setSales((prev) => {
              const exists = prev.some((item) => item.id === mapped.id)
              const next = exists
                ? prev.map((item) => (item.id === mapped.id ? mapped : item))
                : [mapped, ...prev]
              return next.sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
              )
            })
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'expenses' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = payload.old?.id
            if (deletedId) {
              setExpenses((prev) => prev.filter((item) => item.id !== String(deletedId)))
            }
            return
          }
          if (payload.new) {
            const mapped = fromDbExpense(payload.new)
            setExpenses((prev) => {
              const exists = prev.some((item) => item.id === mapped.id)
              const next = exists
                ? prev.map((item) => (item.id === mapped.id ? mapped : item))
                : [mapped, ...prev]
              return next.sort((a, b) => String(b.date).localeCompare(String(a.date)))
            })
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'settings' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedKey = payload.old?.key
            if (deletedKey === SETTINGS_KEYS.SHOP) {
              setSettings({ ...DEFAULT_SETTINGS })
            } else if (deletedKey === SETTINGS_KEYS.INVOICE_SEQ) {
              setInvoiceSequences({})
            }
            return
          }
          if (!payload.new) return
          const { key, value } = payload.new
          if (key === SETTINGS_KEYS.SHOP) {
            setSettings(normalizeShopSettings(value))
          } else if (key === SETTINGS_KEYS.INVOICE_SEQ) {
            setInvoiceSequences(normalizeInvoiceSequences(value))
          }
        }
      )
      .subscribe()

    return () => {
      cancelled = true
      supabase.removeChannel(channel)
    }
  }, [isAuthenticated, applyCloudSnapshot, notify])

  const stockAlertCount = useMemo(() => {
    return products.filter((p) => p.qty <= p.lowStockLimit).length
  }, [products])

  const handleSignIn = async (email, password) => {
    try {
      const data = await signInWithEmail(email, password)
      setAuthState({ checking: false, session: data?.session || null })
      notify('success', `Welcome back to ${SHOP_INFO.name}!`)
      return { ok: true }
    } catch (err) {
      return {
        ok: false,
        error: err?.message || 'Invalid email or password.',
      }
    }
  }

  const handleLogout = async () => {
    try {
      await signOutAuth()
      notify('info', 'Signed out successfully.')
    } catch (err) {
      notify('error', getErrorText(err, 'Failed to sign out cleanly.'))
    }
  }

  const handleVerifyPassword = async (password) => {
    return verifyAuthPassword(userEmail, password)
  }

  const handleUpdatePassword = async (newPassword) => {
    return runWithSaving(async () => {
      try {
        await updateAuthPassword(newPassword)
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Could not update account password.'))
        return false
      }
    })
  }

  // Inventory CRUD (Supabase)
  const handleAddProduct = async (newItem) => {
    return runWithSaving(async () => {
      try {
        const created = await insertProduct(newItem)
        setProducts((prev) => {
          const exists = prev.some((item) => item.id === created.id)
          const next = exists
            ? prev.map((item) => (item.id === created.id ? created : item))
            : [...prev, created]
          return next.sort((a, b) => a.name.localeCompare(b.name))
        })
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to add product to Supabase.'))
        return false
      }
    })
  }

  const handleUpdateProduct = async (productId, updatedFields) => {
    return runWithSaving(async () => {
      try {
        const updated = await updateProductById(productId, updatedFields)
        setProducts((prev) =>
          prev
            .map((item) => (item.id === productId ? updated : item))
            .sort((a, b) => a.name.localeCompare(b.name))
        )
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to update product in Supabase.'))
        return false
      }
    })
  }

  const handleDeleteProduct = async (productId) => {
    return runWithSaving(async () => {
      try {
        await deleteProductById(productId)
        setProducts((prev) => prev.filter((item) => item.id !== productId))
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to delete product from Supabase.'))
        return false
      }
    })
  }

  // Finalize sale in Supabase: insert sale + deduct stock + persist daily sequence
  const handleFinalizeSale = async (draftBill) => {
    return runWithSaving(async () => {
      try {
        const result = await createSaleAndDeductStock(draftBill, products, invoiceSequences)
        setSales((prev) => {
          const exists = prev.some((s) => s.id === result.sale.id)
          return exists
            ? prev.map((s) => (s.id === result.sale.id ? result.sale : s))
            : [result.sale, ...prev]
        })
        if (result.updatedProducts.length > 0) {
          const updatedMap = new Map(result.updatedProducts.map((p) => [p.id, p]))
          setProducts((prev) => prev.map((item) => updatedMap.get(item.id) || item))
        }
        setInvoiceSequences(result.invoiceSequences)
        return result.sale
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to save bill. Please check connection and retry.'))
        return null
      }
    })
  }

  // Expenses CRUD (Supabase)
  const handleAddExpense = async (expenseItem) => {
    return runWithSaving(async () => {
      try {
        const created = await insertExpense(expenseItem)
        setExpenses((prev) => {
          const exists = prev.some((e) => e.id === created.id)
          const next = exists
            ? prev.map((e) => (e.id === created.id ? created : e))
            : [created, ...prev]
          return next.sort((a, b) => String(b.date).localeCompare(String(a.date)))
        })
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to save expense to Supabase.'))
        return false
      }
    })
  }

  const handleDeleteExpense = async (expenseId) => {
    return runWithSaving(async () => {
      try {
        await deleteExpenseById(expenseId)
        setExpenses((prev) => prev.filter((item) => item.id !== expenseId))
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to delete expense from Supabase.'))
        return false
      }
    })
  }

  // Settings, Backup & Factory Reset (Supabase)
  const handleUpdateSettings = async (nextSettings) => {
    return runWithSaving(async () => {
      try {
        await saveShopSettingsToDb(nextSettings)
        setSettings(nextSettings)
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to save shop settings to Supabase.'))
        return false
      }
    })
  }

  const handleRestoreBackup = async (jsonText) => {
    return runWithSaving(async () => {
      try {
        const restored = await restoreBackupToDb(jsonText, settings)
        setProducts(restored.products)
        setSales(restored.sales)
        setExpenses(restored.expenses)
        setSettings(restored.settings)
        setInvoiceSequences(restored.invoiceSequences)
        return { ok: true, restored }
      } catch (err) {
        return {
          ok: false,
          error: getErrorText(err, 'Failed to restore backup into Supabase.'),
        }
      }
    })
  }

  const handleDeleteAllData = async () => {
    return runWithSaving(async () => {
      try {
        const cleared = await clearAllBusinessDataInDb()
        setProducts(cleared.products)
        setSales(cleared.sales)
        setExpenses(cleared.expenses)
        setInvoiceSequences(cleared.invoiceSequences)
        setInvoiceModalBill(null)
        return true
      } catch (err) {
        notify('error', getErrorText(err, 'Failed to clear Supabase data.'))
        return false
      }
    })
  }

  if (authState.checking) {
    return (
      <div className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-3 p-4">
        <Loader2 className="w-8 h-8 animate-spin text-royal dark:text-blue-400" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Checking authentication...
        </p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <>
        <Login
          logo={settings.logo}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onSignIn={handleSignIn}
        />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    )
  }

  const isInitialLoading =
    isAuthenticated && ((!cloudStatus.loaded && !cloudStatus.error) || cloudStatus.retrying)
  const syncError = cloudStatus.error
  const isSyncing = isInitialLoading || pendingOpsCount > 0

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-2xs pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2.5">
          {/* Brand Logo + Title */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-br from-navy/15 to-royal/20 dark:from-blue-500/20 dark:to-slate-700 border border-slate-200 dark:border-slate-700 shrink-0">
              <img
                src={settings.logo}
                alt={SHOP_INFO.name}
                className="w-full h-full rounded-full object-cover bg-white"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-navy dark:text-white truncate">
                  {SHOP_INFO.name}
                </h1>
                {isSyncing ? (
                  <span
                    title="Syncing with Supabase..."
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/70 text-royal dark:text-blue-300 border border-blue-200/80 dark:border-blue-800 shrink-0"
                  >
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span className="hidden sm:inline">Syncing</span>
                  </span>
                ) : syncError ? (
                  <button
                    type="button"
                    onClick={loadCloudData}
                    title="Sync error — tap to retry"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0"
                  >
                    <WifiOff className="w-3 h-3" />
                    <span className="hidden sm:inline">Retry</span>
                  </button>
                ) : (
                  <span
                    title="Real-time cloud sync active"
                    className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900 shrink-0"
                  >
                    <Cloud className="w-3 h-3" />
                    Live
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate hidden sm:block">
                {SHOP_INFO.address}
              </p>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold active:scale-95 transition-all ${
                    isActive
                      ? 'bg-white dark:bg-slate-900 text-navy dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/50'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-royal dark:text-blue-400' : ''}`} />
                  <span>{tab.label}</span>
                  {tab.id === 'inventory' && stockAlertCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      {stockAlertCount}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Header Right Controls: Theme Toggle + Logout */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-300 border border-slate-200 dark:border-slate-700 hover:border-red-200 dark:hover:border-red-900 active:scale-95 transition-all shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden xs:inline sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-[calc(7.75rem+env(safe-area-inset-bottom))] md:pb-8">
        {syncError && !isInitialLoading && (
          <div className="mb-4 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-200 text-xs sm:text-sm font-medium min-w-0">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span className="truncate">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={loadCloudData}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 active:scale-95 transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        )}

        {isInitialLoading && products.length === 0 && sales.length === 0 && expenses.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-royal dark:text-blue-400" />
            <p className="text-sm font-semibold">Syncing shop data from Supabase...</p>
          </div>
        ) : (
          <>
            {activeTab === 'billing' && (
              <Billing
                products={products}
                sales={sales}
                invoiceSequences={invoiceSequences}
                settings={settings}
                isSaving={pendingOpsCount > 0}
                onFinalizeSale={handleFinalizeSale}
                onOpenInvoiceModal={(bill) => setInvoiceModalBill(bill)}
                onNotify={notify}
              />
            )}

            {activeTab === 'inventory' && (
              <Inventory
                products={products}
                isSaving={pendingOpsCount > 0}
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={handleDeleteProduct}
                onNotify={notify}
              />
            )}

            {activeTab === 'reports' && (
              <Reports
                sales={sales}
                expenses={expenses}
                isSaving={pendingOpsCount > 0}
                onAddExpense={handleAddExpense}
                onDeleteExpense={handleDeleteExpense}
                onOpenInvoiceModal={(bill) => setInvoiceModalBill(bill)}
                onNotify={notify}
              />
            )}

            {activeTab === 'settings' && (
              <Settings
                settings={settings}
                userEmail={userEmail}
                products={products}
                sales={sales}
                expenses={expenses}
                invoiceSequences={invoiceSequences}
                theme={theme}
                isSaving={pendingOpsCount > 0}
                onToggleTheme={handleToggleTheme}
                onUpdateSettings={handleUpdateSettings}
                onVerifyPassword={handleVerifyPassword}
                onUpdatePassword={handleUpdatePassword}
                onRestoreBackup={handleRestoreBackup}
                onDeleteAllData={handleDeleteAllData}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] grid grid-cols-4 gap-1 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-bold active:scale-95 transition-all ${
                isActive
                  ? 'text-royal dark:text-blue-400 bg-royal-50/70 dark:bg-blue-950/50'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {tab.id === 'inventory' && stockAlertCount > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-extrabold flex items-center justify-center">
                    {stockAlertCount}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Invoice Image Preview Modal */}
      <InvoiceModal
        key={invoiceModalBill?.invoiceNo || 'closed'}
        isOpen={Boolean(invoiceModalBill)}
        bill={invoiceModalBill}
        logo={settings.logo}
        onClose={() => setInvoiceModalBill(null)}
        onNotify={notify}
      />

      {/* Toast Notifications */}
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
