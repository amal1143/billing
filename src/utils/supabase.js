import { createClient } from '@supabase/supabase-js'
import {
  DEFAULT_CREDENTIALS,
  DEFAULT_LOGO,
  DEFAULT_LOW_STOCK_LIMIT,
  DEFAULT_SETTINGS,
} from '../data/defaultData'
import { getLocalDateParts } from './storage'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables.')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

const NIL_UUID = '00000000-0000-0000-0000-000000000000'
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const OLD_SVG_LOGO_PREFIX =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmci'

export const SETTINGS_KEYS = {
  SHOP: 'shop_settings',
  AUTH: 'admin_credentials',
  INVOICE_SEQ: 'invoice_sequences',
}

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function ensureUuid(id) {
  return typeof id === 'string' && UUID_REGEX.test(id) ? id : generateUuid()
}

export function fromDbProduct(row) {
  return {
    id: String(row.id),
    name: String(row.name || 'Unnamed Item'),
    sku: String(row.sku || ''),
    price: Math.max(0, Number(row.price) || 0),
    qty: Math.max(0, Math.floor(Number(row.qty) || 0)),
    lowStockLimit: Math.max(0, Math.floor(Number(row.low ?? DEFAULT_LOW_STOCK_LIMIT))),
    createdAt: row.created_at || null,
  }
}

function toDbProduct(item, includeId = false) {
  const payload = {
    name: String(item.name || 'Unnamed Item').trim() || 'Unnamed Item',
    sku: String(item.sku || '').trim(),
    price: Math.max(0, Number(item.price) || 0),
    qty: Math.max(0, Math.floor(Number(item.qty) || 0)),
    low: Math.max(0, Math.floor(Number(item.lowStockLimit ?? DEFAULT_LOW_STOCK_LIMIT) || 0)),
  }
  if (includeId) {
    payload.id = ensureUuid(item.id)
  }
  return payload
}

export function fromDbSale(row) {
  const createdAt = row.time || row.created_at || new Date().toISOString()
  const parts = getLocalDateParts(createdAt)
  const dateKey = row.ymd ? String(row.ymd).slice(0, 10) : parts.isoDate
  const monthKey = dateKey.slice(0, 7)
  const grandTotal = Math.max(0, Number(row.grand) || 0)
  const paymentStatus = String(row.pay_status || 'Cleared / Settled')
  const isSettled = paymentStatus === 'Cleared / Settled'
  const paidAmount = isSettled ? grandTotal : 0
  const discountType = row.dtype === 'percent' ? 'percent' : 'amount'
  const discountAmount = Math.max(0, Number(row.disc) || 0)
  const discountValue = Math.max(0, Number(row.dval ?? discountAmount) || 0)

  return {
    id: String(row.id),
    invoiceNo: String(row.inv || ''),
    createdAt,
    dateKey,
    monthKey,
    customerName: String(row.customer || 'Walk-in Customer'),
    customerPhone: String(row.phone || ''),
    paymentMode: String(row.mode || 'UPI'),
    billedBy: String(row.billed_by || 'sanu'),
    paymentStatus,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Math.max(0, Number(row.sub) || 0),
    discountType,
    discountValue,
    discountAmount,
    grandTotal,
    paidAmount,
    balanceDue: Math.max(0, grandTotal - paidAmount),
  }
}

function toDbSale(bill, includeId = true) {
  const timeIso = bill.createdAt || new Date().toISOString()
  const ymd = String(bill.dateKey || getLocalDateParts(timeIso).isoDate).slice(0, 10)
  const dtype = bill.discountType === 'percent' ? 'percent' : 'amount'
  const disc = Math.max(0, Number(bill.discountAmount) || 0)
  const dval = Math.max(0, Number(bill.discountValue ?? disc) || 0)

  const payload = {
    inv: String(bill.invoiceNo || ''),
    ymd,
    time: timeIso,
    customer: String(bill.customerName || '').trim() || 'Walk-in Customer',
    phone: String(bill.customerPhone || '').trim(),
    mode: String(bill.paymentMode || 'UPI'),
    billed_by: String(bill.billedBy || '').trim() || 'sanu',
    pay_status: String(bill.paymentStatus || 'Cleared / Settled'),
    items: Array.isArray(bill.items) ? bill.items : [],
    sub: Math.max(0, Number(bill.subtotal) || 0),
    disc,
    dtype,
    dval,
    grand: Math.max(0, Number(bill.grandTotal) || 0),
  }
  if (includeId) {
    payload.id = ensureUuid(bill.id)
  }
  return payload
}

