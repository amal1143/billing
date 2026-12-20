import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  Boxes,
  LogOut,
  Moon,
  ReceiptText,
  Settings as SettingsIcon,
  Sun,
} from 'lucide-react'
import Billing from './components/Billing'
import Inventory from './components/Inventory'
import InvoiceModal from './components/InvoiceModal'
import Login from './components/Login'
import Reports from './components/Reports'
import Settings from './components/Settings'
import Toast from './components/Toast'
import { SHOP_INFO } from './data/defaultData'
import {
  clearSessionAuthenticated,
  commitInvoiceNumber,
  isSessionAuthenticated,
  loadCredentials,
  loadExpenses,
  loadProducts,
  loadSales,
  loadSettings,
  loadTheme,
  saveCredentials,
  saveExpenses,
  saveProducts,
  saveSales,
  saveSettings,
  saveTheme,
  setSessionAuthenticated,
} from './utils/storage'

const NAV_TABS = [
  { id: 'billing', label: 'Billing', icon: ReceiptText },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
]

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => isSessionAuthenticated())
  const [activeTab, setActiveTab] = useState('billing')
  const [theme, setTheme] = useState(() => loadTheme())

  const [products, setProducts] = useState(() => loadProducts())
  const [sales, setSales] = useState(() => loadSales())
  const [expenses, setExpenses] = useState(() => loadExpenses())
  const [settings, setSettings] = useState(() => loadSettings())
  const [credentials, setCredentials] = useState(() => loadCredentials())

  const [invoiceModalBill, setInvoiceModalBill] = useState(null)
  const [toasts, setToasts] = useState([])
  const toastTimersRef = useRef(new Map())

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

  const stockAlertCount = useMemo(() => {
    return products.filter((p) => p.qty <= p.lowStockLimit).length
  }, [products])

  const handleLoginSuccess = (rememberMe) => {
    setSessionAuthenticated(rememberMe)
    setIsAuthenticated(true)
    notify('success', `Welcome back to ${SHOP_INFO.name}!`)
  }

  const handleLogout = () => {
    clearSessionAuthenticated()
    setIsAuthenticated(false)
    setInvoiceModalBill(null)
  }

  // Inventory CRUD
  const handleAddProduct = (newItem) => {
    const created = {
      ...newItem,
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    }
    setProducts((prev) => {
      const next = [...prev, created]
      saveProducts(next)
      return next
    })
  }

  const handleUpdateProduct = (productId, updatedFields) => {
    setProducts((prev) => {
      const next = prev.map((item) =>
        item.id === productId ? { ...item, ...updatedFields } : item
      )
      saveProducts(next)
      return next
    })
  }

  const handleDeleteProduct = (productId) => {
    setProducts((prev) => {
      const next = prev.filter((item) => item.id !== productId)
      saveProducts(next)
      return next
    })
  }

  // Finalize sale: deduct stock + log sale + commit daily invoice counter
  const handleFinalizeSale = (finalizedBill) => {
    setProducts((prev) => {
      const qtyMap = new Map()
      for (const line of finalizedBill.items) {
        qtyMap.set(line.productId, (qtyMap.get(line.productId) || 0) + line.qty)
      }
      const next = prev.map((item) => {
        const deducted = qtyMap.get(item.id) || 0
        if (deducted === 0) return item
        return { ...item, qty: Math.max(0, item.qty - deducted) }
      })
      saveProducts(next)
      return next
    })

    setSales((prev) => {
      const next = [finalizedBill, ...prev]
      saveSales(next)
      return next
    })

    commitInvoiceNumber(finalizedBill.invoiceNo)
  }

  // Expenses CRUD
  const handleAddExpense = (expenseItem) => {
    setExpenses((prev) => {
      const next = [expenseItem, ...prev]
      saveExpenses(next)
      return next
    })
  }

  const handleDeleteExpense = (expenseId) => {
    setExpenses((prev) => {
      const next = prev.filter((item) => item.id !== expenseId)
      saveExpenses(next)
      return next
    })
  }

  // Settings, Credentials, Backup & Factory Reset
  const handleUpdateSettings = (nextSettings) => {
    const ok = saveSettings(nextSettings)
    if (!ok) {
      notify('error', 'Browser storage quota exceeded. Try a smaller logo image.')
      return false
    }
    setSettings(nextSettings)
    return true
  }

  const handleUpdateCredentials = (nextCreds) => {
    const ok = saveCredentials(nextCreds)
    if (!ok) {
      notify('error', 'Could not save credentials to browser storage.')
      return false
    }
    setCredentials(nextCreds)
    return true
  }

  const handleRestoreBackup = (restored) => {
    setProducts(restored.products)
    setSales(restored.sales)
    setExpenses(restored.expenses)
    setSettings(restored.settings)
    setCredentials(restored.credentials)
  }

  const handleDeleteAllData = (cleared) => {
    setProducts(cleared.products)
    setSales(cleared.sales)
    setExpenses(cleared.expenses)
    setInvoiceModalBill(null)
  }

  if (!isAuthenticated) {
    return (
      <>
        <Login
          logo={settings.logo}
          credentials={credentials}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onLoginSuccess={handleLoginSuccess}
        />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    )
  }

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
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-navy dark:text-white truncate">
                {SHOP_INFO.name}
              </h1>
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
        {activeTab === 'billing' && (
          <Billing
            products={products}
            sales={sales}
            settings={settings}
            onFinalizeSale={handleFinalizeSale}
            onOpenInvoiceModal={(bill) => setInvoiceModalBill(bill)}
            onNotify={notify}
          />
        )}

        {activeTab === 'inventory' && (
          <Inventory
            products={products}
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
            onAddExpense={handleAddExpense}
            onDeleteExpense={handleDeleteExpense}
            onOpenInvoiceModal={(bill) => setInvoiceModalBill(bill)}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <Settings
            settings={settings}
            credentials={credentials}
            products={products}
            sales={sales}
            expenses={expenses}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onUpdateSettings={handleUpdateSettings}
            onUpdateCredentials={handleUpdateCredentials}
            onRestoreBackup={handleRestoreBackup}
            onDeleteAllData={handleDeleteAllData}
            onNotify={notify}
          />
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
