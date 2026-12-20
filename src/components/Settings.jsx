import { useRef, useState } from 'react'
import {
  AlertOctagon,
  Download,
  ImagePlus,
  KeyRound,
  Moon,
  RotateCcw,
  Save,
  ShieldAlert,
  Sun,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react'
import { DEFAULT_LOGO, SHOP_INFO } from '../data/defaultData'
import {
  clearAllBusinessData,
  exportBackupJson,
  parseAndRestoreBackup,
} from '../utils/storage'
import ConfirmModal from './ConfirmModal'

export default function Settings({
  settings,
  credentials,
  products,
  sales,
  expenses,
  theme,
  onToggleTheme,
  onUpdateSettings,
  onUpdateCredentials,
  onRestoreBackup,
  onDeleteAllData,
  onNotify,
}) {
  const [billedByInput, setBilledByInput] = useState(settings.defaultBilledBy || 'sanu')

  // Credential change form
  const [currentPassword, setCurrentPassword] = useState('')
  const [newUsername, setNewUsername] = useState(credentials.username || 'sanu')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  // File inputs & confirmation modals
  const logoInputRef = useRef(null)
  const backupInputRef = useRef(null)
  const [pendingBackupText, setPendingBackupText] = useState('')
  const [dangerModalOpen, setDangerModalOpen] = useState(false)

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Please select a valid image file (PNG, JPG, WebP, or SVG).')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify('warning', 'Logo file is larger than 2 MB. Please choose a smaller image.')
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (onUpdateSettings({ ...settings, logo: reader.result })) {
          onNotify('success', 'Shop logo updated successfully.')
        }
      }
    }
    reader.onerror = () => {
      onNotify('error', 'Failed to read the selected logo file.')
    }
    reader.readAsDataURL(file)
  }

  const handleResetLogo = () => {
    if (onUpdateSettings({ ...settings, logo: DEFAULT_LOGO })) {
      onNotify('info', 'Shop logo reset to default.')
    }
  }

  const handleSaveBilledBy = (e) => {
    e.preventDefault()
    const trimmed = billedByInput.trim()
    if (!trimmed) {
      onNotify('warning', 'Default "Billed by" staff name cannot be empty.')
      return
    }
    if (onUpdateSettings({ ...settings, defaultBilledBy: trimmed })) {
      onNotify('success', `Default staff name set to "${trimmed}".`)
    }
  }

  const handleUpdateCredentials = (e) => {
    e.preventDefault()
    if (currentPassword !== credentials.password) {
      onNotify('error', 'Current password is incorrect.')
      return
    }

    const trimmedUser = newUsername.trim()
    if (!trimmedUser) {
      onNotify('warning', 'New username cannot be empty.')
      return
    }

    if (newPassword && newPassword.length < 4) {
      onNotify('warning', 'New password must be at least 4 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      onNotify('error', 'New password and confirmation do not match.')
      return
    }

    const updated = {
      username: trimmedUser,
      password: newPassword || credentials.password,
    }
    if (onUpdateCredentials(updated)) {
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      onNotify('success', 'Admin login credentials updated.')
    }
  }

  const handleExportBackup = () => {
    exportBackupJson({
      products,
      sales,
      expenses,
      settings,
      credentials,
    })
    onNotify('success', 'JSON backup exported successfully.')
  }

  const handleBackupFileSelected = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingBackupText(reader.result)
      }
    }
    reader.onerror = () => {
      onNotify('error', 'Could not read the backup file.')
    }
    reader.readAsText(file)
  }

  const confirmRestoreBackup = () => {
    if (!pendingBackupText) return
    try {
      const restored = parseAndRestoreBackup(pendingBackupText)
      onRestoreBackup(restored)
      setBilledByInput(restored.settings.defaultBilledBy || 'sanu')
      setNewUsername(restored.credentials.username || 'sanu')
      setPendingBackupText('')
      onNotify('success', 'Backup restored successfully!')
    } catch (err) {
      setPendingBackupText('')
      onNotify('error', err?.message || 'Invalid backup JSON file.')
    }
  }

  const confirmDeleteAllData = () => {
    const cleared = clearAllBusinessData()
    onDeleteAllData(cleared)
    setDangerModalOpen(false)
    onNotify(
      'success',
      'All products, sales history, expenses, and invoice counters have been deleted.'
    )
  }

  const isDark = theme === 'dark'

  return (
    <div className="space-y-5">
      {/* Appearance (Light / Dark Mode) Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-amber-400 flex items-center justify-center shrink-0">
            {isDark ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
              Appearance Theme
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Currently using <span className="font-semibold">{isDark ? 'Dark Mode' : 'Light Mode'}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label="Toggle dark mode"
          onClick={onToggleTheme}
          className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out active:scale-95 ${
            isDark ? 'bg-royal' : 'bg-slate-300'
          }`}
        >
          <span
            className={`pointer-events-none inline-flex h-7 w-7 transform items-center justify-center rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
              isDark ? 'translate-x-6' : 'translate-x-0'
            }`}
          >
            {isDark ? (
              <Moon className="w-3.5 h-3.5 text-royal" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-500" />
            )}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Shop Logo & Branding */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Shop Logo &amp; Details
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Displayed on the Login screen, Header, and every generated Invoice PNG.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <div className="w-24 h-24 rounded-full p-1 bg-white border border-slate-200 dark:border-slate-700 shadow-soft shrink-0">
              <img
                src={settings.logo}
                alt={SHOP_INFO.name}
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <h3 className="text-sm font-extrabold text-navy dark:text-white">{SHOP_INFO.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{SHOP_INFO.address}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mob: {SHOP_INFO.mobile} • {SHOP_INFO.email}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700 active:scale-95 text-white text-xs sm:text-sm font-semibold transition-all"
                >
                  <ImagePlus className="w-4 h-4" />
                  Upload New Logo
                </button>
                <button
                  type="button"
                  onClick={handleResetLogo}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-all"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Default
                </button>
              </div>
            </div>
          </div>

          {/* Default Billed By Staff Name */}
          <form onSubmit={handleSaveBilledBy} className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Default "Billed By" Staff Name
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={billedByInput}
                  onChange={(e) => setBilledByInput(e.target.value)}
                  placeholder="e.g., sanu"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-royal hover:bg-royal-700 active:scale-95 text-white text-sm font-semibold transition-all shrink-0"
              >
                <Save className="w-4 h-4" />
                Save Name
              </button>
            </div>
          </form>
        </div>

        {/* Security & Backup Column */}
        <div className="space-y-5">
          {/* Change Username / Password */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-5 sm:p-6">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-xl bg-royal-50 dark:bg-blue-950/60 text-royal dark:text-blue-400 flex items-center justify-center">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Change Login Credentials
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Requires current password for verification
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateCredentials} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Current Password *
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Admin username"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Leave blank to keep same"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-royal"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-navy hover:bg-royal dark:bg-royal dark:hover:bg-blue-700 active:scale-95 text-white text-sm font-semibold transition-all"
              >
                <Save className="w-4 h-4" />
                Update Credentials
              </button>
            </form>
          </div>

          {/* Data Backup & Restore */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-soft p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Data Backup &amp; Restore
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Save or restore all inventory ({products.length} items), sales ({sales.length} bills),
                expenses ({expenses.length}), invoice sequences, staff name, and shop logo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-sm font-semibold shadow-xs transition-all"
              >
                <Download className="w-4 h-4" />
                Export Backup (JSON)
              </button>

              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleBackupFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-95 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-all"
              >
                <Upload className="w-4 h-4" />
                Restore / Import Backup
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Clearly Separated Danger Zone Card */}
      <div className="bg-rose-50/70 dark:bg-rose-950/30 rounded-2xl border-2 border-rose-200 dark:border-rose-900 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-rose-900 dark:text-rose-200">Danger Zone</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-rose-100 dark:bg-rose-900/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                <AlertOctagon className="w-3 h-3" />
                Factory Reset
              </span>
            </div>
            <p className="text-xs sm:text-sm text-rose-800/90 dark:text-rose-300/90 mt-1 max-w-2xl leading-relaxed">
              Permanently deletes all saved products, sales history, expenses, and invoice counters
              from this browser. Your admin login credentials remain intact. Export a JSON backup
              first if you want to keep a copy.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDangerModalOpen(true)}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-sm font-bold shadow-sm transition-all shrink-0"
        >
          <Trash2 className="w-4 h-4" />
          Delete All Data
        </button>
      </div>

      {/* Restore Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(pendingBackupText)}
        title="Restore Backup Data?"
        message="Restoring this backup will replace current data. Continue?"
        confirmLabel="Restore Backup"
        variant="primary"
        onConfirm={confirmRestoreBackup}
        onCancel={() => setPendingBackupText('')}
      />

      {/* Password-Protected Delete All Data Modal */}
      <ConfirmModal
        isOpen={dangerModalOpen}
        title="Delete All Business Data?"
        message="This will permanently wipe all products, sales bills, expenses, and daily invoice counters. Type your current admin password to confirm."
        confirmLabel="Delete All Data"
        variant="danger"
        passwordPrompt={{
          label: 'Current Admin Password Required',
          placeholder: 'Type current password to confirm reset',
          expectedPassword: credentials.password,
        }}
        onConfirm={confirmDeleteAllData}
        onCancel={() => setDangerModalOpen(false)}
      />
    </div>
  )
}