export function fromDbExpense(row) {
  return {
    id: String(row.id),
    title: String(row.title || ''),
    amount: Math.max(0, Number(row.amount) || 0),
    category: String(row.cat || 'Misc'),
    date: String(row.date || '').slice(0, 10),
    createdAt: row.created_at || new Date().toISOString(),
  }
}

function toDbExpense(exp, includeId = true) {
  const payload = {
    title: String(exp.title || 'Expense').trim() || 'Expense',
    amount: Math.max(0, Number(exp.amount) || 0),
    cat: String(exp.category || 'Misc'),
    date: String(exp.date || getLocalDateParts().isoDate).slice(0, 10),
  }
  if (includeId) {
    payload.id = ensureUuid(exp.id)
  }
  return payload
}

function parseSettingsValue(rawVal) {
  if (rawVal === null || rawVal === undefined) return null
  if (typeof rawVal === 'string') {
    try {
      return JSON.parse(rawVal)
    } catch {
      return rawVal
    }
  }
  return rawVal
}

export function normalizeShopSettings(raw) {
  const parsed = parseSettingsValue(raw)
  if (!parsed || typeof parsed !== 'object') {
    return {
      defaultBilledBy: DEFAULT_SETTINGS.defaultBilledBy,
      logo: DEFAULT_LOGO,
    }
  }
  const hasValidLogo =
    typeof parsed.logo === 'string' &&
    parsed.logo.length > 0 &&
    !parsed.logo.startsWith(OLD_SVG_LOGO_PREFIX)

  return {
    defaultBilledBy: String(parsed.defaultBilledBy || DEFAULT_SETTINGS.defaultBilledBy),
    logo: hasValidLogo ? parsed.logo : DEFAULT_LOGO,
  }
}

export function normalizeCredentials(raw) {
  const parsed = parseSettingsValue(raw)
  if (!parsed || typeof parsed !== 'object' || !parsed.username || !parsed.password) {
    return { ...DEFAULT_CREDENTIALS }
  }
  return {
    username: String(parsed.username),
    password: String(parsed.password),
  }
}

export function normalizeInvoiceSequences(raw) {
  const parsed = parseSettingsValue(raw)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
  const clean = {}
  for (const [k, v] of Object.entries(parsed)) {
    const num = Math.max(0, parseInt(String(v), 10) || 0)
    if (num > 0) clean[String(k)] = num
  }
  return clean
}

// Fetch initial public settings (shop logo, default staff, login credentials, invoice sequences)
export async function fetchSettingsBundle() {
  const { data, error } = await supabase.from('settings').select('key, value')
  if (error) throw error

  const map = new Map()
  for (const row of data || []) {
    map.set(row.key, row.value)
  }

  return {
    settings: normalizeShopSettings(map.get(SETTINGS_KEYS.SHOP)),
    credentials: normalizeCredentials(map.get(SETTINGS_KEYS.AUTH)),
    invoiceSequences: normalizeInvoiceSequences(map.get(SETTINGS_KEYS.INVOICE_SEQ)),
  }
}

// Fetch all POS business data
export async function fetchAllPosData() {
  const [productsRes, salesRes, expensesRes, settingsBundle] = await Promise.all([
    supabase.from('products').select('*').order('name', { ascending: true }),
    supabase.from('sales').select('*').order('time', { ascending: false }),
    supabase.from('expenses').select('*').order('date', { ascending: false }),
    fetchSettingsBundle(),
  ])

  if (productsRes.error) throw productsRes.error
  if (salesRes.error) throw salesRes.error
  if (expensesRes.error) throw expensesRes.error

  return {
    products: (productsRes.data || []).map(fromDbProduct),
    sales: (salesRes.data || []).map(fromDbSale),
    expenses: (expensesRes.data || []).map(fromDbExpense),
    settings: settingsBundle.settings,
    credentials: settingsBundle.credentials,
    invoiceSequences: settingsBundle.invoiceSequences,
  }
}

