import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Download, FileText, MessageSquareText, Share2, X } from 'lucide-react'
import {
  copyInvoiceImageToClipboard,
  downloadInvoicePng,
  formatWhatsAppMessage,
  generateInvoiceImage,
} from '../utils/invoiceCanvas'

export default function InvoiceModal({ isOpen, bill, logo, onClose, onNotify }) {
  const renderKey = isOpen && bill ? `${bill.invoiceNo}-${bill.createdAt}-${logo?.length || 0}` : ''
  const [imageState, setImageState] = useState({
    key: '',
    dataUrl: '',
    blob: null,
    error: '',
  })
  const [copiedJustNow, setCopiedJustNow] = useState(false)
  const [copiedMsgJustNow, setCopiedMsgJustNow] = useState(false)
  const imageTimerRef = useRef(null)
  const msgTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (imageTimerRef.current) clearTimeout(imageTimerRef.current)
      if (msgTimerRef.current) clearTimeout(msgTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isOpen || !bill || !renderKey) return undefined
    let cancelled = false

    generateInvoiceImage(bill, logo)
      .then(({ dataUrl, blob }) => {
        if (!cancelled) {
          setImageState({ key: renderKey, dataUrl, blob, error: '' })
        }
      })
      .catch(() => {
        if (!cancelled) {
          setImageState({
            key: renderKey,
            dataUrl: '',
            blob: null,
            error: 'Could not generate invoice image. Please try again.',
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [isOpen, bill, logo, renderKey])

  const isLoading = Boolean(renderKey) && imageState.key !== renderKey
  const activeDataUrl = imageState.key === renderKey ? imageState.dataUrl : ''
  const activeBlob = imageState.key === renderKey ? imageState.blob : null
  const activeError = imageState.key === renderKey ? imageState.error : ''

  useEffect(() => {
    if (!isOpen) return undefined
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onClose])

  if (!isOpen || !bill) return null

  const handleCopy = async () => {
    if (!activeBlob) return
    const result = await copyInvoiceImageToClipboard(activeBlob)
    if (result.copied) {
      setCopiedJustNow(true)
      onNotify?.('success', 'Invoice image copied to clipboard!')
      if (imageTimerRef.current) clearTimeout(imageTimerRef.current)
      imageTimerRef.current = setTimeout(() => setCopiedJustNow(false), 2000)
    } else {
      onNotify?.(
        'warning',
        `${result.reason || 'Clipboard copy unavailable.'} Use Download PNG instead.`
      )
    }
  }

  const handleCopyMessage = async () => {
    const msg = formatWhatsAppMessage(bill)
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(msg)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = msg
        textarea.setAttribute('readonly', '')
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopiedMsgJustNow(true)
      onNotify?.('success', 'WhatsApp message copied with emojis!')
      if (msgTimerRef.current) clearTimeout(msgTimerRef.current)
      msgTimerRef.current = setTimeout(() => setCopiedMsgJustNow(false), 2000)
    } catch {
      onNotify?.('error', 'Could not copy message text. Check clipboard permissions.')
    }
  }

  const handleDownload = () => {
    if (!activeDataUrl) return
    downloadInvoicePng(activeDataUrl, bill.invoiceNo)
    onNotify?.('success', `Downloaded ${bill.invoiceNo}.png`)
  }

  const handleShare = async () => {
    if (!activeBlob) return
    const fileName = `${bill.invoiceNo || 'invoice'}.png`
    try {
      const file = new File([activeBlob], fileName, { type: 'image/png' })
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: `Invoice #${bill.invoiceNo}`,
          text: `Retail Invoice #${bill.invoiceNo} from K.M MOBILE TECH`,
          files: [file],
        })
        onNotify?.('success', 'Invoice shared successfully.')
        return
      }
      onNotify?.(
        'info',
        'Direct file sharing is not supported in this browser. Use Copy Bill Image or Download PNG.'
      )
    } catch (err) {
      if (err?.name !== 'AbortError') {
        onNotify?.(
          'info',
          'Could not open system share sheet. Use Copy Bill Image or Download PNG instead.'
        )
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5 bg-slate-900/65 dark:bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in flex flex-col w-full sm:max-w-2xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0 bg-white dark:bg-slate-900">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="shrink-0 px-4 sm:px-6 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-blue-400 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="invoice-modal-title"
                className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                Invoice Preview — #{bill.invoiceNo}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                High-resolution offline PNG invoice (1080px)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto bg-slate-100 dark:bg-slate-950 p-3 sm:p-6">
          {isLoading && (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
              <div className="w-8 h-8 border-3 border-royal/30 border-t-royal dark:border-t-blue-400 rounded-full animate-spin" />
              <p className="text-sm font-medium">Rendering invoice PNG...</p>
            </div>
          )}

          {activeError && (
            <div className="p-6 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm text-center">
              {activeError}
            </div>
          )}

          {!isLoading && activeDataUrl && (
            <div className="mx-auto max-w-xl pb-2">
              <img
                src={activeDataUrl}
                alt={`Invoice ${bill.invoiceNo}`}
                className="w-full h-auto rounded-xl shadow-card border border-slate-200 dark:border-slate-800 bg-white block"
              />
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 sm:px-6 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={!activeBlob}
            onClick={handleCopy}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 active:scale-95 transition-all"
          >
            {copiedJustNow ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Image Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Bill Image
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleCopyMessage}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 active:scale-95 transition-all"
          >
            {copiedMsgJustNow ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Msg Copied
              </>
            ) : (
              <>
                <MessageSquareText className="w-4 h-4" />
                Copy Message
              </>
            )}
          </button>

          <button
            type="button"
            disabled={!activeDataUrl}
            onClick={handleDownload}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-royal hover:bg-royal-700 text-white disabled:opacity-50 shadow-xs active:scale-95 transition-all"
          >
            <Download className="w-4 h-4" />
            Download PNG
          </button>

          <button
            type="button"
            disabled={!activeBlob}
            onClick={handleShare}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 shadow-xs active:scale-95 transition-all"
          >
            <Share2 className="w-4 h-4" />
            Share
          </button>

          <button
            type="button"
            onClick={onClose}
            className="col-span-2 sm:col-span-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
