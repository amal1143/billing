import {
  DEFAULT_CREDENTIALS,
  DEFAULT_LOGO,
  DEFAULT_LOW_STOCK_LIMIT,
  DEFAULT_SETTINGS,
  SHOP_INFO,
} from '../data/defaultData'

const STORAGE_KEYS = {
  PRODUCTS: 'kmMobileTech.v2_clean.products',
  SALES: 'kmMobileTech.v2_clean.sales',
  EXPENSES: 'kmMobileTech.v2_clean.expenses',
  INVOICE_SEQ_PREFIX: 'kmMobileTech.v2_clean.invoice_seq_',
  MIGRATED_FLAG: 'kmMobileTech.v2_clean.migrated',
  SETTINGS: 'km_pos_settings',
  CREDENTIALS: 'km_pos_credentials',
  REMEMBER_SESSION: 'km_pos_remember_session',
  SESSION_ACTIVE: 'km_pos_session_active',
  THEME: 'km_pos_theme',
}

const LEGACY_KEYS = [
  'kmMobileTech.v1',
  'km_pos_products',
  'km_pos_sales',
  'km_pos_expenses',
]

const OLD_SVG_LOGO_PREFIX =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmci'

function safeStorageGet(storage, key) {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function safeStorageSet(storage, key, value) {
  try {
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

function safeStorageRemove(storage, key) {
  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}

function safeListLocalStorageKeys(prefix) {
  try {
    const matched = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i)
      if (k && k.startsWith(prefix)) {
        matched.push(k)
      }
    }
    return matched
  } catch {
    return []
  }
}

function safeParse(raw, fallback) {
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function toValidDate(dateInput = new Date()) {
  const candidate = dateInput instanceof Date ? dateInput : new Date(dateInput)
  return Number.isNaN(candidate.getTime()) ? new Date() : candidate
}

function ensureCleanV2Migration() {
  if (typeof localStorage === 'undefined') return
  if (safeStorageGet(localStorage, STORAGE_KEYS.MIGRATED_FLAG) === 'true') return

  for (const legacyKey of LEGACY_KEYS) {
    safeStorageRemove(localStorage, legacyKey)
  }

  for (const legacySeqKey of safeListLocalStorageKeys('km_pos_invoice_seq_')) {
    safeStorageRemove(localStorage, legacySeqKey)
  }

  safeStorageSet(localStorage, STORAGE_KEYS.MIGRATED_FLAG, 'true')
}

ensureCleanV2Migration()

export function getLocalDateParts(dateInput = new Date()) {
  const dateObj = toValidDate(dateInput)
  const year = String(dateObj.getFullYear())
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const day = String(dateObj.getDate()).padStart(2, '0')
  const hours = String(dateObj.getHours()).padStart(2, '0')
  const minutes = String(dateObj.getMinutes()).padStart(2, '0')
  return {
    year,
    month,
    day,
    hours,
    minutes,
    compactDate: `${year}${month}${day}`,
    isoDate: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
    displayDate: `${day}-${month}-${year}`,
  }
}

export function formatDisplayDateTime(dateInput) {
  const dateObj = toValidDate(dateInput)
  const day = String(dateObj.getDate()).padStart(2, '0')
  const month = String(dateObj.getMonth() + 1).padStart(2, '0')
  const year = dateObj.getFullYear()
  const time = dateObj.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  return `${day}-${month}-${year}, ${time}`
}

export function formatMoney(value) {
  const num = Number(value) || 0
  return `₹${num.toFixed(2)}`
}

export function formatCompactINR(value) {
  const num = Number(value) || 0
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function normalizeProduct(item, fallbackId) {
  return {
    id: String(item?.id || fallbackId),
    name: String(item?.name || 'Unnamed Item'),
    sku: String(item?.sku || ''),
    price: Math.max(0, Number(item?.price) || 0),
    qty: Math.max(0, Math.floor(Number(item?.qty) || 0)),
    lowStockLimit: Math.max(0, Math.floor(Number(item?.lowStockLimit ?? DEFAULT_LOW_STOCK_LIMIT))),
  }
}

export function loadProducts() {
  const raw = safeStorageGet(localStorage, STORAGE_KEYS.PRODUCTS)
  if (!raw) return []
  const parsed = safeParse(raw, null)
  if (!Array.isArray(parsed)) return []
  return parsed
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) =>
      normalizeProduct(item, `prod-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`)
    )
}

export function saveProducts(products) {
  return safeStorageSet(localStorage, STORAGE_KEYS.PRODUCTS, JSON.stringify(products))
}

export function loadSales() {
  const parsed = safeParse(safeStorageGet(localStorage, STORAGE_KEYS.SALES), [])
  if (!Array.isArray(parsed)) return []
  return parsed.filter((item) => item && typeof item === 'object')
}

export function saveSales(sales) {
  return safeStorageSet(localStorage, STORAGE_KEYS.SALES, JSON.stringify(sales))
}

export function loadExpenses() {
  const parsed = safeParse(safeStorageGet(localStorage, STORAGE_KEYS.EXPENSES), [])
  if (!Array.isArray(parsed)) return []
  return parsed.filter((item) => item && typeof item === 'object')
}

export function saveExpenses(expenses) {
  return safeStorageSet(localStorage, STORAGE_KEYS.EXPENSES, JSON.stringify(expenses))
}

export function loadSettings() {
  const parsed = safeParse(safeStorageGet(localStorage, STORAGE_KEYS.SETTINGS), null)
  if (!parsed || typeof parsed !== 'object') {
    const initial = {
      defaultBilledBy: DEFAULT_SETTINGS.defaultBilledBy,
      logo: DEFAULT_LOGO,
    }
    safeStorageSet(localStorage, STORAGE_KEYS.SETTINGS, JSON.stringify(initial))
    return initial
  }

  const hasValidCustomLogo =
    typeof parsed.logo === 'string' &&
    parsed.logo.length > 0 &&
    !parsed.logo.startsWith(OLD_SVG_LOGO_PREFIX)

  const normalized = {
    defaultBilledBy: String(parsed.defaultBilledBy || DEFAULT_SETTINGS.defaultBilledBy),
    logo: hasValidCustomLogo ? parsed.logo : DEFAULT_LOGO,
  }

  if (!hasValidCustomLogo) {
    safeStorageSet(localStorage, STORAGE_KEYS.SETTINGS, JSON.stringify(normalized))
  }

  return normalized
}

export function saveSettings(settings) {
  return safeStorageSet(localStorage, STORAGE_KEYS.SETTINGS, JSON.stringify(settings))
}

export function loadCredentials() {
  const parsed = safeParse(safeStorageGet(localStorage, STORAGE_KEYS.CREDENTIALS), null)
  if (!parsed || typeof parsed !== 'object' || !parsed.username || !parsed.password) {
    const initial = { ...DEFAULT_CREDENTIALS }
    safeStorageSet(localStorage, STORAGE_KEYS.CREDENTIALS, JSON.stringify(initial))
    return initial
  }
  return {
    username: String(parsed.username),
    password: String(parsed.password),
  }
}

export function saveCredentials(credentials) {
  return safeStorageSet(localStorage, STORAGE_KEYS.CREDENTIALS, JSON.stringify(credentials))
}

export function loadTheme() {
  const saved = safeStorageGet(localStorage, STORAGE_KEYS.THEME)
  return saved === 'dark' ? 'dark' : 'light'
}

export function saveTheme(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light'
  safeStorageSet(localStorage, STORAGE_KEYS.THEME, normalized)
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', normalized === 'dark')
  }
}

