import { useState, useEffect } from 'react'
import {
  ChevronDown,
  Menu,
  X,
  Folder,
  File,
  Upload,
  FolderPlus,
  LogOut,
  Settings,
  LayoutTemplate,
  MessageSquare,
  HardDrive,
  Github,
  Plus,
  Trash2,
  Check,
} from 'lucide-react'

const BG_VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260511_230229_7c9bc431-46cf-489a-948d-e8144d8eb5d4.mp4'

const OWNER_EMAIL = 'bvshyam7777@gmail.com'
const DEFAULT_PASS = 'codevault'
const ACCOUNTS_KEY = 'cv_accounts'

type View = 'files' | 'templates' | 'prompts' | 'accounts' | 'settings'
type StorageTarget = 'local' | 'github' | 'drive'

interface VaultItem {
  id: string
  name: string
  path: string
  isFolder: boolean
  storage: StorageTarget
  data?: string
  size?: number
  type: 'file' | 'folder' | 'template' | 'prompt'
  created: number
  content?: string
  accountId?: string
}

interface GitHubAccount {
  id: string
  label: string
  token: string
  owner: string
  repo: string
}

interface DriveAccount {
  id: string
  label: string
  token: string
}

interface AccountsData {
  github: GitHubAccount[]
  drive: DriveAccount[]
  activeGithubId?: string
  activeDriveId?: string
}

interface NavLink {
  label: string
  active?: boolean
  dropdown?: boolean
}

const navLinks: NavLink[] = [
  { label: 'Home', active: true },
  { label: 'Wellness', dropdown: true },
  { label: 'Routine' },
  { label: 'Our Team' },
]

function getPass() {
  return localStorage.getItem('cv_pass') || DEFAULT_PASS
}
function setPass(p: string) {
  localStorage.setItem('cv_pass', p)
}
function isLoggedIn() {
  return sessionStorage.getItem('cv_auth') === '1'
}
function setLoggedIn(v: boolean) {
  if (v) sessionStorage.setItem('cv_auth', '1')
  else sessionStorage.removeItem('cv_auth')
}

function getAccounts(): AccountsData {
  const raw = localStorage.getItem(ACCOUNTS_KEY)
  if (!raw) return { github: [], drive: [] }
  try {
    const parsed = JSON.parse(raw)
    // migrate old single-account shape once and persist
    if (parsed.github && !Array.isArray(parsed.github)) {
      const g = parsed.github
      const migrated: AccountsData = {
        github: g.token
          ? [
              {
                id: crypto.randomUUID(),
                label: g.owner || 'GitHub',
                token: g.token,
                owner: g.owner || '',
                repo: g.repo || '',
              },
            ]
          : [],
        drive: parsed.drive?.token
          ? [{ id: crypto.randomUUID(), label: 'Drive', token: parsed.drive.token }]
          : [],
      }
      if (migrated.github[0]) migrated.activeGithubId = migrated.github[0].id
      if (migrated.drive[0]) migrated.activeDriveId = migrated.drive[0].id
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(migrated))
      return migrated
    }
    return {
      github: Array.isArray(parsed.github) ? parsed.github : [],
      drive: Array.isArray(parsed.drive) ? parsed.drive : [],
      activeGithubId: parsed.activeGithubId,
      activeDriveId: parsed.activeDriveId,
    }
  } catch {
    return { github: [], drive: [] }
  }
}

function saveAccounts(a: AccountsData) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(a))
}

function getItems(): VaultItem[] {
  return JSON.parse(localStorage.getItem('cv_items') || '[]')
}
function saveItems(items: VaultItem[]) {
  localStorage.setItem('cv_items', JSON.stringify(items))
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.readAsDataURL(file)
  })
}

function Logo({ className = 'w-8 h-8' }: { className?: string }) {
  return <img src="/logo.svg" alt="CODEVAULT" className={className} />
}

