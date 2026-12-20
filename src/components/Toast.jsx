import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'

const TOAST_STYLES = {
  success: {
    container: 'bg-emerald-950 text-emerald-50 border-emerald-800',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
  },
  error: {
    container: 'bg-red-950 text-red-50 border-red-800',
    icon: AlertCircle,
    iconColor: 'text-red-400',
  },
  warning: {
    container: 'bg-amber-950 text-amber-50 border-amber-800',
    icon: AlertTriangle,
    iconColor: 'text-amber-400',
  },
  info: {
    container: 'bg-navy text-white border-navy-700',
    icon: Info,
    iconColor: 'text-blue-300',
  },
}

export default function Toast({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-[70] flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => {
        const theme = TOAST_STYLES[toast.type] || TOAST_STYLES.info
        const Icon = theme.icon
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-toast-in flex items-start gap-3 px-4 py-3 rounded-xl border shadow-lg ${theme.container}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${theme.iconColor}`} />
            <p className="text-sm font-medium leading-snug flex-1">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md opacity-70 hover:opacity-100 active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
