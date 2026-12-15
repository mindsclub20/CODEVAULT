import { useState, useEffect } from 'react'
import {
  ChevronDown,
  Infinity,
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
} from 'lucide-react'

const BG_VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260511_230229_7c9bc431-46cf-489a-948d-e8144d8eb5d4.mp4'

const OWNER_EMAIL = 'bvshyam7777@gmail.com'
const DEFAULT_PASS = 'codevault'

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
}

interface Accounts {
  github?: { token: string; owner: string; repo: string }
  drive?: { token: string }
}

const navLinks = [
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
function getAccounts(): Accounts {
  return JSON.parse(localStorage.getItem('cv_accounts') || '{}')
}
function saveAccounts(a: Accounts) {
  localStorage.setItem('cv_accounts', JSON.stringify(a))
}
function getItems(): VaultItem[] {
  return JSON.parse(localStorage.getItem('cv_items') || '[]')
}
function saveItems(items: VaultItem[]) {
  localStorage.setItem('cv_items', JSON.stringify(items))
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
  const [ghToken, setGhToken] = useState('')
  const [ghOwner, setGhOwner] = useState('')
  const [ghRepo, setGhRepo] = useState('')
  const [gdToken, setGdToken] = useState('')
  const [newPass, setNewPass] = useState('')
  const [verifyEmail, setVerifyEmail] = useState('')
  const [statusMsg, setStatusMsg] = useState('')

  useEffect(() => {
    if (loggedIn) {
      setItems(getItems())
      const a = getAccounts()
      setGhToken(a.github?.token || '')
      setGhOwner(a.github?.owner || '')
      setGhRepo(a.github?.repo || '')
      setGdToken(a.drive?.token || '')
    }
  }, [loggedIn])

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

  const handleUpload = async (files: FileList | null, type: 'file' | 'template' | 'prompt' = 'file') => {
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
      }
      addItem(item)
      if (storageTarget === 'github') {
        const ok = await uploadToGitHub(file, currentPath)
        if (!ok) alert('GitHub upload failed for ' + file.name)
      }
    }
  }

  const addPrompt = () => {
    const name = prompt('Prompt name')
    const content = prompt('Prompt content')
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
    const name = prompt('Folder name')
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

  const fileToBase64 = (file: File) =>
    new Promise<string>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.readAsDataURL(file)
    })

  const uploadToGitHub = async (file: File, path: string) => {
    const a = getAccounts().github
    if (!a?.token || !a.owner || !a.repo) return false
    const content = await fileToBase64(file)
    const apiPath = (path === '/' ? '' : path.slice(1) + '/') + file.name
    const res = await fetch(
      `https://api.github.com/repos/${a.owner}/${a.repo}/contents/${apiPath}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `token ${a.token}`,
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

  const saveGh = () => {
    const a = getAccounts()
    a.github = { token: ghToken.trim(), owner: ghOwner.trim(), repo: ghRepo.trim() }
    saveAccounts(a)
    setStatusMsg('GitHub saved')
  }

  const saveGd = () => {
    const a = getAccounts()
    a.drive = { token: gdToken.trim() }
    saveAccounts(a)
    setStatusMsg('Drive token saved')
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

  const filtered = items.filter(
    (i) =>
      i.path === currentPath &&
      (view === 'files'
        ? i.type === 'file' || i.type === 'folder'
        : view === 'templates'
          ? i.type === 'template'
          : view === 'prompts'
            ? i.type === 'prompt'
            : false)
  )

  // ---------- LANDING / LOGIN (liquid-glass hero) ----------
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

        {/* Navbar */}
        <nav className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-5 sm:px-8 py-5">
          <div className="flex items-center gap-2 text-white font-medium text-base">
            <Infinity size={22} strokeWidth={1.5} />
            <span>CODEVAULT</span>
          </div>

          <div className="hidden md:flex liquid-glass items-center gap-1 rounded-xl px-2 py-2">
            {navLinks.map((link) => (
              <button
                key={link.label}
                className={`flex items-center gap-0.5 px-3 py-1.5 rounded-md text-sm transition-colors ${
                  link.active
                    ? 'bg-white/15 text-white'
                    : 'text-white/70 hover:text-white'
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

        {/* Mobile menu */}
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

        {/* Hero + Login */}
        <div className="absolute bottom-0 left-0 z-20 px-6 sm:px-12 pb-10 sm:pb-16 max-w-2xl">
          <h1 className="text-white text-4xl sm:text-5xl lg:text-6xl font-medium leading-tight tracking-tight mb-4">
            Your files. Your templates. Your prompts.
          </h1>
          <p className="text-white/60 text-sm leading-relaxed mb-7 max-w-md">
            CODEVAULT is your private drive for files, website templates, and AI prompts — stored on GitHub or Google Drive, controlled only by you.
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

  // ---------- DASHBOARD ----------
  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0f1117] text-zinc-200 flex">
      {/* Sidebar */}
      <aside className="w-60 border-r border-white/10 flex flex-col p-4 bg-[#14161e]">
        <div className="flex items-center gap-2 text-white font-medium text-lg mb-8 px-2">
          <Infinity size={22} strokeWidth={1.5} />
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
                  ? 'bg-white/10 text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-zinc-400 hover:text-red-400 transition-colors mt-auto"
        >
          <LogOut size={18} />
          Logout
        </button>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="text-sm text-zinc-400">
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
                className="bg-[#1a1d27] border border-white/10 rounded-lg px-3 py-1.5 text-sm outline-none"
              >
                <option value="local">Local</option>
                <option value="github">GitHub</option>
                <option value="drive">Google Drive</option>
              </select>
              <label className="flex items-center gap-2 bg-white text-black text-sm font-medium px-4 py-2 rounded-full cursor-pointer hover:bg-white/90 transition-colors">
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
                  className="liquid-glass text-white text-sm font-medium px-4 py-2 rounded-full flex items-center gap-2 hover:bg-white/5 transition-colors"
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
              className="bg-white text-black text-sm font-medium px-4 py-2 rounded-full hover:bg-white/90 transition-colors"
            >
              + New Prompt
            </button>
          )}
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Files / Templates grid */}
          {(view === 'files' || view === 'templates') && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {view === 'files' && currentPath !== '/' && (
                <button
                  onClick={() => {
                    setCurrentPath(currentPath.replace(/\/?[^/]+\/?$/, '') || '/')
                  }}
                  className="liquid-glass rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-white/5 transition-colors"
                >
                  <Folder size={32} className="text-zinc-400" />
                  <span className="text-sm">..</span>
                </button>
              )}
              {filtered.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.isFolder) {
                      setCurrentPath(
                        (currentPath === '/' ? '' : currentPath) + '/' + item.name
                      )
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
                  className="liquid-glass rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-white/5 transition-colors text-left"
                >
                  {item.isFolder ? (
                    <Folder size={32} className="text-blue-400" />
                  ) : (
                    <File size={32} className="text-zinc-400" />
                  )}
                  <span className="text-sm truncate w-full text-center">{item.name}</span>
                  <span className="text-xs text-zinc-500">{item.storage}</span>
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="col-span-full text-zinc-500 text-sm">
                  {view === 'templates'
                    ? 'No website templates yet. Upload HTML/CSS/JS templates here.'
                    : 'No files yet. Upload something.'}
                </p>
              )}
            </div>
          )}

          {/* Prompts */}
          {view === 'prompts' && (
            <div className="grid gap-4 max-w-3xl">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="liquid-glass rounded-xl p-5"
                  onContextMenu={(e) => {
                    e.preventDefault()
                    if (confirm('Delete ' + item.name + '?')) deleteItem(item.id)
                  }}
                >
                  <h3 className="font-medium text-white mb-2">{item.name}</h3>
                  <pre className="text-sm text-zinc-400 whitespace-pre-wrap font-sans">
                    {item.content}
                  </pre>
                </div>
              ))}
              {filtered.length === 0 && (
                <p className="text-zinc-500 text-sm">
                  No prompts yet. Click “+ New Prompt” to add one.
                </p>
              )}
            </div>
          )}

          {/* Accounts */}
          {view === 'accounts' && (
            <div className="max-w-lg space-y-6">
              <section className="liquid-glass rounded-xl p-6">
                <h3 className="font-medium mb-4 flex items-center gap-2">
                  <Github size={18} /> GitHub
                </h3>
                <input
                  value={ghToken}
                  onChange={(e) => setGhToken(e.target.value)}
                  placeholder="Personal Access Token"
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-sm mb-3 outline-none focus:border-white/30"
                />
                <input
                  value={ghOwner}
                  onChange={(e) => setGhOwner(e.target.value)}
                  placeholder="Owner (username)"
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-sm mb-3 outline-none focus:border-white/30"
                />
                <input
                  value={ghRepo}
                  onChange={(e) => setGhRepo(e.target.value)}
                  placeholder="Repo name"
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-sm mb-4 outline-none focus:border-white/30"
                />
                <button
                  onClick={saveGh}
                  className="bg-white text-black text-sm font-medium px-5 py-2 rounded-full hover:bg-white/90 transition-colors"
                >
                  Save GitHub
                </button>
              </section>

              <section className="liquid-glass rounded-xl p-6">
                <h3 className="font-medium mb-4">Google Drive</h3>
                <input
                  value={gdToken}
                  onChange={(e) => setGdToken(e.target.value)}
                  placeholder="OAuth Access Token"
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-sm mb-4 outline-none focus:border-white/30"
                />
                <button
                  onClick={saveGd}
                  className="bg-white text-black text-sm font-medium px-5 py-2 rounded-full hover:bg-white/90 transition-colors"
                >
                  Save Drive
                </button>
                <p className="text-xs text-zinc-500 mt-3">
                  Get token from Google OAuth Playground or your own OAuth client.
                </p>
              </section>
              {statusMsg && <p className="text-green-400 text-sm">{statusMsg}</p>}
            </div>
          )}

          {/* Settings */}
          {view === 'settings' && (
            <div className="max-w-lg">
              <section className="liquid-glass rounded-xl p-6">
                <h3 className="font-medium mb-4">Change Password</h3>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="New password"
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-sm mb-3 outline-none focus:border-white/30"
                />
                <input
                  type="email"
                  value={verifyEmail}
                  onChange={(e) => setVerifyEmail(e.target.value)}
                  placeholder="Confirm with email"
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-4 py-2.5 text-sm mb-4 outline-none focus:border-white/30"
                />
                <button
                  onClick={changePassword}
                  className="bg-white text-black text-sm font-medium px-5 py-2 rounded-full hover:bg-white/90 transition-colors"
                >
                  Change Password
                </button>
                <p className="text-xs text-zinc-500 mt-3">
                  Only {OWNER_EMAIL} can change the password.
                </p>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}