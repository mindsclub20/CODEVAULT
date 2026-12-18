import { useState, useEffect, useCallback, useRef } from 'react'
import {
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
  Search,
  List,
  LayoutGrid,
  MoreVertical,
  ChevronRight,
  Home,
  Download,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import {
  OWNER_EMAIL,
  resolveVaultByPassword,
  getCurrentVaultId,
  getCurrentVaultName,
  isLoggedIn,
  setLoggedIn,
  setVaultPassword,
  vaultAccountsKey,
  vaultItemsKey,
} from './vaultAuth'

const BG_VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260511_230229_7c9bc431-46cf-489a-948d-e8144d8eb5d4.mp4'

type View = 'files' | 'templates' | 'prompts' | 'accounts' | 'settings'
type Provider = 'github' | 'drive'
type ViewMode = 'list' | 'grid'

interface VaultItem {
  id: string
  name: string
  path: string
  isFolder: boolean
  storage: 'local' | 'github' | 'drive'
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

interface RemoteFile {
  id: string
  name: string
  path: string
  isFolder: boolean
  size?: number
  modified?: string
  sha?: string
  mimeType?: string
  downloadUrl?: string
  provider: Provider
}

function getAccounts() {
  const key = vaultAccountsKey(getCurrentVaultId())
  let raw = localStorage.getItem(key)
  if (!raw && getCurrentVaultId() === 'main') {
    const legacy = localStorage.getItem('cv_accounts')
    if (legacy) {
      localStorage.setItem(key, legacy)
      raw = legacy
    }
  }
  if (!raw) return { github: [], drive: [] }
  try {
    const parsed = JSON.parse(raw)
    if (parsed.github && !Array.isArray(parsed.github)) {
      const g = parsed.github
      const migrated = {
        github: g.token
          ? [{ id: crypto.randomUUID(), label: g.owner || 'GitHub', token: g.token, owner: g.owner || '', repo: g.repo || '' }]
          : [],
        drive: parsed.drive?.token
          ? [{ id: crypto.randomUUID(), label: 'Drive', token: parsed.drive.token }]
          : [],
        activeGithubId: undefined as string | undefined,
        activeDriveId: undefined as string | undefined,
      }
      if (migrated.github[0]) migrated.activeGithubId = migrated.github[0].id
      if (migrated.drive[0]) migrated.activeDriveId = migrated.drive[0].id
      localStorage.setItem(key, JSON.stringify(migrated))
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

function saveAccounts(a: { github: any[]; drive: any[]; activeGithubId?: string; activeDriveId?: string }) {
  localStorage.setItem(vaultAccountsKey(getCurrentVaultId()), JSON.stringify(a))
}

function getLocalItems() {
  const key = vaultItemsKey(getCurrentVaultId())
  let raw = localStorage.getItem(key)
  if (!raw && getCurrentVaultId() === 'main') {
    const legacy = localStorage.getItem('cv_items')
    if (legacy) {
      localStorage.setItem(key, legacy)
      raw = legacy
    }
  }
  return JSON.parse(raw || '[]')
}
function saveLocalItems(items: any[]) {
  localStorage.setItem(vaultItemsKey(getCurrentVaultId()), JSON.stringify(items))
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      // data:*/*;base64,XXXX — keep full data URL for local; callers split for GitHub
      resolve(result)
    }
    reader.onerror = () => reject(reader.error || new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

function dataUrlToRawBase64(dataUrl: string) {
  const i = dataUrl.indexOf('base64,')
  return i >= 0 ? dataUrl.slice(i + 7) : dataUrl
}

function formatBytes(bytes?: number) {
  if (bytes === undefined || bytes === null) return '—'
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

function formatDate(iso?: string) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return '—'
  }
}


const EXT_ICON: Record<string, string> = {
  // images
  png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️', svg: '🖼️', ico: '🖼️', bmp: '🖼️', heic: '🖼️',
  // video
  mp4: '🎬', mov: '🎬', webm: '🎬', mkv: '🎬', avi: '🎬',
  // audio
  mp3: '🎵', wav: '🎵', flac: '🎵', aac: '🎵', ogg: '🎵', m4a: '🎵',
  // docs
  pdf: '📄', doc: '📄', docx: '📄', txt: '📝', md: '📝', rtf: '📄', odt: '📄',
  xls: '📊', xlsx: '📊', csv: '📊', ppt: '📑', pptx: '📑',
  // code
  js: '💻', ts: '💻', tsx: '💻', jsx: '💻', py: '💻', java: '💻', go: '💻', rs: '💻',
  html: '🌐', css: '🎨', json: '💻', xml: '💻', yml: '💻', yaml: '💻', sh: '💻',
  // archives
  zip: '📦', rar: '📦', '7z': '📦', tar: '📦', gz: '📦',
  // other
  exe: '⚙️', dmg: '⚙️', iso: '💿',
}

function fileExt(name: string) {
  const i = name.lastIndexOf('.')
  return i >= 0 ? name.slice(i + 1).toLowerCase() : ''
}

function fileEmoji(name: string, isFolder?: boolean) {
  if (isFolder) return '📁'
  return EXT_ICON[fileExt(name)] || '📄'
}

/** True for any browser File — no type is blocked. */
function isAnyFile(file: File) {
  return file instanceof File && file.size >= 0
}

function Logo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <img
      src="/logo.png"
      alt="CODEVAULT"
      className={className}
      onError={(e) => {
        ;(e.target as HTMLImageElement).src = '/logo.svg'
      }}
    />
  )
}

export default function App() {
  const [loggedIn, setLoggedInState] = useState(isLoggedIn())
  const [loginPass, setLoginPass] = useState('')
  const [loginError, setLoginError] = useState('')
  const [view, setView] = useState<View>('files')
  const [provider, setProvider] = useState<Provider>('github')
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [currentPath, setCurrentPath] = useState('/')
  const [searchQuery, setSearchQuery] = useState('')
  const [files, setFiles] = useState<RemoteFile[]>([])
  const [localItems, setLocalItems] = useState<VaultItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [accounts, setAccounts] = useState<AccountsData>({ github: [], drive: [] })
  const [newPass, setNewPass] = useState('')
  const [verifyEmail, setVerifyEmail] = useState('')
  const [toast, setToast] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<{
    open: boolean
    ids: string[]
    names: string[]
  }>({ open: false, ids: [], names: [] })
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [newMenuOpen, setNewMenuOpen] = useState(false)

  const [ghLabel, setGhLabel] = useState('')
  const [ghToken, setGhToken] = useState('')
  const [ghOwner, setGhOwner] = useState('')
  const [ghRepo, setGhRepo] = useState('')
  const [gdLabel, setGdLabel] = useState('')
  const [gdToken, setGdToken] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)

  const activeGithub =
    accounts.github.find((g) => g.id === accounts.activeGithubId) || accounts.github[0]
  const activeDrive =
    accounts.drive.find((d) => d.id === accounts.activeDriveId) || accounts.drive[0]

  const handleLogin = () => {
    const vault = resolveVaultByPassword(loginPass)
    if (vault) {
      setLoggedIn(true, vault.id)
      setLoggedInState(true)
      setLoginError('')
      setAccounts(getAccounts())
      setLocalItems(getLocalItems())
      setProvider('github')
      setFiles([])
      setCurrentPath('/')
      setSelectedIds(new Set())
      setView('files')
      setError('')
      setTimeout(() => setToast('Signed in as ' + vault.name), 0)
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

  const addGithubAccount = () => {
    const token = ghToken.trim()
    const owner = ghOwner.trim()
    const repo = ghRepo.trim()
    if (!token || !owner || !repo) {
      showToast('Token, owner, and repo are required')
      return
    }
    const acc: GitHubAccount = {
      id: crypto.randomUUID(),
      label: ghLabel.trim() || owner,
      token,
      owner,
      repo,
    }
    const next: AccountsData = {
      ...accounts,
      github: [...accounts.github, acc],
      activeGithubId: accounts.activeGithubId || acc.id,
    }
    persistAccounts(next)
    setGhLabel('')
    setGhToken('')
    setGhOwner('')
    setGhRepo('')
    showToast('GitHub account added')
  }

  const addDriveAccount = () => {
    const token = gdToken.trim()
    if (!token) {
      showToast('Token is required')
      return
    }
    const acc: DriveAccount = {
      id: crypto.randomUUID(),
      label: gdLabel.trim() || 'Drive',
      token,
    }
    const next: AccountsData = {
      ...accounts,
      drive: [...accounts.drive, acc],
      activeDriveId: accounts.activeDriveId || acc.id,
    }
    persistAccounts(next)
    setGdLabel('')
    setGdToken('')
    showToast('Drive account added')
  }

  const removeGithub = (id: string) => {
    const next: AccountsData = {
      ...accounts,
      github: accounts.github.filter((g) => g.id !== id),
      activeGithubId:
        accounts.activeGithubId === id
          ? accounts.github.find((g) => g.id !== id)?.id
          : accounts.activeGithubId,
    }
    persistAccounts(next)
  }

  const removeDrive = (id: string) => {
    const next: AccountsData = {
      ...accounts,
      drive: accounts.drive.filter((d) => d.id !== id),
      activeDriveId:
        accounts.activeDriveId === id
          ? accounts.drive.find((d) => d.id !== id)?.id
          : accounts.activeDriveId,
    }
    persistAccounts(next)
  }

  const setActiveGithub = (id: string) => {
    persistAccounts({ ...accounts, activeGithubId: id })
  }

  const setActiveDrive = (id: string) => {
    persistAccounts({ ...accounts, activeDriveId: id })
  }

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(''), 3000)
  }

  const fetchGitHubContents = useCallback(
    async (path: string) => {
      if (!activeGithub?.token || !activeGithub.owner || !activeGithub.repo) {
        setFiles([])
        setError('No active GitHub account. Add one in Accounts.')
        return
      }
      setLoading(true)
      setError('')
      try {
        const apiPath = path === '/' ? '' : path.replace(/^\//, '')
        const url = `https://api.github.com/repos/${activeGithub.owner}/${activeGithub.repo}/contents/${apiPath}`
        const res = await fetch(url, {
          headers: {
            Authorization: `token ${activeGithub.token}`,
            Accept: 'application/vnd.github.v3+json',
          },
        })
        if (!res.ok) {
          if (res.status === 404) {
            setFiles([])
            setError('Path not found or empty repository.')
          } else {
            const err = await res.json().catch(() => ({}))
            setError(err.message || `GitHub error ${res.status}`)
            setFiles([])
          }
          return
        }
        const data = await res.json()
        const list = Array.isArray(data) ? data : [data]
        const mapped: RemoteFile[] = list.map((item: any) => ({
          id: item.sha || item.path,
          name: item.name,
          path: item.path,
          isFolder: item.type === 'dir',
          size: item.size,
          modified: undefined,
          sha: item.sha,
          downloadUrl: item.download_url,
          provider: 'github' as Provider,
        }))
        mapped.sort((a, b) => {
          if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1
          return a.name.localeCompare(b.name)
        })
        setFiles(mapped)
      } catch (e: any) {
        setError(e.message || 'Failed to load GitHub contents')
        setFiles([])
      } finally {
        setLoading(false)
      }
    },
    [activeGithub]
  )

  const fetchDriveContents = useCallback(
    async (path: string) => {
      if (!activeDrive?.token) {
        setFiles([])
        setError('No active Google Drive account. Add one in Accounts.')
        return
      }
      setLoading(true)
      setError('')
      try {
        const parent = path === '/' ? 'root' : path.replace(/^\//, '')
        const q = `'${parent}' in parents and trashed = false`
        const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          q
        )}&fields=files(id,name,mimeType,size,modifiedTime,parents,webContentLink,webViewLink)&pageSize=200&orderBy=folder,name`
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${activeDrive.token}` },
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          setError(err.error?.message || `Drive error ${res.status}`)
          setFiles([])
          return
        }
        const data = await res.json()
        const mapped: RemoteFile[] = (data.files || []).map((f: any) => ({
          id: f.id,
          name: f.name,
          path: f.id,
          isFolder: f.mimeType === 'application/vnd.google-apps.folder',
          size: f.size ? Number(f.size) : undefined,
          modified: f.modifiedTime,
          mimeType: f.mimeType,
          downloadUrl: f.webContentLink || f.webViewLink,
          provider: 'drive' as Provider,
        }))
        setFiles(mapped)
      } catch (e: any) {
        setError(e.message || 'Failed to load Drive contents')
        setFiles([])
      } finally {
        setLoading(false)
      }
    },
    [activeDrive]
  )

  useEffect(() => {
    if (!loggedIn || view !== 'files') return
    setSelectedIds(new Set())
    setMenuOpenId(null)
    if (provider === 'github') {
      fetchGitHubContents(currentPath)
    } else {
      fetchDriveContents(currentPath)
    }
  }, [loggedIn, view, provider, currentPath, fetchGitHubContents, fetchDriveContents])

  useEffect(() => {
    if (loggedIn) {
      setAccounts(getAccounts())
      setLocalItems(getLocalItems())
    }
  }, [loggedIn])

  const uploadToGitHub = async (file: File, path: string) => {
    if (!activeGithub?.token || !activeGithub.owner || !activeGithub.repo) {
      showToast('Configure a GitHub account first')
      return false
    }
    if (!isAnyFile(file)) {
      showToast('Invalid file')
      return false
    }
    // GitHub Contents API practical limit ~100MB
    if (file.size > 95 * 1024 * 1024) {
      showToast(`${file.name} is too large for GitHub API (max ~100MB)`)
      return false
    }
    try {
      const content = await fileToBase64(file)
      const raw = dataUrlToRawBase64(content)
      const apiPath = (path === '/' ? '' : path.replace(/^\//, '') + '/') + file.name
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
            content: raw,
          }),
        }
      )
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        showToast(err.message || `GitHub upload failed for ${file.name}`)
        return false
      }
      return true
    } catch (e: any) {
      showToast(e.message || `Failed to read ${file.name}`)
      return false
    }
  }

  const uploadToDrive = async (file: File, parentId: string) => {
    if (!activeDrive?.token) {
      showToast('Configure a Google Drive account first')
      return false
    }
    if (!isAnyFile(file)) {
      showToast('Invalid file')
      return false
    }
    try {
      const metadata: Record<string, unknown> = {
        name: file.name,
        parents: [parentId === '/' ? 'root' : parentId],
      }
      // Preserve original MIME so every type is stored correctly
      if (file.type) metadata.mimeType = file.type

      const form = new FormData()
      form.append(
        'metadata',
        new Blob([JSON.stringify(metadata)], { type: 'application/json' })
      )
      // Append binary as-is — works for any type (pdf, zip, video, etc.)
      form.append('file', file, file.name)

      const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeDrive.token}` },
          body: form,
        }
      )
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        showToast(err.error?.message || `Drive upload failed for ${file.name}`)
        return false
      }
      return true
    } catch (e: any) {
      showToast(e.message || `Failed to upload ${file.name}`)
      return false
    }
  }

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const list = Array.from(fileList).filter(isAnyFile)
    if (list.length === 0) {
      showToast('No valid files selected')
      return
    }
    setLoading(true)
    let success = 0
    for (const file of list) {
      let ok = false
      if (provider === 'github') {
        ok = await uploadToGitHub(file, currentPath)
      } else {
        ok = await uploadToDrive(file, currentPath)
      }
      if (ok) success++
    }
    setLoading(false)
    if (success > 0) {
      showToast(`${success} file${success > 1 ? 's' : ''} uploaded`)
      if (provider === 'github') fetchGitHubContents(currentPath)
      else fetchDriveContents(currentPath)
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  /** Download any remote file type (GitHub raw URL or Drive binary). */
  const downloadRemoteFile = async (file: RemoteFile) => {
    if (file.isFolder) return
    try {
      if (file.provider === 'github' && file.downloadUrl) {
        const a = document.createElement('a')
        a.href = file.downloadUrl
        a.download = file.name
        a.target = '_blank'
        a.rel = 'noreferrer'
        a.click()
        return
      }
      if (file.provider === 'drive' && activeDrive?.token) {
        // Binary download for every Drive file type
        const url = `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${activeDrive.token}` },
        })
        if (!res.ok) {
          // Google Docs/Sheets need export
          if (file.mimeType?.startsWith('application/vnd.google-apps.')) {
            const exportMap: Record<string, string> = {
              'application/vnd.google-apps.document': 'application/pdf',
              'application/vnd.google-apps.spreadsheet': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'application/vnd.google-apps.presentation': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            }
            const exp = exportMap[file.mimeType || ''] || 'application/pdf'
            const er = await fetch(
              `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=${encodeURIComponent(exp)}`,
              { headers: { Authorization: `Bearer ${activeDrive.token}` } }
            )
            if (!er.ok) {
              showToast('Could not download this Google file')
              return
            }
            const blob = await er.blob()
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = file.name
            a.click()
            URL.revokeObjectURL(a.href)
            return
          }
          showToast('Download failed')
          return
        }
        const blob = await res.blob()
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = file.name
        a.click()
        URL.revokeObjectURL(a.href)
        return
      }
      if (file.downloadUrl) window.open(file.downloadUrl, '_blank')
      else showToast('No download available')
    } catch (e: any) {
      showToast(e.message || 'Download failed')
    }
  }

  const deleteFromGitHub = async (file: RemoteFile) => {
    if (!activeGithub?.token || !activeGithub.owner || !activeGithub.repo || !file.sha) {
      return false
    }
    const res = await fetch(
      `https://api.github.com/repos/${activeGithub.owner}/${activeGithub.repo}/contents/${file.path}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `token ${activeGithub.token}`,
          'Content-Type': 'application/json',
          Accept: 'application/vnd.github.v3+json',
        },
        body: JSON.stringify({
          message: `Delete ${file.name} via CODEVAULT`,
          sha: file.sha,
        }),
      }
    )
    return res.ok
  }

  const deleteFromDrive = async (file: RemoteFile) => {
    if (!activeDrive?.token) return false
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${file.id}?supportsAllDrives=true`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${activeDrive.token}` },
      }
    )
    return res.ok || res.status === 204
  }

  const performDelete = async () => {
    const { ids } = deleteConfirm
    setDeleteConfirm({ open: false, ids: [], names: [] })
    setLoading(true)
    let success = 0
    for (const id of ids) {
      const file = files.find((f) => f.id === id)
      if (!file) continue
      let ok = false
      if (file.provider === 'github') ok = await deleteFromGitHub(file)
      else ok = await deleteFromDrive(file)
      if (ok) success++
    }
    setLoading(false)
    if (success > 0) {
      showToast(`${success} item${success > 1 ? 's' : ''} deleted`)
      setSelectedIds(new Set())
      if (provider === 'github') fetchGitHubContents(currentPath)
      else fetchDriveContents(currentPath)
    } else {
      showToast('Delete failed')
    }
  }

  const openDeleteConfirm = (ids: string[]) => {
    const names = ids
      .map((id) => files.find((f) => f.id === id)?.name)
      .filter(Boolean) as string[]
    setDeleteConfirm({ open: true, ids, names })
    setMenuOpenId(null)
  }

  const navigateTo = (file: RemoteFile) => {
    if (!file.isFolder) return
    if (provider === 'github') {
      setCurrentPath('/' + file.path)
    } else {
      setCurrentPath('/' + file.id)
    }
  }

  const navigateUp = () => {
    if (provider === 'github') {
      const parts = currentPath.replace(/\/$/, '').split('/').filter(Boolean)
      parts.pop()
      setCurrentPath(parts.length ? '/' + parts.join('/') : '/')
    } else {
      setCurrentPath('/')
    }
  }

  const addLocalItem = (item: VaultItem) => {
    const next = [...localItems, item]
    setLocalItems(next)
    saveLocalItems(next)
  }

  const deleteLocalItem = (id: string) => {
    const next = localItems.filter((i) => i.id !== id)
    setLocalItems(next)
    saveLocalItems(next)
  }

  const handleLocalUpload = async (
    fileList: FileList | null,
    type: 'template' | 'prompt' = 'template'
  ) => {
    if (!fileList) return
    for (const file of Array.from(fileList)) {
      const data = await fileToBase64(file)
      addLocalItem({
        id: crypto.randomUUID(),
        name: file.name,
        path: '/',
        isFolder: false,
        storage: 'local',
        data,
        size: file.size,
        type,
        created: Date.now(),
      })
    }
    showToast('Uploaded')
  }

  const addPrompt = () => {
    const name = window.prompt('Prompt name')
    const content = window.prompt('Prompt content')
    if (!name || !content) return
    addLocalItem({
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

  const changePassword = () => {
    if (verifyEmail.trim().toLowerCase() !== OWNER_EMAIL) {
      alert('Email verification failed. Only ' + OWNER_EMAIL + ' can change password.')
      return
    }
    if (!newPass || newPass.length < 4) {
      alert('Password too short')
      return
    }
    setVaultPassword(getCurrentVaultId(), newPass)
    setNewPass('')
    setVerifyEmail('')
    setTimeout(() => setToast('Password updated for this account'), 0)
  }

  const filteredFiles = files.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const localTemplates = localItems.filter((i) => i.type === 'template')
  const localPrompts = localItems.filter((i) => i.type === 'prompt')

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectAll = () => {
    if (selectedIds.size === filteredFiles.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(filteredFiles.map((f) => f.id)))
    }
  }

  useEffect(() => {
    const handler = () => {
      setMenuOpenId(null)
      setNewMenuOpen(false)
    }
    window.addEventListener('click', handler)
    return () => window.removeEventListener('click', handler)
  }, [])

  // LOGIN
  if (!loggedIn) {
    return (
      <div className="relative w-full h-screen overflow-hidden bg-black">
        {/* Background animation — full bleed, unobstructed */}
        <video
          className="absolute inset-0 w-full h-full object-cover z-0"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          src={BG_VIDEO}
        />
        {/* Soft vignette only at edges — keeps center animation clear */}
        <div
          className="absolute inset-0 z-[1] pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 0%, transparent 45%, rgba(0,0,0,0.35) 100%)',
          }}
        />
        {/* Top bar brand */}
        <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-6 sm:px-10 py-6">
          <div className="flex items-center gap-3 text-white drop-shadow-lg">
            <Logo className="w-10 h-10 sm:w-12 sm:h-12" />
            <span className="text-2xl sm:text-3xl font-medium tracking-tight">CODEVAULT</span>
          </div>
        </div>
        {/* Sign-in card — right side on desktop so animation stays visible */}
        <div className="absolute z-10 inset-x-0 bottom-0 sm:inset-auto sm:right-10 sm:top-1/2 sm:-translate-y-1/2 p-5 sm:p-0 flex justify-center sm:justify-end">
          <div className="w-full max-w-[340px] rounded-2xl border border-white/25 bg-black/25 backdrop-blur-md shadow-2xl p-6 sm:p-8">
            <h2 className="text-white text-lg font-medium mb-1">Sign in</h2>
            <p className="text-white/60 text-xs mb-5">Enter your vault password</p>
            <input
              id="login-input"
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              placeholder="Password"
              autoFocus
              className="w-full bg-white/10 border border-white/25 text-white placeholder-white/45 rounded-xl px-4 py-3 mb-3 outline-none focus:ring-2 focus:ring-white/35"
            />
            {loginError && (
              <p className="text-red-300 text-sm mb-3 flex items-center gap-1">
                <AlertCircle size={14} /> {loginError}
              </p>
            )}
            <button
              onClick={handleLogin}
              className="w-full bg-white text-black font-medium py-3 rounded-xl hover:bg-white/90 transition-colors"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    )
  }

  // MAIN
  return (
    <div className="flex h-screen overflow-hidden bg-white text-[#1F1F1F]">
      {/* SIDEBAR */}
      <aside className="w-[256px] gd-sidebar flex flex-col border-r border-[#E1E3E1] shrink-0">
        <div className="flex items-center gap-2.5 px-4 pt-5 pb-4">
          <Logo className="w-9 h-9" />
          <div className="min-w-0">
            <span className="text-xl font-medium tracking-tight block">CODEVAULT</span>
            <span className="text-[11px] text-[#5F6368] truncate block">{getCurrentVaultName()} account</span>
          </div>
        </div>

        <div className="px-3 mb-3 relative">
          <button
            onClick={(e) => {
              e.stopPropagation()
              setNewMenuOpen((v) => !v)
            }}
            className="flex items-center gap-3 w-full bg-white border border-[#E1E3E1] shadow-sm hover:shadow-md rounded-2xl px-4 py-3.5 text-sm font-medium transition-shadow"
          >
            <Plus size={22} className="text-[#0B57D0]" />
            New
          </button>
          {newMenuOpen && (
            <div
              className="absolute left-3 right-3 top-14 bg-white border border-[#E1E3E1] rounded-xl shadow-lg z-50 py-1 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-[#F0F4F9] text-left"
                onClick={() => {
                  setNewMenuOpen(false)
                  fileInputRef.current?.click()
                }}
              >
                <Upload size={18} className="text-[#5F6368]" />
                File upload
              </button>
              <button
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-[#F0F4F9] text-left"
                onClick={() => {
                  setNewMenuOpen(false)
                  const name = window.prompt('Folder name')
                  if (!name) return
                  if (provider === 'github') {
                    showToast('Create folder by uploading a file inside it on GitHub')
                  } else if (activeDrive?.token) {
                    fetch('https://www.googleapis.com/drive/v3/files', {
                      method: 'POST',
                      headers: {
                        Authorization: `Bearer ${activeDrive.token}`,
                        'Content-Type': 'application/json',
                      },
                      body: JSON.stringify({
                        name,
                        mimeType: 'application/vnd.google-apps.folder',
                        parents: [currentPath === '/' ? 'root' : currentPath.replace(/^\//, '')],
                      }),
                    }).then((r) => {
                      if (r.ok) {
                        showToast('Folder created')
                        fetchDriveContents(currentPath)
                      } else showToast('Failed to create folder')
                    })
                  }
                }}
              >
                <FolderPlus size={18} className="text-[#5F6368]" />
                New folder
              </button>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file" accept="*/*"
            multiple
            className="hidden"
            onChange={(e) => handleUpload(e.target.files)}
          />
        </div>

        <div className="px-3 mb-4">
          <div className="text-xs font-medium text-[#5F6368] px-3 mb-1.5 uppercase tracking-wide">
            Storage
          </div>
          <button
            onClick={() => {
              setProvider('github')
              setCurrentPath('/')
              setView('files')
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-sm transition-colors ${
              provider === 'github' && view === 'files'
                ? 'gd-pill-active font-medium'
                : 'text-[#1F1F1F] hover:bg-[#F0F4F9]'
            }`}
          >
            <Github size={18} />
            GitHub
            {activeGithub && (
              <span className="ml-auto text-xs opacity-70 truncate max-w-[80px]">
                {activeGithub.label}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setProvider('drive')
              setCurrentPath('/')
              setView('files')
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-sm transition-colors mt-0.5 ${
              provider === 'drive' && view === 'files'
                ? 'gd-pill-active font-medium'
                : 'text-[#1F1F1F] hover:bg-[#F0F4F9]'
            }`}
          >
            <HardDrive size={18} />
            Google Drive
            {activeDrive && (
              <span className="ml-auto text-xs opacity-70 truncate max-w-[80px]">
                {activeDrive.label}
              </span>
            )}
          </button>
        </div>

        <nav className="flex flex-col gap-0.5 px-3 flex-1">
          {(
            [
              { id: 'templates' as View, label: 'Website Templates', icon: LayoutTemplate },
              { id: 'prompts' as View, label: 'Prompts', icon: MessageSquare },
              { id: 'accounts' as View, label: 'Accounts', icon: Settings },
              { id: 'settings' as View, label: 'Settings', icon: Settings },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setView(id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-full text-sm transition-colors ${
                view === id ? 'gd-pill-active font-medium' : 'text-[#1F1F1F] hover:bg-[#F0F4F9]'
              }`}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-6 py-3 text-sm text-[#5F6368] hover:text-red-600 transition-colors mt-auto mb-2"
        >
          <LogOut size={18} />
          Logout
        </button>
      </aside>

      {/* MAIN CANVAS */}
      <main className="flex-1 flex flex-col overflow-hidden gd-canvas border border-[#E1E3E1] m-2 ml-0">
        <header className="flex items-center gap-4 px-4 py-3 border-b border-[#E1E3E1] shrink-0">
          {(view === 'files' || view === 'templates' || view === 'prompts') && (
            <div className="flex-1 max-w-xl flex items-center gap-2 gd-search rounded-full px-4 py-2.5">
              <Search size={18} className="text-[#5F6368] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  view === 'files'
                    ? `Search in ${provider === 'github' ? 'GitHub' : 'Google Drive'}`
                    : 'Search…'
                }
                className="flex-1 bg-transparent outline-none text-sm placeholder:text-[#5F6368]"
              />
            </div>
          )}
          <div className="flex-1" />
          {view === 'files' && (
            <div className="flex items-center border border-[#E1E3E1] rounded-full overflow-hidden">
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 ${viewMode === 'list' ? 'bg-[#E8F0FE] text-[#0B57D0]' : 'text-[#5F6368] hover:bg-[#F0F4F9]'}`}
                title="List view"
              >
                <List size={18} />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 ${viewMode === 'grid' ? 'bg-[#E8F0FE] text-[#0B57D0]' : 'text-[#5F6368] hover:bg-[#F0F4F9]'}`}
                title="Grid view"
              >
                <LayoutGrid size={18} />
              </button>
            </div>
          )}
        </header>

        <div className="flex-1 overflow-y-auto">
          {view === 'files' && (
            <div className="p-4">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-1 text-sm text-[#5F6368]">
                  <button
                    onClick={() => setCurrentPath('/')}
                    className="flex items-center gap-1 hover:text-[#0B57D0] px-2 py-1 rounded"
                  >
                    <Home size={16} />
                    {provider === 'github' ? activeGithub?.repo || 'GitHub' : 'My Drive'}
                  </button>
                  {currentPath !== '/' && (
                    <>
                      <ChevronRight size={14} />
                      <button
                        onClick={navigateUp}
                        className="hover:text-[#0B57D0] px-2 py-1 rounded truncate max-w-[200px]"
                      >
                        {provider === 'github'
                          ? currentPath.split('/').filter(Boolean).pop()
                          : '…'}
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {selectedIds.size > 0 && (
                    <>
                      <span className="text-sm text-[#5F6368]">{selectedIds.size} selected</span>
                      <button
                        onClick={() => openDeleteConfirm(Array.from(selectedIds))}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm text-red-600 hover:bg-red-50 border border-red-200"
                      >
                        <Trash2 size={16} />
                        Delete
                      </button>
                    </>
                  )}
                  {provider === 'github' && (
                    <button
                      onClick={() => {
                        if (provider === 'github') fetchGitHubContents(currentPath)
                        else fetchDriveContents(currentPath)
                        showToast('Synced from ' + (provider === 'github' ? 'GitHub' : 'Drive'))
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium text-white bg-[#0B57D0] hover:bg-[#0842a0]"
                      title="Pull latest from remote"
                    >
                      <Github size={16} />
                      Push / Sync
                    </button>
                  )}
                  {provider === 'drive' && (
                    <button
                      onClick={() => {
                        fetchDriveContents(currentPath)
                        showToast('Synced from Google Drive')
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium text-white bg-[#0B57D0] hover:bg-[#0842a0]"
                      title="Pull latest from Drive"
                    >
                      <HardDrive size={16} />
                      Sync
                    </button>
                  )}
                </div>
              </div>

              {error && (
                <div className="mb-4 flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                  <AlertCircle size={16} />
                  {error}
                </div>
              )}
              {loading && (
                <div className="flex items-center justify-center py-20 text-[#5F6368]">
                  <Loader2 size={28} className="animate-spin" />
                </div>
              )}

              {!loading && viewMode === 'list' && (
                <div className="border border-[#E1E3E1] rounded-xl overflow-hidden">
                  <div className="grid grid-cols-[40px_1fr_140px_100px_48px] gap-2 px-3 py-2 text-xs font-medium text-[#5F6368] border-b border-[#E1E3E1] bg-[#F8FAFD]">
                    <div className="flex items-center justify-center">
                      <input
                        type="checkbox"
                        checked={
                          filteredFiles.length > 0 && selectedIds.size === filteredFiles.length
                        }
                        onChange={selectAll}
                        className="rounded border-gray-300"
                      />
                    </div>
                    <div>Name</div>
                    <div>Last modified</div>
                    <div>Size</div>
                    <div></div>
                  </div>

                  {filteredFiles.length === 0 && (
                    <div className="py-16 text-center text-[#5F6368] text-sm">
                      {error ? 'Unable to load files' : 'This folder is empty'}
                    </div>
                  )}

                  {filteredFiles.map((file) => (
                    <div
                      key={file.id}
                      className={`grid grid-cols-[40px_1fr_140px_100px_48px] gap-2 px-3 py-2 items-center gd-row border-b border-[#E1E3E1] last:border-0 ${
                        selectedIds.has(file.id) ? 'bg-[#E8F0FE]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-center">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(file.id)}
                          onChange={() => toggleSelect(file.id)}
                          className="rounded border-gray-300"
                        />
                      </div>
                      <button
                        className="flex items-center gap-3 text-left truncate min-w-0"
                        onClick={() => {
                          if (file.isFolder) navigateTo(file)
                          else downloadRemoteFile(file)
                        }}
                      >
                        <span className="text-lg shrink-0 w-6 text-center" title={fileExt(file.name)}>
                          {fileEmoji(file.name, file.isFolder)}
                        </span>
                        <span className="truncate text-sm">{file.name}</span>
                      </button>
                      <div className="text-sm text-[#5F6368]">{formatDate(file.modified)}</div>
                      <div className="text-sm text-[#5F6368]">
                        {file.isFolder ? '—' : formatBytes(file.size)}
                      </div>
                      <div className="relative flex justify-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setMenuOpenId(menuOpenId === file.id ? null : file.id)
                          }}
                          className="p-1.5 rounded-full hover:bg-[#E8EAED] text-[#5F6368]"
                        >
                          <MoreVertical size={16} />
                        </button>
                        {menuOpenId === file.id && (
                          <div
                            className="absolute right-0 top-8 bg-white border border-[#E1E3E1] rounded-lg shadow-lg z-40 py-1 w-40"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {!file.isFolder && (
                              <button
                                onClick={() => {
                                  setMenuOpenId(null)
                                  downloadRemoteFile(file)
                                }}
                                className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-[#F0F4F9] w-full text-left"
                              >
                                <Download size={14} /> Download
                              </button>
                            )}
                            <button
                              onClick={() => openDeleteConfirm([file.id])}
                              className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-[#F0F4F9] text-red-600 w-full text-left"
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!loading && viewMode === 'grid' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {currentPath !== '/' && (
                    <button
                      onClick={navigateUp}
                      className="gd-card rounded-xl p-3 flex flex-col items-center gap-2 hover:shadow-md transition-shadow border border-transparent hover:border-[#E1E3E1]"
                    >
                      <Folder size={40} className="text-[#5F6368]" />
                      <span className="text-sm truncate w-full text-center">..</span>
                    </button>
                  )}
                  {filteredFiles.map((file) => (
                    <div
                      key={file.id}
                      className={`gd-card rounded-xl overflow-hidden border transition-shadow hover:shadow-md relative group ${
                        selectedIds.has(file.id)
                          ? 'border-[#0B57D0] ring-1 ring-[#0B57D0]'
                          : 'border-transparent'
                      }`}
                    >
                      <div className="absolute top-2 left-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(file.id)}
                          onChange={() => toggleSelect(file.id)}
                          className="rounded border-gray-300 bg-white"
                        />
                      </div>
                      <div className="absolute top-1 right-1 z-10">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setMenuOpenId(menuOpenId === file.id ? null : file.id)
                          }}
                          className="p-1.5 rounded-full hover:bg-white/80 text-[#5F6368] opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <MoreVertical size={16} />
                        </button>
                        {menuOpenId === file.id && (
                          <div
                            className="absolute right-0 top-8 bg-white border border-[#E1E3E1] rounded-lg shadow-lg z-40 py-1 w-40"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {!file.isFolder && (
                              <button
                                onClick={() => {
                                  setMenuOpenId(null)
                                  downloadRemoteFile(file)
                                }}
                                className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-[#F0F4F9] w-full text-left"
                              >
                                <Download size={14} /> Download
                              </button>
                            )}
                            <button
                              onClick={() => openDeleteConfirm([file.id])}
                              className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-[#F0F4F9] text-red-600 w-full text-left"
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        className="w-full flex flex-col items-center pt-6 pb-3 px-2"
                        onClick={() => {
                          if (file.isFolder) navigateTo(file)
                          else downloadRemoteFile(file)
                        }}
                      >
                        <span className="text-4xl mb-2" title={fileExt(file.name) || 'file'}>
                          {fileEmoji(file.name, file.isFolder)}
                        </span>
                        <span className="text-sm truncate w-full text-center px-1">
                          {file.name}
                        </span>
                      </button>
                    </div>
                  ))}
                  {filteredFiles.length === 0 && (
                    <p className="col-span-full text-center text-[#5F6368] py-16 text-sm">
                      This folder is empty
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {view === 'templates' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-medium">Website Templates</h2>
                <label className="gd-blue-btn text-sm font-medium px-4 py-2 rounded-full cursor-pointer flex items-center gap-2">
                  <Upload size={16} />
                  Upload Template
                  <input
                    type="file" accept="*/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleLocalUpload(e.target.files, 'template')}
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {localTemplates
                  .filter((t) => t.name.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((item) => (
                    <div
                      key={item.id}
                      className="gd-card rounded-xl p-4 flex flex-col items-center gap-2 relative group"
                    >
                      <button
                        onClick={() => {
                          if (confirm('Delete ' + item.name + '?')) deleteLocalItem(item.id)
                        }}
                        className="absolute top-2 right-2 p-1 rounded-full hover:bg-white text-red-500 opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                      <LayoutTemplate size={36} className="text-[#0B57D0]" />
                      <span className="text-sm truncate w-full text-center">{item.name}</span>
                      <button
                        onClick={() => {
                          if (item.data) {
                            const a = document.createElement('a')
                            a.href = item.data
                            a.download = item.name
                            a.click()
                          }
                        }}
                        className="text-xs text-[#0B57D0] hover:underline"
                      >
                        Download
                      </button>
                    </div>
                  ))}
                {localTemplates.length === 0 && (
                  <p className="col-span-full text-[#5F6368] text-sm">
                    No templates yet. Upload HTML/CSS/JS files here.
                  </p>
                )}
              </div>
            </div>
          )}

          {view === 'prompts' && (
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-medium">Prompts Library</h2>
                <button
                  onClick={addPrompt}
                  className="gd-blue-btn text-sm font-medium px-4 py-2 rounded-full flex items-center gap-2"
                >
                  <Plus size={16} /> New Prompt
                </button>
              </div>
              <div className="space-y-3 max-w-2xl">
                {localPrompts
                  .filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((item) => (
                    <div
                      key={item.id}
                      className="border border-[#E1E3E1] rounded-xl p-4 hover:bg-[#F8FAFD] relative group"
                    >
                      <button
                        onClick={() => {
                          if (confirm('Delete ' + item.name + '?')) deleteLocalItem(item.id)
                        }}
                        className="absolute top-3 right-3 p-1 rounded-full hover:bg-red-50 text-red-500 opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                      <div className="font-medium text-sm mb-1">{item.name}</div>
                      <pre className="text-xs text-[#5F6368] whitespace-pre-wrap font-mono">
                        {item.content}
                      </pre>
                    </div>
                  ))}
                {localPrompts.length === 0 && (
                  <p className="text-[#5F6368] text-sm">No prompts yet.</p>
                )}
              </div>
            </div>
          )}

          {view === 'accounts' && (
            <div className="p-6 max-w-2xl space-y-8">
              <section>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <Github size={18} /> GitHub Accounts
                </h3>
                <div className="space-y-2 mb-4">
                  {accounts.github.map((g) => (
                    <div
                      key={g.id}
                      className="flex items-center justify-between border border-[#E1E3E1] rounded-xl px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setActiveGithub(g.id)}
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                            (accounts.activeGithubId || accounts.github[0]?.id) === g.id
                              ? 'bg-[#0B57D0] border-[#0B57D0] text-white'
                              : 'border-gray-300'
                          }`}
                        >
                          {(accounts.activeGithubId || accounts.github[0]?.id) === g.id && (
                            <Check size={12} />
                          )}
                        </button>
                        <div>
                          <div className="text-sm font-medium">{g.label}</div>
                          <div className="text-xs text-[#5F6368]">
                            {g.owner}/{g.repo}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => removeGithub(g.id)}
                        className="p-2 text-[#5F6368] hover:text-red-500"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {accounts.github.length === 0 && (
                    <p className="text-sm text-[#5F6368]">No GitHub accounts yet.</p>
                  )}
                </div>
                <div className="border border-[#E1E3E1] rounded-xl p-4 space-y-3">
                  <div className="text-sm font-medium">Add GitHub account</div>
                  <input
                    value={ghLabel}
                    onChange={(e) => setGhLabel(e.target.value)}
                    placeholder="Label (optional)"
                    className="w-full border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                  />
                  <input
                    value={ghToken}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="Personal Access Token"
                    className="w-full border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                  />
                  <div className="flex gap-2">
                    <input
                      value={ghOwner}
                      onChange={(e) => setGhOwner(e.target.value)}
                      placeholder="Owner"
                      className="flex-1 border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                    />
                    <input
                      value={ghRepo}
                      onChange={(e) => setGhRepo(e.target.value)}
                      placeholder="Repository"
                      className="flex-1 border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                    />
                  </div>
                  <button
                    onClick={addGithubAccount}
                    className="gd-blue-btn text-sm font-medium px-4 py-2 rounded-full"
                  >
                    Add GitHub
                  </button>
                </div>
              </section>

              <section>
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <HardDrive size={18} /> Google Drive Accounts
                </h3>
                <div className="space-y-2 mb-4">
                  {accounts.drive.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between border border-[#E1E3E1] rounded-xl px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setActiveDrive(d.id)}
                          className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                            (accounts.activeDriveId || accounts.drive[0]?.id) === d.id
                              ? 'bg-[#0B57D0] border-[#0B57D0] text-white'
                              : 'border-gray-300'
                          }`}
                        >
                          {(accounts.activeDriveId || accounts.drive[0]?.id) === d.id && (
                            <Check size={12} />
                          )}
                        </button>
                        <div className="text-sm font-medium">{d.label}</div>
                      </div>
                      <button
                        onClick={() => removeDrive(d.id)}
                        className="p-2 text-[#5F6368] hover:text-red-500"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                  {accounts.drive.length === 0 && (
                    <p className="text-sm text-[#5F6368]">No Drive accounts yet.</p>
                  )}
                </div>
                <div className="border border-[#E1E3E1] rounded-xl p-4 space-y-3">
                  <div className="text-sm font-medium">Add Google Drive account</div>
                  <input
                    value={gdLabel}
                    onChange={(e) => setGdLabel(e.target.value)}
                    placeholder="Label (optional)"
                    className="w-full border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                  />
                  <input
                    value={gdToken}
                    onChange={(e) => setGdToken(e.target.value)}
                    placeholder="OAuth Access Token"
                    className="w-full border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                  />
                  <button
                    onClick={addDriveAccount}
                    className="gd-blue-btn text-sm font-medium px-4 py-2 rounded-full"
                  >
                    Add Drive
                  </button>
                  <p className="text-xs text-[#5F6368]">
                    Get a token from Google OAuth Playground with Drive scope, or your own OAuth
                    client.
                  </p>
                </div>
              </section>
            </div>
          )}

          {view === 'settings' && (
            <div className="p-6 max-w-md">
              <h2 className="text-lg font-medium mb-4">Settings</h2>
              <div className="border border-[#E1E3E1] rounded-xl p-5 space-y-3">
                <h3 className="font-medium text-sm">Change Password</h3>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="New password"
                  className="w-full border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                />
                <input
                  type="email"
                  value={verifyEmail}
                  onChange={(e) => setVerifyEmail(e.target.value)}
                  placeholder="Confirm with email"
                  className="w-full border border-[#E1E3E1] rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#C2E7FF]"
                />
                <button
                  onClick={changePassword}
                  className="gd-blue-btn text-sm font-medium px-4 py-2 rounded-full"
                >
                  Change Password
                </button>
                <p className="text-xs text-[#5F6368]">Only {OWNER_EMAIL} can change password. Each login is a separate account (fresh GitHub/Drive).</p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* DELETE MODAL */}
      {deleteConfirm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm mx-4 overflow-hidden">
            <div className="p-6">
              <h3 className="text-lg font-medium mb-2">Delete permanently?</h3>
              <p className="text-sm text-[#5F6368] mb-4">
                {deleteConfirm.names.length === 1
                  ? `"${deleteConfirm.names[0]}" will be deleted.`
                  : `${deleteConfirm.names.length} items will be deleted.`}
                {provider === 'github'
                  ? ' This creates a commit on GitHub.'
                  : ' This moves the file to trash on Google Drive.'}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setDeleteConfirm({ open: false, ids: [], names: [] })}
                  className="px-4 py-2 rounded-full text-sm font-medium hover:bg-[#F0F4F9]"
                >
                  Cancel
                </button>
                <button
                  onClick={performDelete}
                  className="px-4 py-2 rounded-full text-sm font-medium bg-red-600 text-white hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 toast-enter">
          <div className="bg-[#1F1F1F] text-white text-sm px-5 py-3 rounded-full shadow-lg">
            {toast}
          </div>
        </div>
      )}
    </div>
  )
}