export default function App() {
  const [loggedIn, setLoggedInState] = useState(isLoggedIn())
  const [menuOpen, setMenuOpen] = useState(false)
  const [loginPass, setLoginPass] = useState('')
  const [loginError, setLoginError] = useState('')
  const [view, setView] = useState<View>('files')
  const [currentPath, setCurrentPath] = useState('/')
  const [items, setItems] = useState<VaultItem[]>([])
  const [storageTarget, setStorageTarget] = useState<StorageTarget>('local')
  const [accounts, setAccounts] = useState<AccountsData>({ github: [], drive: [] })
  const [newPass, setNewPass] = useState('')
  const [verifyEmail, setVerifyEmail] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  const [ghLabel, setGhLabel] = useState('')
  const [ghToken, setGhToken] = useState('')
  const [ghOwner, setGhOwner] = useState('')
  const [ghRepo, setGhRepo] = useState('')
  const [gdLabel, setGdLabel] = useState('')
  const [gdToken, setGdToken] = useState('')

  useEffect(() => {
    if (loggedIn) {
      setItems(getItems())
      setAccounts(getAccounts())
    }
  }, [loggedIn])

  useEffect(() => {
    if (!statusMsg) return
    const t = setTimeout(() => setStatusMsg(''), 2500)
    return () => clearTimeout(t)
  }, [statusMsg])

  const handleLogin = () => {
    if (loginPass === getPass()) {
      setLoggedIn(true)
      setLoggedInState(true)
      setLoginError('')
    } else {
      setLoginError('Wrong password')
    }
  }

  const handleLogout = () => {
    setLoggedIn(false)
    setLoggedInState(false)
  }

  const persistAccounts = (next: AccountsData) => {
    setAccounts(next)
    saveAccounts(next)
  }

  const addItem = (item: VaultItem) => {
    const next = [...items, item]
    setItems(next)
    saveItems(next)
  }

  const deleteItem = (id: string) => {
    const next = items.filter((i) => i.id !== id)
    setItems(next)
    saveItems(next)
  }

  const activeGithub =
    accounts.github.find((g) => g.id === accounts.activeGithubId) || accounts.github[0]

  const uploadToGitHub = async (file: File, path: string) => {
    if (!activeGithub?.token || !activeGithub.owner || !activeGithub.repo) return false
    const content = await fileToBase64(file)
    const apiPath = (path === '/' ? '' : path.slice(1) + '/') + file.name
    const res = await fetch(
      `https://api.github.com/repos/${activeGithub.owner}/${activeGithub.repo}/contents/${apiPath}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `token ${activeGithub.token}`,
          'Content-Type': 'application/json',
          Accept: 'application/vnd.github.v3+json',
        },
        body: JSON.stringify({
          message: `Upload ${file.name} via CODEVAULT`,
          content: content.split(',')[1],
        }),
      }
    )
    return res.ok
  }

  const handleUpload = async (
    files: FileList | null,
    type: 'file' | 'template' | 'prompt' = 'file'
  ) => {
    if (!files) return
    for (const file of Array.from(files)) {
      const data = await fileToBase64(file)
      const item: VaultItem = {
        id: crypto.randomUUID(),
        name: file.name,
        path: currentPath,
        isFolder: false,
        storage: storageTarget,
        data,
        size: file.size,
        type,
        created: Date.now(),
        accountId: storageTarget === 'github' ? activeGithub?.id : undefined,
      }
      addItem(item)
      if (storageTarget === 'github') {
        const ok = await uploadToGitHub(file, currentPath)
        if (!ok) alert('GitHub upload failed for ' + file.name)
      }
    }
  }

  const addPrompt = () => {
    const name = window.prompt('Prompt name')
    const content = window.prompt('Prompt content')
    if (!name || !content) return
    addItem({
      id: crypto.randomUUID(),
      name,
      path: '/',
      isFolder: false,
      storage: 'local',
      type: 'prompt',
      content,
      created: Date.now(),
    })
  }

  const addFolder = () => {
    const name = window.prompt('Folder name')
    if (!name) return
    addItem({
      id: crypto.randomUUID(),
      name,
      path: currentPath,
      isFolder: true,
      storage: 'local',
      type: 'folder',
      created: Date.now(),
    })
  }

  const addGithubAccount = () => {
    const token = ghToken.trim()
    const owner = ghOwner.trim()
    const repo = ghRepo.trim()
    if (!token || !owner || !repo) {
      alert('Token, owner, and repo are required')
      return
    }
    const acc: GitHubAccount = {
      id: crypto.randomUUID(),
      label: ghLabel.trim() || owner,
      token,
      owner,
      repo,
    }
    setAccounts((prev) => {
      const next: AccountsData = {
        ...prev,
        github: [...prev.github, acc],
        activeGithubId: prev.activeGithubId || acc.id,
      }
      saveAccounts(next)
      return next
    })
    setGhLabel('')
    setGhToken('')
    setGhOwner('')
    setGhRepo('')
    setStatusMsg('GitHub account added')
  }

  const addDriveAccount = () => {
    const token = gdToken.trim()
    if (!token) {
      alert('Token is required')
      return
    }
    const acc: DriveAccount = {
      id: crypto.randomUUID(),
      label: gdLabel.trim() || 'Drive',
      token,
    }
    setAccounts((prev) => {
      const next: AccountsData = {
        ...prev,
        drive: [...prev.drive, acc],
        activeDriveId: prev.activeDriveId || acc.id,
      }
      saveAccounts(next)
      return next
    })
    setGdLabel('')
    setGdToken('')
    setStatusMsg('Drive account added')
  }

  const removeGithub = (id: string) => {
    setAccounts((prev) => {
      const next: AccountsData = {
        ...prev,
        github: prev.github.filter((g) => g.id !== id),
        activeGithubId:
          prev.activeGithubId === id
            ? prev.github.find((g) => g.id !== id)?.id
            : prev.activeGithubId,
      }
      saveAccounts(next)
      return next
    })
  }

  const removeDrive = (id: string) => {
    setAccounts((prev) => {
      const next: AccountsData = {
        ...prev,
        drive: prev.drive.filter((d) => d.id !== id),
        activeDriveId:
          prev.activeDriveId === id
            ? prev.drive.find((d) => d.id !== id)?.id
            : prev.activeDriveId,
      }
      saveAccounts(next)
      return next
    })
  }

  const setActiveGithub = (id: string) => {
    setAccounts((prev) => {
      const next = { ...prev, activeGithubId: id }
      saveAccounts(next)
      return next
    })
  }

  const setActiveDrive = (id: string) => {
    setAccounts((prev) => {
      const next = { ...prev, activeDriveId: id }
      saveAccounts(next)
      return next
    })
  }

  const changePassword = () => {
    if (verifyEmail.trim().toLowerCase() !== OWNER_EMAIL) {
      alert('Email verification failed. Only ' + OWNER_EMAIL + ' can change password.')
      return
    }
    if (!newPass || newPass.length < 4) {
      alert('Password too short')
      return
    }
    setPass(newPass)
    setNewPass('')
    setVerifyEmail('')
    alert('Password changed')
  }

  const filtered = items.filter((i) => {
    if (view === 'files') return i.path === currentPath && (i.type === 'file' || i.type === 'folder')
    if (view === 'templates') return i.type === 'template'
    if (view === 'prompts') return i.type === 'prompt'
    return false
  })

  if (!loggedIn) {
    return (
      <div className="relative w-full h-screen overflow-hidden">
        <video
          className="absolute inset-0 w-full h-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          src={BG_VIDEO}
        />

        <nav className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 sm:px-8 py-5">
          <div className="flex items-center gap-2 text-white font-medium text-base">
            <Logo className="w-9 h-9" />
            <span>CODEVAULT</span>
          </div>

          <div className="hidden md:flex liquid-glass items-center gap-1 rounded-xl px-2 py-2">
            {navLinks.map((link) => (
              <button
                key={link.label}
                className={`flex items-center gap-0.5 px-3 py-1.5 rounded-md text-sm transition-colors ${
                  link.active ? 'bg-white/15 text-white' : 'text-white/70 hover:text-white'
                }`}
              >
                {link.label}
                {link.dropdown && <ChevronDown size={13} className="mt-px" />}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => document.getElementById('login-input')?.focus()}
              className="liquid-glass text-white text-sm font-medium px-4 py-2.5 rounded-full hover:bg-white/5 transition-colors"
            >
              Log in
            </button>
            <button
              onClick={handleLogin}
              className="bg-white text-black text-sm font-medium px-4 py-2.5 rounded-full hover:bg-white/90 transition-colors"
            >
              Begin Now
            </button>
          </div>

          <button
            className="md:hidden liquid-glass text-white p-2 rounded-lg"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </nav>

        {menuOpen && (
          <div className="absolute top-[72px] left-4 right-4 z-30 md:hidden liquid-glass rounded-2xl p-4 flex flex-col gap-1">
            {navLinks.map((link) => (
              <button
                key={link.label}
                className="flex items-center justify-between w-full px-4 py-3 rounded-lg text-sm text-white/80"
              >
                {link.label}
                {link.dropdown && <ChevronDown size={13} />}
              </button>
            ))}
            <div className="flex gap-2 mt-2 pt-3 border-t border-white/10">
              <button className="flex-1 liquid-glass text-white text-sm font-medium px-4 py-2.5 rounded-full">
                Log in
              </button>
              <button
                onClick={handleLogin}
                className="flex-1 bg-white text-black text-sm font-medium px-4 py-2.5 rounded-full"
              >
                Begin Now
              </button>
            </div>
          </div>
        )}

        <div className="absolute bottom-0 left-0 z-20 px-6 sm:px-12 pb-10 sm:pb-16 max-w-2xl">
          <h1 className="text-white text-4xl sm:text-5xl lg:text-6xl font-medium leading-tight tracking-tight mb-4">
            Your files. Your templates. Your prompts.
          </h1>
          <p className="text-white/60 text-sm leading-relaxed mb-7 max-w-md">
            CODEVAULT is your private drive for files, website templates, and AI prompts — stored on
            GitHub or Google Drive, controlled only by you.
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center gap-3 mb-4">
            <input
              id="login-input"
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              placeholder="Password"
              className="liquid-glass text-white text-sm px-5 py-3 rounded-full w-full sm:w-56 outline-none placeholder:text-white/40"
            />
            <button
              onClick={handleLogin}
              className="bg-white text-black text-sm sm:text-base font-medium px-6 sm:px-7 py-3 rounded-full hover:bg-white/90 transition-colors"
            >
              Start Today
            </button>
            <button className="liquid-glass text-white text-sm sm:text-base font-medium px-6 sm:px-7 py-3 rounded-full hover:bg-white/5 transition-colors">
              Discover How
            </button>
          </div>
          {loginError && <p className="text-red-400 text-sm">{loginError}</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-50 text-slate-800 flex">
      <aside className="w-60 border-r border-slate-200 flex flex-col p-4 bg-white">
        <div className="flex items-center gap-2 text-slate-900 font-medium text-lg mb-8 px-2">
          <Logo className="w-9 h-9" />
          <span>CODEVAULT</span>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {(
            [
              { id: 'files' as View, label: 'My Files', icon: HardDrive },
              { id: 'templates' as View, label: 'Website Templates', icon: LayoutTemplate },
              { id: 'prompts' as View, label: 'Prompts', icon: MessageSquare },
              { id: 'accounts' as View, label: 'Accounts', icon: Github },
              { id: 'settings' as View, label: 'Settings', icon: Settings },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => {
                setView(id)
                setCurrentPath('/')
              }}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                view === id
                  ? 'bg-indigo-50 text-indigo-700 font-medium'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors mt-auto"
        >
          <LogOut size={18} />
          Logout
        </button>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white/80 backdrop-blur">
          <div className="text-sm text-slate-500">
            {view === 'files' && currentPath}
            {view === 'templates' && 'Website Templates'}
            {view === 'prompts' && 'Prompts Library'}
            {view === 'accounts' && 'Connected Accounts'}
            {view === 'settings' && 'Settings'}
          </div>

          {(view === 'files' || view === 'templates') && (
            <div className="flex items-center gap-3">
              <select
                value={storageTarget}
                onChange={(e) => setStorageTarget(e.target.value as StorageTarget)}
                className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
              >
                <option value="local">Local</option>
                <option value="github">
                  GitHub{activeGithub ? ` (${activeGithub.label})` : ''}
                </option>
                <option value="drive">Google Drive</option>
              </select>
              <label className="flex items-center gap-2 bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-full cursor-pointer hover:bg-indigo-700 transition-colors">
                <Upload size={16} />
                Upload
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) =>
                    handleUpload(e.target.files, view === 'templates' ? 'template' : 'file')
                  }
                />
              </label>
              {view === 'files' && (
                <button
                  onClick={addFolder}
                  className="border border-slate-200 bg-white text-slate-700 text-sm font-medium px-4 py-2 rounded-full flex items-center gap-2 hover:bg-slate-50 transition-colors"
                >
                  <FolderPlus size={16} />
                  New Folder
                </button>
              )}
            </div>
          )}

          {view === 'prompts' && (
            <button
              onClick={addPrompt}
              className="bg-indigo-600 text-white text-sm font-medium px-4 py-2 rounded-full hover:bg-indigo-700 transition-colors"
            >
              + New Prompt
            </button>
          )}
        </header>

        <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
          {(view === 'files' || view === 'templates') && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {view === 'files' && currentPath !== '/' && (
                <button
                  onClick={() => setCurrentPath(currentPath.replace(/\/?[^/]+\/?$/, '') || '/')}
                  className="liquid-glass-light rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-white transition-colors"
                >
                  <Folder size={32} className="text-slate-400" />
                  <span className="text-sm">..</span>
                </button>
              )}
              {filtered.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.isFolder) {
                      setCurrentPath((currentPath === '/' ? '' : currentPath) + '/' + item.name)
                    } else if (item.data) {
                      const a = document.createElement('a')
                      a.href = item.data
                      a.download = item.name
                      a.click()
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    if (confirm('Delete ' + item.name + '?')) deleteItem(item.id)
                  }}
                  className="liquid-glass-light rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-white transition-colors text-left"
                >
                  {item.isFolder ? (
                    <Folder size={32} className="text-indigo-500" />
                  ) : (
                    <File size={32} className="text-slate-400" />
                  )}
                  <span className="text-sm truncate w-full text-center text-slate-700">{item.name}</span>
                  <span className="text-xs text-slate-400">{item.storage}</span>
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="col-span-full text-slate-400 text-sm">
                  {view === 'templates'
                    ? 'No website templates yet. Upload HTML/CSS/JS templates here.'
                    : 'No files yet. Upload something.'}
                </p>
              )}
            </div>
          )}

          {view === 'prompts' && (
            <div className="grid gap-4 max-w-3xl">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="liquid-glass-light rounded-xl p-5"
                  onContextMenu={(e) => {
                    e.preventDefault()
                    if (confirm('Delete ' + item.name + '?')) deleteItem(item.id)
                  }}
                >
                  <h3 className="font-medium text-slate-800 mb-2">{item.name}</h3>
                  <pre className="text-sm text-slate-500 whitespace-pre-wrap font-sans">{item.content}</pre>
                </div>
              ))}
              {filtered.length === 0 && (
                <p className="text-slate-400 text-sm">No prompts yet. Click “+ New Prompt” to add one.</p>
              )}
            </div>
          )}

          {view === 'accounts' && (
            <div className="max-w-2xl space-y-8">
              <section>
                <h3 className="font-medium mb-3 flex items-center gap-2 text-slate-800">
                  <Github size={18} /> GitHub accounts ({accounts.github.length})
                </h3>
                <div className="space-y-2 mb-4">
                  {accounts.github.map((g) => (
                    <div
                      key={g.id}
                      className="liquid-glass-light rounded-xl px-4 py-3 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setActiveGithub(g.id)}
                          className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                            (accounts.activeGithubId || accounts.github[0]?.id) === g.id
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'border-slate-300'
                          }`}
                        >
                          {(accounts.activeGithubId || accounts.github[0]?.id) === g.id && (
                            <Check size={14} />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="font-medium text-sm text-slate-800 truncate">{g.label}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {g.owner}/{g.repo}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeGithub(g.id)}
                        className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {accounts.github.length === 0 && (
                    <p className="text-sm text-slate-400">No GitHub accounts yet.</p>
                  )}
                </div>

                <div className="liquid-glass-light rounded-xl p-5 space-y-3">
                  <div className="text-sm font-medium text-slate-700 flex items-center gap-2">
                    <Plus size={16} /> Add GitHub account
                  </div>
                  <input
                    value={ghLabel}
                    onChange={(e) => setGhLabel(e.target.value)}
                    placeholder="Label (optional)"
                    className="w-full bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                  <input
                    value={ghToken}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="Personal Access Token"
                    className="w-full bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                  <div className="flex gap-3">
                    <input
                      value={ghOwner}
                      onChange={(e) => setGhOwner(e.target.value)}
                      placeholder="Owner"
                      className="flex-1 bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                    <input
                      value={ghRepo}
                      onChange={(e) => setGhRepo(e.target.value)}
                      placeholder="Repo"
                      className="flex-1 bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addGithubAccount}
                    className="bg-indigo-600 text-white text-sm font-medium px-5 py-2 rounded-full hover:bg-indigo-700 transition-colors"
                  >
                    Add GitHub
                  </button>
                </div>
              </section>

              <section>
                <h3 className="font-medium mb-3 text-slate-800">
                  Google Drive accounts ({accounts.drive.length})
                </h3>
                <div className="space-y-2 mb-4">
                  {accounts.drive.map((d) => (
                    <div
                      key={d.id}
                      className="liquid-glass-light rounded-xl px-4 py-3 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setActiveDrive(d.id)}
                          className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                            (accounts.activeDriveId || accounts.drive[0]?.id) === d.id
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'border-slate-300'
                          }`}
                        >
                          {(accounts.activeDriveId || accounts.drive[0]?.id) === d.id && (
                            <Check size={14} />
                          )}
                        </button>
                        <div className="font-medium text-sm text-slate-800 truncate">{d.label}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeDrive(d.id)}
                        className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {accounts.drive.length === 0 && (
                    <p className="text-sm text-slate-400">No Drive accounts yet.</p>
                  )}
                </div>

                <div className="liquid-glass-light rounded-xl p-5 space-y-3">
                  <div className="text-sm font-medium text-slate-700 flex items-center gap-2">
                    <Plus size={16} /> Add Drive account
                  </div>
                  <input
                    value={gdLabel}
                    onChange={(e) => setGdLabel(e.target.value)}
                    placeholder="Label (optional)"
                    className="w-full bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                  <input
                    value={gdToken}
                    onChange={(e) => setGdToken(e.target.value)}
                    placeholder="OAuth Access Token"
                    className="w-full bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                  <button
                    type="button"
                    onClick={addDriveAccount}
                    className="bg-indigo-600 text-white text-sm font-medium px-5 py-2 rounded-full hover:bg-indigo-700 transition-colors"
                  >
                    Add Drive
                  </button>
                  <p className="text-xs text-slate-400">
                    Get token from Google OAuth Playground or your own OAuth client.
                  </p>
                </div>
              </section>

              {statusMsg && <p className="text-green-600 text-sm font-medium">{statusMsg}</p>}
            </div>
          )}

          {view === 'settings' && (
            <div className="max-w-lg">
              <section className="liquid-glass-light rounded-xl p-6">
                <h3 className="font-medium mb-4 text-slate-800">Change Password</h3>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="New password"
                  className="w-full bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm mb-3 outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <input
                  type="email"
                  value={verifyEmail}
                  onChange={(e) => setVerifyEmail(e.target.value)}
                  placeholder="Confirm with email"
                  className="w-full bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm mb-4 outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <button
                  type="button"
                  onClick={changePassword}
                  className="bg-indigo-600 text-white text-sm font-medium px-5 py-2 rounded-full hover:bg-indigo-700 transition-colors"
                >
                  Change Password
                </button>
                <p className="text-xs text-slate-400 mt-3">Only {OWNER_EMAIL} can change the password.</p>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