export function isSessionAuthenticated() {
  const sessionFlag = safeStorageGet(sessionStorage, STORAGE_KEYS.SESSION_ACTIVE)
  const rememberFlag = safeStorageGet(localStorage, STORAGE_KEYS.REMEMBER_SESSION)
  return sessionFlag === 'true' || rememberFlag === 'true'
}

export function setSessionAuthenticated(rememberMe) {
  safeStorageSet(sessionStorage, STORAGE_KEYS.SESSION_ACTIVE, 'true')
  if (rememberMe) {
    safeStorageSet(localStorage, STORAGE_KEYS.REMEMBER_SESSION, 'true')
  } else {
    safeStorageRemove(localStorage, STORAGE_KEYS.REMEMBER_SESSION)
  }
}

export function clearSessionAuthenticated() {
  safeStorageRemove(sessionStorage, STORAGE_KEYS.SESSION_ACTIVE)
  safeStorageRemove(localStorage, STORAGE_KEYS.REMEMBER_SESSION)
}

export function getNextInvoiceNumber(sales = []) {
  const { compactDate } = getLocalDateParts()
  const prefix = `INV-${compactDate}-`
  const seqKey = `${STORAGE_KEYS.INVOICE_SEQ_PREFIX}${compactDate}`
  const storedSeq = Math.max(0, parseInt(safeStorageGet(localStorage, seqKey) || '0', 10) || 0)

  let maxFromSales = 0
  for (const sale of sales) {
    if (typeof sale?.invoiceNo === 'string' && sale.invoiceNo.startsWith(prefix)) {
      const tail = parseInt(sale.invoiceNo.slice(prefix.length), 10)
      if (!Number.isNaN(tail) && tail > maxFromSales) {
        maxFromSales = tail
      }
    }
  }

  const nextSeq = Math.max(storedSeq, maxFromSales) + 1
  return `${prefix}${String(nextSeq).padStart(4, '0')}`
}

