import { SHOP_INFO } from '../data/defaultData'

const STORAGE_KEYS = {
  AUTH_SESSION: 'km_auth',
  REMEMBER_SESSION: 'km_rem',
  THEME: 'km_pos_theme',
}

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

function toValidDate(dateInput = new Date()) {
  const candidate = dateInput instanceof Date ? dateInput : new Date(dateInput)
  return Number.isNaN(candidate.getTime()) ? new Date() : candidate
}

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
  const sessionFlag = safeStorageGet(sessionStorage, STORAGE_KEYS.AUTH_SESSION)
  const localAuthFlag = safeStorageGet(localStorage, STORAGE_KEYS.AUTH_SESSION)
  const rememberFlag = safeStorageGet(localStorage, STORAGE_KEYS.REMEMBER_SESSION)
  return sessionFlag === 'true' || (localAuthFlag === 'true' && rememberFlag === 'true')
}

export function setSessionAuthenticated(rememberMe) {
  safeStorageSet(sessionStorage, STORAGE_KEYS.AUTH_SESSION, 'true')
  if (rememberMe) {
    safeStorageSet(localStorage, STORAGE_KEYS.AUTH_SESSION, 'true')
    safeStorageSet(localStorage, STORAGE_KEYS.REMEMBER_SESSION, 'true')
  } else {
    safeStorageRemove(localStorage, STORAGE_KEYS.AUTH_SESSION)
    safeStorageRemove(localStorage, STORAGE_KEYS.REMEMBER_SESSION)
  }
}

export function clearSessionAuthenticated() {
  safeStorageRemove(sessionStorage, STORAGE_KEYS.AUTH_SESSION)
  safeStorageRemove(localStorage, STORAGE_KEYS.AUTH_SESSION)
  safeStorageRemove(localStorage, STORAGE_KEYS.REMEMBER_SESSION)
}

export function getNextInvoiceNumber(sales = [], invoiceSequences = {}) {
  const { compactDate } = getLocalDateParts()
  const prefix = `INV-${compactDate}-`
  const storedSeq = Math.max(0, parseInt(String(invoiceSequences?.[compactDate] || '0'), 10) || 0)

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

export function exportBackupJson({
  products,
  sales,
  expenses,
  invoiceSequences,
  settings,
  credentials,
}) {
  const { isoDate } = getLocalDateParts()
  const payload = {
    app: SHOP_INFO.name,
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      products,
      sales,
      expenses,
      invoiceSequences: invoiceSequences || {},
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