// Products CRUD
export async function insertProduct(product) {
  const { data, error } = await supabase
    .from('products')
    .insert(toDbProduct(product, true))
    .select()
    .single()
  if (error) throw error
  return fromDbProduct(data)
}

export async function updateProductById(productId, fields) {
  const { data, error } = await supabase
    .from('products')
    .update(toDbProduct(fields, false))
    .eq('id', productId)
    .select()
    .single()
  if (error) throw error
  return fromDbProduct(data)
}

export async function deleteProductById(productId) {
  const { error } = await supabase.from('products').delete().eq('id', productId)
  if (error) throw error
}

// Sales & Stock Deduction
export async function createSaleAndDeductStock(bill, currentProducts, currentSequences) {
  const dbSale = toDbSale(bill, true)
  const { data: insertedSale, error: saleErr } = await supabase
    .from('sales')
    .insert(dbSale)
    .select()
    .single()

  if (saleErr) throw saleErr

  // Deduct stock per sold product using latest DB quantities to prevent multi-device overwrites
  const qtyByProductId = new Map()
  for (const line of bill.items || []) {
    if (!line?.productId) continue
    qtyByProductId.set(
      line.productId,
      (qtyByProductId.get(line.productId) || 0) + (Number(line.qty) || 0)
    )
  }

  const soldProductIds = Array.from(qtyByProductId.keys())
  const latestQtyMap = new Map()
  if (soldProductIds.length > 0) {
    const { data: freshRows, error: freshErr } = await supabase
      .from('products')
      .select('id, qty')
      .in('id', soldProductIds)
    if (!freshErr && Array.isArray(freshRows)) {
      for (const row of freshRows) {
        latestQtyMap.set(String(row.id), Math.max(0, Math.floor(Number(row.qty) || 0)))
      }
    }
  }

  const stockUpdates = []
  for (const [productId, soldQty] of qtyByProductId.entries()) {
    const fallbackProduct = currentProducts.find((p) => p.id === productId)
    const baseQty = latestQtyMap.has(productId)
      ? latestQtyMap.get(productId)
      : fallbackProduct?.qty
    if (baseQty === undefined) continue
    const nextQty = Math.max(0, baseQty - soldQty)
    stockUpdates.push(
      supabase
        .from('products')
        .update({ qty: nextQty })
        .eq('id', productId)
        .select()
        .single()
    )
  }

  const stockResults = await Promise.all(stockUpdates)
  const updatedProducts = []
  for (const res of stockResults) {
    if (res.error) throw res.error
    if (res.data) updatedProducts.push(fromDbProduct(res.data))
  }

  // Merge & persist daily invoice sequence counter in settings safely across devices
  let nextSequences = { ...currentSequences }
  const { data: seqRow } = await supabase
    .from('settings')
    .select('value')
    .eq('key', SETTINGS_KEYS.INVOICE_SEQ)
    .maybeSingle()

  if (seqRow?.value) {
    const dbSeq = normalizeInvoiceSequences(seqRow.value)
    for (const [k, v] of Object.entries(dbSeq)) {
      nextSequences[k] = Math.max(nextSequences[k] || 0, v)
    }
  }

  const match = String(bill.invoiceNo || '').match(/^INV-(\d{8})-(\d+)$/)
  if (match) {
    const [, compactDate, seqStr] = match
    const seqNum = parseInt(seqStr, 10) || 0
    if (seqNum > (nextSequences[compactDate] || 0)) {
      nextSequences[compactDate] = seqNum
      await upsertSettingKey(SETTINGS_KEYS.INVOICE_SEQ, nextSequences)
    }
  }

  return {
    sale: fromDbSale(insertedSale),
    updatedProducts,
    invoiceSequences: nextSequences,
  }
}

// Expenses CRUD
export async function insertExpense(expense) {
  const { data, error } = await supabase
    .from('expenses')
    .insert(toDbExpense(expense, true))
    .select()
    .single()
  if (error) throw error
  return fromDbExpense(data)
}

export async function deleteExpenseById(expenseId) {
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId)
  if (error) throw error
}

