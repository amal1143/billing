import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ChevronDown,
  ChevronUp,
  FileImage,
  Loader2,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  User,
  X,
} from 'lucide-react'
import { PAYMENT_MODES, PAYMENT_STATUS_OPTIONS } from '../data/defaultData'
import {
  buildWhatsAppUrl,
  copyInvoiceImageToClipboard,
  downloadInvoicePng,
  formatWhatsAppMessage,
  generateInvoiceImage,
} from '../utils/invoiceCanvas'
import {
  formatDisplayDateTime,
  formatMoney,
  getLocalDateParts,
  getNextInvoiceNumber,
} from '../utils/storage'
import ConfirmModal from './ConfirmModal'

export default function Billing({
  products,
  sales,
  invoiceSequences,
  settings,
  isSaving,
  onFinalizeSale,
  onOpenInvoiceModal,
  onNotify,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [productsCollapsed, setProductsCollapsed] = useState(false)
  const [cart, setCart] = useState([])
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [paymentMode, setPaymentMode] = useState('UPI')
  const [billedByOverride, setBilledByOverride] = useState(null)
  const [paymentStatus, setPaymentStatus] = useState('Cleared / Settled')
  const [discountType, setDiscountType] = useState('amount')
  const [discountInput, setDiscountInput] = useState('')
  const [liveTime, setLiveTime] = useState(() => new Date())
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false)
  const [processingAction, setProcessingAction] = useState(false)
  const [isCartInView, setIsCartInView] = useState(false)

  const cartSectionRef = useRef(null)
  const billedBy = billedByOverride ?? (settings.defaultBilledBy || 'sanu')

  useEffect(() => {
    const timer = setInterval(() => setLiveTime(new Date()), 15000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const el = cartSectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsCartInView(entry.isIntersecting)
      },
      { threshold: 0.15 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const nextInvoiceNo = useMemo(
    () => getNextInvoiceNumber(sales, invoiceSequences),
    [sales, invoiceSequences]
  )

  const cartQtyById = useMemo(() => {
    const map = new Map()
    for (const entry of cart) {
      map.set(entry.productId, entry.qty)
    }
    return map
  }, [cart])

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.sku && item.sku.toLowerCase().includes(q))
    )
  }, [products, searchQuery])

  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0)
    const hasInput = discountInput !== ''
    const rawVal = hasInput ? Number(discountInput) : 0

    let discountError = ''
    if (hasInput && (!Number.isFinite(rawVal) || rawVal < 0)) {
      discountError = 'Discount cannot be negative.'
    } else if (discountType === 'percent' && rawVal > 100) {
      discountError = 'Percentage discount cannot exceed 100%.'
    } else if (discountType === 'amount' && rawVal > subtotal) {
      discountError = 'Discount cannot exceed the subtotal.'
    }

    const safeVal = Number.isFinite(rawVal) && rawVal > 0 ? rawVal : 0
    let discountAmount = 0
    let clampedValue = 0
    if (discountType === 'percent') {
      clampedValue = Math.min(100, safeVal)
      discountAmount = (subtotal * clampedValue) / 100
    } else {
      clampedValue = Math.min(subtotal, safeVal)
      discountAmount = clampedValue
    }

    discountAmount = Math.round(discountAmount * 100) / 100
    const grandTotal = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100)

    return {
      subtotal,
      discountValue: clampedValue,
      discountAmount,
      discountError,
      grandTotal,
      totalItems: cart.reduce((sum, item) => sum + item.qty, 0),
    }
  }, [cart, discountType, discountInput])

  const addToCart = (product) => {
    const inCartQty = cartQtyById.get(product.id) || 0
    if (product.qty <= 0) {
      onNotify('error', `"${product.name}" is out of stock.`)
      return
    }
    if (inCartQty >= product.qty) {
      onNotify('warning', `Maximum available stock (${product.qty}) reached for "${product.name}".`)
      return
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id)
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id ? { ...item, qty: item.qty + 1 } : item
        )
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku || '',
          price: product.price,
          qty: 1,
        },
      ]
    })
  }

  const updateCartQty = (productId, delta) => {
    const product = products.find((p) => p.id === productId)
    const maxStock = product ? product.qty : 0

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item
          const nextQty = item.qty + delta
          if (nextQty <= 0) return null
          if (nextQty > maxStock) {
            onNotify('warning', `Only ${maxStock} units available in stock.`)
            return item
          }
          return { ...item, qty: nextQty }
        })
        .filter(Boolean)
    )
  }

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId))
  }

  const resetBillForm = () => {
    setCart([])
    setCustomerName('')
    setCustomerPhone('')
    setPaymentMode('UPI')
    setBilledByOverride(null)
    setPaymentStatus('Cleared / Settled')
    setDiscountType('amount')
    setDiscountInput('')
    setLiveTime(new Date())
  }

  const handleClearBillClick = () => {
    if (cart.length > 0 || customerName.trim() || customerPhone.trim() || discountInput) {
      setClearConfirmOpen(true)
    } else {
      resetBillForm()
    }
  }

  const scrollToCart = () => {
    cartSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const validateAndBuildBill = () => {
    if (cart.length === 0) {
      onNotify('warning', 'Please add at least one item to the bill.')
      return null
    }

    if (totals.discountError) {
      onNotify('error', totals.discountError)
      return null
    }

    for (const cartItem of cart) {
      if (!Number.isFinite(cartItem.price) || cartItem.price < 0) {
        onNotify('error', `Invalid price for "${cartItem.name}".`)
        return null
      }
      if (!Number.isInteger(cartItem.qty) || cartItem.qty <= 0) {
        onNotify('error', `Quantity for "${cartItem.name}" must be at least 1.`)
        return null
      }
      const liveProduct = products.find((p) => p.id === cartItem.productId)
      if (!liveProduct || liveProduct.qty < cartItem.qty) {
        onNotify(
          'error',
          `Insufficient stock for "${cartItem.name}". Available: ${liveProduct?.qty ?? 0}.`
        )
        return null
      }
    }

    const now = new Date()
    const { monthKey, isoDate } = getLocalDateParts(now)
    const paidAmount = paymentStatus === 'Cleared / Settled' ? totals.grandTotal : 0
    const balanceDue = Math.max(0, totals.grandTotal - paidAmount)

    return {
      id: `sale-${now.getTime()}`,
      invoiceNo: nextInvoiceNo,
      createdAt: now.toISOString(),
      dateKey: isoDate,
      monthKey,
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: customerPhone.trim(),
      paymentMode,
      billedBy: billedBy.trim() || settings.defaultBilledBy || 'sanu',
      paymentStatus,
      items: cart.map((item) => ({ ...item })),
      subtotal: totals.subtotal,
      discountType,
      discountValue: totals.discountValue,
      discountAmount: totals.discountAmount,
      grandTotal: totals.grandTotal,
      paidAmount,
      balanceDue,
    }
  }

  const handleGenerateBillImage = async () => {
    if (processingAction || isSaving) return
    const draftBill = validateAndBuildBill()
    if (!draftBill) return

    setProcessingAction(true)
    try {
      const savedBill = await onFinalizeSale(draftBill)
      if (!savedBill) return
      resetBillForm()
      onNotify('success', `Bill #${savedBill.invoiceNo} saved & synced.`)
      onOpenInvoiceModal(savedBill)
    } finally {
      setProcessingAction(false)
    }
  }

  const handleSendWhatsApp = async () => {
    if (processingAction || isSaving) return
    const draftBill = validateAndBuildBill()
    if (!draftBill) return

    setProcessingAction(true)
    try {
      const savedBill = await onFinalizeSale(draftBill)
      if (!savedBill) return
      resetBillForm()

      const { dataUrl, blob } = await generateInvoiceImage(savedBill, settings.logo)
      const copyRes = await copyInvoiceImageToClipboard(blob)

      if (copyRes.copied) {
        onNotify(
          'success',
          `Bill #${savedBill.invoiceNo} saved! Invoice image copied to clipboard — paste it in WhatsApp.`
        )
      } else {
        downloadInvoicePng(dataUrl, savedBill.invoiceNo)
        onNotify(
          'info',
          `Bill #${savedBill.invoiceNo} saved! PNG downloaded (clipboard image copy unsupported here).`
        )
      }

      const waMessage = formatWhatsAppMessage(savedBill)
      const waUrl = buildWhatsAppUrl(savedBill.customerPhone, waMessage)
      const openedWin = window.open(waUrl, '_blank', 'noopener,noreferrer')
      if (!openedWin) {
        onOpenInvoiceModal(savedBill)
        onNotify(
          'info',
          'Browser blocked opening WhatsApp automatically. Use "Copy Message" or "Share" in the preview.'
        )
      }
    } catch {
      onNotify('error', 'Failed to prepare WhatsApp bill. Check Reports to view the saved bill.')
    } finally {
      setProcessingAction(false)
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* Left Column: Search + Compact Scrollable Quick-Add Grid */}
        <div className="lg:col-span-7 space-y-2.5">
          {/* Search & Header Bar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-3 sm:p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                  Quick Add Items
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                  {filteredProducts.length} items
                </span>
              </div>

              <button
                type="button"
                onClick={() => setProductsCollapsed((prev) => !prev)}
                aria-expanded={!productsCollapsed}
                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-royal dark:text-blue-400 bg-royal-50/70 dark:bg-blue-950/50 hover:bg-royal-100/70 dark:hover:bg-blue-950 active:scale-95 transition-all shrink-0"
              >
                {productsCollapsed ? (
                  <>
                    <span>Show</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>Hide</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {!productsCollapsed && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name or SKU..."
                  className="w-full min-h-[44px] pl-10 pr-11 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal focus:ring-2 focus:ring-royal/15 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 active:scale-95 transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Compact Scrollable Product Container */}
          {!productsCollapsed && (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 shadow-sm p-2.5 max-h-[260px] sm:max-h-[320px] lg:max-h-[calc(100dvh-13.5rem)] overflow-y-auto overscroll-contain">
              {filteredProducts.length === 0 ? (
                <div className="py-8 px-4 text-center text-sm text-slate-500 dark:text-slate-400">
                  {products.length === 0
                    ? 'No products yet. Add items in the Inventory tab.'
                    : `No items match "${searchQuery}".`}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {filteredProducts.map((product) => {
                    const inCartQty = cartQtyById.get(product.id) || 0
                    const remainingStock = Math.max(0, product.qty - inCartQty)
                    const isOut = remainingStock <= 0
                    const isLow = !isOut && remainingStock <= product.lowStockLimit
                    const hasSku = Boolean(product.sku && product.sku.trim())

                    return (
                      <button
                        key={product.id}
                        type="button"
                        disabled={product.qty <= 0}
                        onClick={() => addToCart(product)}
                        className={`text-left rounded-xl border p-2.5 transition-all flex flex-col justify-between gap-1.5 relative ${
                          product.qty <= 0
                            ? 'bg-slate-50 dark:bg-slate-900/50 border-rose-200/80 dark:border-rose-900/60 opacity-60 cursor-not-allowed'
                            : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-royal dark:hover:border-blue-500 hover:shadow-sm active:scale-95'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-1.5">
                            <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 flex-1">
                              {product.name}
                            </h3>
                            <div className="flex items-center gap-1 shrink-0 pt-0.5">
                              {inCartQty > 0 && (
                                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-royal text-white tabular-nums">
                                  {inCartQty}
                                </span>
                              )}
                              {isOut ? (
                                <span
                                  title="Out of Stock"
                                  className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                                />
                              ) : isLow ? (
                                <span
                                  title="Low Stock"
                                  className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                                />
                              ) : null}
                            </div>
                          </div>
                          {hasSku && (
                            <p className="mt-0.5 text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate">
                              {product.sku}
                            </p>
                          )}
                        </div>

                        <div className="pt-1 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1">
                          <span className="text-sm font-bold text-royal dark:text-blue-400 tabular-nums">
                            ₹{Number(product.price).toFixed(0)}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
                              isOut
                                ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400'
                                : isLow
                                  ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-400'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {isOut ? 'Out' : `Qty: ${remainingStock}`}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Current Bill Cart & Checkout */}
        <div
          ref={cartSectionRef}
          className="lg:col-span-5 lg:sticky lg:top-20 scroll-mt-20 space-y-4"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            {/* Bill Header */}
            <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-navy to-royal text-white flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-200">
                  Invoice #{nextInvoiceNo}
                </p>
                <p className="text-xs font-medium text-white/90 mt-0.5">
                  {formatDisplayDateTime(liveTime)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearBillClick}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear / New Bill
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Cart Items List */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <ShoppingCart className="w-3.5 h-3.5" />
                    Current Bill ({totals.totalItems} {totals.totalItems === 1 ? 'item' : 'items'})
                  </span>
                </div>

                {cart.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 py-7 px-4 text-center">
                    <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                      Cart is empty
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                      Tap any product card above to add it to this bill.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200/80 dark:border-slate-800 rounded-xl">
                    {cart.map((item) => {
                      const stockObj = products.find((p) => p.id === item.productId)
                      const maxAvailable = stockObj ? stockObj.qty : item.qty
                      return (
                        <div
                          key={item.productId}
                          className="p-2.5 sm:p-3 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 hover:bg-slate-50/70 dark:hover:bg-slate-800/50"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatMoney(item.price)} × {item.qty} ={' '}
                              <span className="font-bold text-slate-800 dark:text-slate-200">
                                {formatMoney(item.price * item.qty)}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.productId, -1)}
                              aria-label={`Decrease quantity for ${item.name}`}
                              className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-7 text-center text-sm font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              disabled={item.qty >= maxAvailable}
                              onClick={() => updateCartQty(item.productId, 1)}
                              aria-label={`Increase quantity for ${item.name}`}
                              className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 active:scale-95 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-all"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.productId)}
                              aria-label={`Remove ${item.name}`}
                              className="w-11 h-11 rounded-xl text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 active:scale-95 flex items-center justify-center transition-all"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Customer Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer Name (optional)"
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone (10-digit)"
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                  />
                </div>
              </div>

              {/* Settlement Mode */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  Settlement Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_MODES.map((mode) => {
                    const active = paymentMode === mode
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setPaymentMode(mode)}
                        className={`min-h-[44px] py-2 px-3 rounded-xl text-sm font-bold border active:scale-95 transition-all ${
                          active
                            ? 'bg-navy dark:bg-royal text-white border-navy dark:border-royal shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {mode}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Billed By & Payment Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Billed By
                  </label>
                  <input
                    type="text"
                    value={billedBy}
                    onChange={(e) => setBilledByOverride(e.target.value)}
                    placeholder="Staff name"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Payment Status
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                  >
                    {PAYMENT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Discount Control */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Discount
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => setDiscountType('amount')}
                      className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-bold active:scale-95 transition-all ${
                        discountType === 'amount'
                          ? 'bg-navy dark:bg-royal text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Amount ₹
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('percent')}
                      className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-bold active:scale-95 transition-all ${
                        discountType === 'percent'
                          ? 'bg-navy dark:bg-royal text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Percent %
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder={discountType === 'percent' ? 'Enter % (0 - 100)' : 'Enter discount in ₹'}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-royal"
                />
                {totals.discountError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400" role="alert">
                    {totals.discountError}
                  </p>
                )}
              </div>

              {/* Totals Breakdown */}
              <div className="pt-1 space-y-1.5 text-sm">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Subtotal</span>
                  <span className="font-semibold tabular-nums">{formatMoney(totals.subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
                  <span>
                    Discount
                    {discountType === 'percent' && totals.discountValue > 0
                      ? ` (${Math.min(100, totals.discountValue)}%)`
                      : ''}
                  </span>
                  <span className="font-semibold tabular-nums">
                    - {formatMoney(totals.discountAmount)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-base font-extrabold text-navy dark:text-white">
                    Grand Total
                  </span>
                  <span className="text-xl font-extrabold text-navy dark:text-blue-400 tabular-nums">
                    {formatMoney(totals.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Finalize Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={cart.length === 0 || processingAction || isSaving}
                  onClick={handleGenerateBillImage}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-bold shadow-sm active:scale-95 transition-all"
                >
                  {processingAction ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileImage className="w-4 h-4" />
                  )}
                  {processingAction ? 'Saving Bill...' : 'Generate Bill Image'}
                </button>

                <button
                  type="button"
                  disabled={cart.length === 0 || processingAction || isSaving}
                  onClick={handleSendWhatsApp}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold shadow-sm active:scale-95 transition-all"
                >
                  {processingAction ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageCircle className="w-4 h-4" />
                  )}
                  {processingAction ? 'Saving Bill...' : 'Send Bill on WhatsApp'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sleek Sticky Mobile Bottom Summary Bar (above bottom nav when cart has items & cart is scrolled out of view) */}
      {cart.length > 0 && !isCartInView && (
        <div className="lg:hidden fixed bottom-[calc(4.65rem+env(safe-area-inset-bottom))] inset-x-3 z-20 animate-toast-in">
          <div className="bg-navy dark:bg-slate-800 text-white rounded-2xl shadow-lg border border-white/10 dark:border-slate-700 px-3.5 py-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-blue-200 truncate">
                {totals.totalItems} {totals.totalItems === 1 ? 'item' : 'items'} in bill
              </p>
              <p className="text-base font-extrabold tabular-nums">
                {formatMoney(totals.grandTotal)}
              </p>
            </div>
            <button
              type="button"
              onClick={scrollToCart}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-royal hover:bg-blue-600 active:scale-95 text-white text-xs sm:text-sm font-bold shadow-sm transition-all shrink-0"
            >
              <span>View Bill</span>
              <ArrowDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Clear Bill Confirmation Modal */}
      <ConfirmModal
        isOpen={clearConfirmOpen}
        title="Clear Current Bill?"
        message="This will remove all items and reset customer details on the current draft bill."
        confirmLabel="Clear Bill"
        variant="danger"
        onConfirm={() => {
          resetBillForm()
          setClearConfirmOpen(false)
          onNotify('info', 'Bill draft cleared.')
        }}
        onCancel={() => setClearConfirmOpen(false)}
      />
    </>
  )
}