export function commitInvoiceNumber(invoiceNo) {
  if (typeof invoiceNo !== 'string') return
  const match = invoiceNo.match(/^INV-(\d{8})-(\d+)$/)
  if (!match) return
  const [, compactDate, seqStr] = match
  const seqNum = parseInt(seqStr, 10) || 0
  const seqKey = `${STORAGE_KEYS.INVOICE_SEQ_PREFIX}${compactDate}`
  const existing = parseInt(safeStorageGet(localStorage, seqKey) || '0', 10) || 0
  if (seqNum > existing) {
    safeStorageSet(localStorage, seqKey, String(seqNum))
  }
}

function collectInvoiceSequences() {
  const sequences = {}
  for (const key of safeListLocalStorageKeys(STORAGE_KEYS.INVOICE_SEQ_PREFIX)) {
    const val = parseInt(safeStorageGet(localStorage, key) || '0', 10) || 0
    sequences[key] = val
  }
  return sequences
}

function clearInvoiceSequences() {
  for (const key of safeListLocalStorageKeys(STORAGE_KEYS.INVOICE_SEQ_PREFIX)) {
    safeStorageRemove(localStorage, key)
  }
}

export function exportBackupJson({ products, sales, expenses, settings, credentials }) {
  const { isoDate } = getLocalDateParts()
  const payload = {
    app: SHOP_INFO.name,
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      products,
      sales,
      expenses,
      invoiceSequences: collectInvoiceSequences(),
      settings,
      credentials,
    },
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `km-mobile-backup-${isoDate}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function parseAndRestoreBackup(jsonText) {
  const parsed = JSON.parse(jsonText)
  const source = parsed && typeof parsed === 'object' && parsed.data ? parsed.data : parsed

  if (!source || typeof source !== 'object') {
    throw new Error('Invalid backup file format.')
  }

  const hasProducts = Array.isArray(source.products)
  const hasSales = Array.isArray(source.sales)
  const hasExpenses = Array.isArray(source.expenses)

  if (!hasProducts && !hasSales && !hasExpenses && !source.settings) {
    throw new Error('Backup file does not contain valid POS data.')
  }

  const restoredProducts = hasProducts
    ? source.products
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => normalizeProduct(item, `prod-restored-${idx}-${Date.now()}`))
    : loadProducts()

  const restoredSales = hasSales
    ? source.sales.filter((item) => item && typeof item === 'object')
    : loadSales()

  const restoredExpenses = hasExpenses
    ? source.expenses.filter((item) => item && typeof item === 'object')
    : loadExpenses()

  const restoredLogo =
    typeof source.settings?.logo === 'string' &&
    source.settings.logo.length > 0 &&
    !source.settings.logo.startsWith(OLD_SVG_LOGO_PREFIX)
      ? source.settings.logo
      : DEFAULT_LOGO

  const restoredSettings =
    source.settings && typeof source.settings === 'object'
      ? {
          defaultBilledBy: String(source.settings.defaultBilledBy || DEFAULT_SETTINGS.defaultBilledBy),
          logo: restoredLogo,
        }
      : loadSettings()

  const restoredCredentials =
    source.credentials &&
    typeof source.credentials === 'object' &&
    source.credentials.username &&
    source.credentials.password
      ? {
          username: String(source.credentials.username),
          password: String(source.credentials.password),
        }
      : loadCredentials()

  const savedOk =
    saveProducts(restoredProducts) &&
    saveSales(restoredSales) &&
    saveExpenses(restoredExpenses) &&
    saveSettings(restoredSettings) &&
    saveCredentials(restoredCredentials)

  if (!savedOk) {
    throw new Error('Browser storage is full or blocked. Could not save restored data.')
  }

  clearInvoiceSequences()
  if (source.invoiceSequences && typeof source.invoiceSequences === 'object') {
    for (const [key, value] of Object.entries(source.invoiceSequences)) {
      if (key.startsWith(STORAGE_KEYS.INVOICE_SEQ_PREFIX)) {
        const seqNum = Math.max(0, parseInt(String(value), 10) || 0)
        if (seqNum > 0) {
          safeStorageSet(localStorage, key, String(seqNum))
        }
      }
    }
  }

  return {
    products: restoredProducts,
    sales: restoredSales,
    expenses: restoredExpenses,
    settings: restoredSettings,
    credentials: restoredCredentials,
  }
}

export function clearAllBusinessData() {
  saveProducts([])
  safeStorageRemove(localStorage, STORAGE_KEYS.SALES)
  safeStorageRemove(localStorage, STORAGE_KEYS.EXPENSES)
  clearInvoiceSequences()

  return {
    products: [],
    sales: [],
    expenses: [],
  }
}
