import { useState } from 'react'
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react'
import { SHOP_INFO } from '../data/defaultData'

export default function Login({ logo, theme, onToggleTheme, onSignIn }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setErrorMsg('Please enter both email and password.')
      return
    }

    setSubmitting(true)
    setErrorMsg('')
    try {
      const result = await onSignIn(trimmedEmail, password)
      if (!result?.ok) {
        setErrorMsg(result?.error || 'Invalid email or password. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-[100dvh] overflow-x-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50/60 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 flex flex-col items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] relative">
      {onToggleTheme && (
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="fixed top-4 right-4 min-w-[44px] min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-soft flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-navy dark:hover:text-white active:scale-95 transition-all"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
        </button>
      )}

      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-card border border-slate-200/90 dark:border-slate-800 overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-navy via-royal to-navy" />

        <div className="p-6 sm:p-8">
          {/* Shop Logo & Identity */}
          <div className="flex flex-col items-center text-center mb-7">
            <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-br from-navy/15 to-royal/20 dark:from-blue-500/20 dark:to-slate-700 border border-slate-200 dark:border-slate-700 shadow-soft mb-4">
              <img
                src={logo}
                alt={SHOP_INFO.name}
                className="w-full h-full rounded-full object-cover bg-white"
              />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-navy dark:text-white">
              {SHOP_INFO.name}
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {SHOP_INFO.address}
            </p>
            <span className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-blue-300 border border-royal-100 dark:border-blue-900">
              <ShieldCheck className="w-3.5 h-3.5" />
              Secured Supabase POS Login
            </span>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium leading-snug">{errorMsg}</span>
            </div>
          )}

          {/* Login Form (Sign-In Only) */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (errorMsg) setErrorMsg('')
                  }}
                  placeholder="Enter admin email"
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal focus:ring-2 focus:ring-royal/15 transition-all"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (errorMsg) setErrorMsg('')
                  }}
                  placeholder="Enter password"
                  className="w-full min-h-[44px] pl-10 pr-12 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal focus:ring-2 focus:ring-royal/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 active:scale-95 transition-all"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] mt-2 py-3 px-4 rounded-xl bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700 disabled:opacity-60 active:scale-95 text-white font-semibold text-base shadow-soft inline-flex items-center justify-center gap-2 transition-all"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Signing In...' : 'Sign In to POS'}
            </button>
          </form>
        </div>
      </div>

      <p className="mt-5 text-xs text-slate-400 dark:text-slate-500 font-medium text-center">
        {SHOP_INFO.name} • Mob: {SHOP_INFO.mobile}
      </p>
    </div>
  )
}
