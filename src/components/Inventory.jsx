import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Boxes,
  Edit3,
  Loader2,
  PackageX,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { DEFAULT_LOW_STOCK_LIMIT } from '../data/defaultData'
import { formatMoney } from '../utils/storage'
import ConfirmModal from './ConfirmModal'

const EMPTY_FORM = {
  name: '',
  sku: '',
  price: '',
  qty: '',
  lowStockLimit: String(DEFAULT_LOW_STOCK_LIMIT),
}

export default function Inventory({
  products,
  isSaving,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onNotify,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [formValues, setFormValues] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const stockSummary = useMemo(() => {
    let outOfStockCount = 0
    let lowStockCount = 0
    for (const item of products) {
      if (item.qty <= 0) {
        outOfStockCount += 1
      } else if (item.qty <= item.lowStockLimit) {
        lowStockCount += 1
      }
    }
    return {
      totalCount: products.length,
      outOfStockCount,
      lowStockCount,
    }
  }, [products])

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const filtered = query
      ? products.filter(
          (item) =>
            item.name.toLowerCase().includes(query) ||
            (item.sku && item.sku.toLowerCase().includes(query))
        )
      : [...products]

    const getPriority = (item) => {
      if (item.qty <= 0) return 0
      if (item.qty <= item.lowStockLimit) return 1
      return 2
    }

    return filtered.sort((a, b) => {
      const pDiff = getPriority(a) - getPriority(b)
      if (pDiff !== 0) return pDiff
      return a.name.localeCompare(b.name)
    })
  }, [products, searchQuery])

  const openAddModal = () => {
    setEditingProduct(null)
    setFormValues(EMPTY_FORM)
    setFormError('')
    setModalOpen(true)
  }

  const openEditModal = (product) => {
    setEditingProduct(product)
    setFormValues({
      name: product.name,
      sku: product.sku || '',
      price: String(product.price),
      qty: String(product.qty),
      lowStockLimit: String(product.lowStockLimit ?? DEFAULT_LOW_STOCK_LIMIT),
    })
    setFormError('')
    setModalOpen(true)
  }

  const closeFormModal = () => {
    setModalOpen(false)
    setEditingProduct(null)
    setFormError('')
  }

  const handleSaveProduct = async (e) => {
    e.preventDefault()
    if (submitting || isSaving) return
    const productName = formValues.name.trim()
    const sku = formValues.sku.trim().toUpperCase()
    const price = Number(formValues.price)
    const qty = Number(formValues.qty)
    const lowStockLimit = Number(formValues.lowStockLimit)

    if (!productName) {
      setFormError('Product name is required.')
      return
    }
    if (formValues.price === '' || !Number.isFinite(price) || price < 0) {
      setFormError('Selling price must be a valid non-negative number.')
      return
    }
    if (formValues.qty === '' || !Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
      setFormError('Stock quantity must be a whole number greater than 0.')
      return
    }
    if (!Number.isFinite(lowStockLimit) || lowStockLimit < 0 || !Number.isInteger(lowStockLimit)) {
      setFormError('Low stock alert limit must be a whole number (0 or more).')
      return
    }

    const payload = {
      name: productName,
      sku,
      price: Math.round(price * 100) / 100,
      qty,
      lowStockLimit,
    }

    setSubmitting(true)
    try {
      const ok = editingProduct
        ? await onUpdateProduct(editingProduct.id, payload)
        : await onAddProduct(payload)

      if (ok) {
        onNotify(
          'success',
          editingProduct
            ? `Updated "${productName}" in inventory.`
            : `Added "${productName}" to inventory.`
        )
        closeFormModal()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || submitting) return
    const target = deleteTarget
    setSubmitting(true)
    try {
      const ok = await onDeleteProduct(target.id)
      if (ok) {
        onNotify('success', `Deleted "${target.name}" from inventory.`)
        setDeleteTarget(null)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Alert Banner */}
      {(stockSummary.outOfStockCount > 0 || stockSummary.lowStockCount > 0) && (
        <div
          role="alert"
          className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${
            stockSummary.outOfStockCount > 0
              ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200/80 dark:border-rose-900 text-rose-900 dark:text-rose-200'
              : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-900 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start sm:items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                stockSummary.outOfStockCount > 0
                  ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300'
                  : 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300'
              }`}
            >
              {stockSummary.outOfStockCount > 0 ? (
                <PackageX className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold">Stock Attention Needed</h3>
              <p className="text-xs opacity-90 mt-0.5">
                {stockSummary.outOfStockCount > 0 && (
                  <span className="font-semibold text-rose-700 dark:text-rose-300">
                    {stockSummary.outOfStockCount} out of stock
                  </span>
                )}
                {stockSummary.outOfStockCount > 0 && stockSummary.lowStockCount > 0 && ' • '}
                {stockSummary.lowStockCount > 0 && (
                  <span className="font-semibold text-amber-800 dark:text-amber-300">
                    {stockSummary.lowStockCount} low stock
                  </span>
                )}{' '}
                — sorted to top.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-black/10 dark:border-white/10 self-start sm:self-center shrink-0 tabular-nums">
            Total Items: {stockSummary.totalCount}
          </span>
        </div>
      )}

      {/* Search & Add Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search inventory by name or SKU..."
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

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700 active:scale-95 text-white font-semibold text-sm shadow-sm transition-all shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Slim Single-Block Horizontal Product Rows */}
      {filteredAndSorted.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm p-10 sm:p-12 text-center">
          <Boxes className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            {products.length === 0 ? 'Inventory is empty' : 'No matching products'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {products.length === 0
              ? 'Inventory is empty. Tap + Add Product to begin.'
              : 'Try another product name or SKU.'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {filteredAndSorted.map((item) => {
            const isOut = item.qty <= 0
            const isLow = !isOut && item.qty <= item.lowStockLimit
            const hasSku = Boolean(item.sku && item.sku.trim())

            return (
              <div
                key={item.id}
                className={`p-3 sm:px-4 flex items-center justify-between gap-3 transition-colors ${
                  isOut
                    ? 'bg-rose-50/40 dark:bg-rose-950/20'
                    : isLow
                      ? 'bg-amber-50/40 dark:bg-amber-950/20'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                }`}
              >
                {/* Left Side: Name + inline SKU (if present) / Qty + tiny alert badge only when Low/Out */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </h3>
                    {isOut && (
                      <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        Out
                      </span>
                    )}
                    {isLow && (
                      <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        Low
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {hasSku ? `${item.sku} • ` : ''}
                    <span
                      className={
                        isOut
                          ? 'font-semibold text-rose-600 dark:text-rose-400'
                          : isLow
                            ? 'font-semibold text-amber-600 dark:text-amber-400'
                            : ''
                      }
                    >
                      Qty: {item.qty}
                    </span>
                  </p>
                </div>

                {/* Right Side: Price + Compact Edit/Delete Icon Buttons */}
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <span className="text-sm font-bold text-navy dark:text-blue-400 tabular-nums mr-1">
                    {formatMoney(item.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    aria-label={`Edit ${item.name}`}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.name}`}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-600 dark:hover:bg-rose-600 active:scale-95 text-rose-600 dark:text-rose-400 hover:text-white flex items-center justify-center transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Product Bottom Sheet Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/55 dark:bg-black/75 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={closeFormModal}
        >
          <div
            className="animate-modal-in w-full sm:max-w-md max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={closeFormModal}
                aria-label="Close product modal"
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    value={formValues.name}
                    onChange={(e) => setFormValues({ ...formValues, name: e.target.value })}
                    placeholder="e.g., 20W Type-C Charger"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:border-royal focus:ring-2 focus:ring-royal/15"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    SKU / Model (optional)
                  </label>
                  <input
                    type="text"
                    value={formValues.sku}
                    onChange={(e) => setFormValues({ ...formValues, sku: e.target.value })}
                    placeholder="e.g., CHG-20W (optional)"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 uppercase focus:outline-none focus:border-royal focus:ring-2 focus:ring-royal/15"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Price (₹) *
                    </label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={formValues.price}
                      onChange={(e) => setFormValues({ ...formValues, price: e.target.value })}
                      placeholder="650"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-royal focus:ring-2 focus:ring-royal/15"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Stock Qty *
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={formValues.qty}
                      onChange={(e) => setFormValues({ ...formValues, qty: e.target.value })}
                      placeholder="15"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-royal focus:ring-2 focus:ring-royal/15"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Alert Limit
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={formValues.lowStockLimit}
                      onChange={(e) =>
                        setFormValues({ ...formValues, lowStockLimit: e.target.value })
                      }
                      placeholder="5"
                      className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:border-royal focus:ring-2 focus:ring-royal/15"
                    />
                  </div>
                </div>
              </div>

              <div className="shrink-0 px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-4 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || isSaving}
                  className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700 disabled:opacity-50 active:scale-95 shadow-sm transition-all"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Saving...' : editingProduct ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Product"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"${
                deleteTarget.sku ? ` (${deleteTarget.sku})` : ''
              }? This action cannot be undone.`
            : ''
        }
        confirmLabel={submitting ? 'Deleting...' : 'Delete Product'}
        variant="danger"
        isBusy={submitting}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!submitting) setDeleteTarget(null)
        }}
      />
    </div>
  )
}