// Settings / Credentials CRUD
export async function upsertSettingKey(key, value) {
  const { error } = await supabase
    .from('settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
  if (error) throw error
}

export async function saveShopSettingsToDb(settings) {
  await upsertSettingKey(SETTINGS_KEYS.SHOP, settings)
}

export async function saveCredentialsToDb(credentials) {
  await upsertSettingKey(SETTINGS_KEYS.AUTH, credentials)
}

// Delete all business data (products, sales, expenses, invoice sequences) while keeping credentials & shop settings
export async function clearAllBusinessDataInDb() {
  const [prodRes, salesRes, expRes] = await Promise.all([
    supabase.from('products').delete().neq('id', NIL_UUID),
    supabase.from('sales').delete().neq('id', NIL_UUID),
    supabase.from('expenses').delete().neq('id', NIL_UUID),
  ])

  if (prodRes.error) throw prodRes.error
  if (salesRes.error) throw salesRes.error
  if (expRes.error) throw expRes.error

  await upsertSettingKey(SETTINGS_KEYS.INVOICE_SEQ, {})

  return {
    products: [],
    sales: [],
    expenses: [],
    invoiceSequences: {},
  }
}

// Restore JSON backup into Supabase tables
export async function restoreBackupToDb(jsonText, fallbackSettings, fallbackCredentials) {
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

  // Wipe existing rows before restoring snapshot
  await clearAllBusinessDataInDb()

  // Map old product IDs to restored UUIDs so sales line items stay consistent
  const idMap = new Map()
  const dbProducts = hasProducts
    ? source.products
        .filter((item) => item && typeof item === 'object')
        .map((item) => {
          const newId = ensureUuid(item.id)
          if (item.id) idMap.set(String(item.id), newId)
          return toDbProduct({ ...item, id: newId }, true)
        })
    : []

  const dbSales = hasSales
    ? source.sales
        .filter((item) => item && typeof item === 'object')
        .map((sale) => {
          const remappedItems = Array.isArray(sale.items)
            ? sale.items.map((line) => ({
                ...line,
                productId: idMap.get(String(line.productId)) || line.productId,
              }))
            : []
          return toDbSale(
            {
              ...sale,
              id: ensureUuid(sale.id),
              items: remappedItems,
            },
            true
          )
        })
    : []

  const dbExpenses = hasExpenses
    ? source.expenses
        .filter((item) => item && typeof item === 'object')
        .map((exp) => toDbExpense({ ...exp, id: ensureUuid(exp.id) }, true))
    : []

  let restoredProducts = []
  if (dbProducts.length > 0) {
    const { data, error } = await supabase.from('products').insert(dbProducts).select()
    if (error) throw error
    restoredProducts = (data || []).map(fromDbProduct)
  }

  let restoredSales = []
  if (dbSales.length > 0) {
    const { data, error } = await supabase.from('sales').insert(dbSales).select()
    if (error) throw error
    restoredSales = (data || []).map(fromDbSale)
  }

  let restoredExpenses = []
  if (dbExpenses.length > 0) {
    const { data, error } = await supabase.from('expenses').insert(dbExpenses).select()
    if (error) throw error
    restoredExpenses = (data || []).map(fromDbExpense)
  }

  const restoredSettings = source.settings
    ? normalizeShopSettings(source.settings)
    : fallbackSettings
  const restoredCredentials =
    source.credentials && source.credentials.username && source.credentials.password
      ? normalizeCredentials(source.credentials)
      : fallbackCredentials

  const restoredSequences = {}
  if (source.invoiceSequences && typeof source.invoiceSequences === 'object') {
    for (const [k, v] of Object.entries(source.invoiceSequences)) {
      const dateMatch = String(k).match(/(\d{8})$/)
      const num = Math.max(0, parseInt(String(v), 10) || 0)
      if (dateMatch && num > 0) {
        restoredSequences[dateMatch[1]] = Math.max(restoredSequences[dateMatch[1]] || 0, num)
      }
    }
  }

  await Promise.all([
    saveShopSettingsToDb(restoredSettings),
    saveCredentialsToDb(restoredCredentials),
    upsertSettingKey(SETTINGS_KEYS.INVOICE_SEQ, restoredSequences),
  ])

  return {
    products: restoredProducts,
    sales: restoredSales,
    expenses: restoredExpenses,
    settings: restoredSettings,
    credentials: restoredCredentials,
    invoiceSequences: restoredSequences,
  }
}
