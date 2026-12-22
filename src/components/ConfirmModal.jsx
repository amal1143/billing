import { useEffect, useState } from 'react'
import { AlertTriangle, Eye, EyeOff, HelpCircle, Loader2, Lock, X } from 'lucide-react'

function ConfirmModalContent({
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant,
  isBusy,
  passwordPrompt,
  onConfirm,
  onCancel,
}) {
  const [typedPassword, setTypedPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [verifying, setVerifying] = useState(false)

  const busy = isBusy || verifying

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [busy, onCancel])

  const isDanger = variant === 'danger'

  const handleConfirmClick = async () => {
    if (busy) return
    if (passwordPrompt) {
      if (!typedPassword) {
        setPasswordError('Please enter your current password.')
        return
      }
      if (typeof passwordPrompt.verifyPassword === 'function') {
        setVerifying(true)
        try {
          const res = await passwordPrompt.verifyPassword(typedPassword)
          if (!res?.ok) {
            setPasswordError(res?.error || 'Incorrect password. Data was not deleted.')
            return
          }
        } finally {
          setVerifying(false)
        }
      }
    }
    onConfirm()
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => {
        if (!busy) onCancel()
      }}
    >
      <div
        className="animate-modal-in w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                  : 'bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-blue-400'
              }`}
            >
              {isDanger ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <HelpCircle className="w-5 h-5" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h3
                  id="confirm-modal-title"
                  className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug"
                >
                  {title}
                </h3>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onCancel}
                  aria-label="Close modal"
                  className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 active:scale-95 transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {message}
              </p>
            </div>
          </div>

          {passwordPrompt && (
            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <label
                htmlFor="confirm-password-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                {passwordPrompt.label || 'Enter Admin Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="confirm-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={typedPassword}
                  onChange={(e) => {
                    setTypedPassword(e.target.value)
                    if (passwordError) setPasswordError('')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleConfirmClick()
                    }
                  }}
                  placeholder={passwordPrompt.placeholder || 'Current admin password'}
                  className="w-full min-h-[44px] pl-10 pr-12 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 active:scale-95"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {passwordError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400" role="alert">
                  {passwordError}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-3.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="flex-1 sm:flex-none min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 active:scale-95 transition-all"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirmClick}
            className={`flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white shadow-xs disabled:opacity-50 active:scale-95 transition-all ${
              isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700'
            }`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {verifying ? 'Verifying...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isBusy = false,
  passwordPrompt = null,
  onConfirm,
  onCancel,
}) {
  if (!isOpen) return null

  return (
    <ConfirmModalContent
      title={title}
      message={message}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      variant={variant}
      isBusy={isBusy}
      passwordPrompt={passwordPrompt}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  )
}
