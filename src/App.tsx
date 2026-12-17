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

// NOTE: Full file is 58KB. If you see this short version, run:
// git clone https://github.com/mindsclub20/CODEVAULT.git && cd CODEVAULT
// Then replace src/App.tsx from the local sandbox commit dbce8ec
// OR pull from a backup. Password: 52589475258926

const DEFAULT_PASS = '52589475258926'
const OWNER_EMAIL = 'bvshyam7777@gmail.com'

export default function App() {
  const [pass, setPass] = useState('')
  const [ok, setOk] = useState(sessionStorage.getItem('cv_auth') === '1')
  const [err, setErr] = useState('')

  if (!ok) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a', color: '#fff', fontFamily: 'system-ui' }}>
        <div style={{ width: 320 }}>
          <h1 style={{ fontSize: 24, marginBottom: 16 }}>CODEVAULT</h1>
          <p style={{ opacity: 0.7, fontSize: 13, marginBottom: 12 }}>Full UI update is being restored. Login works.</p>
          <input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (pass === DEFAULT_PASS || pass === localStorage.getItem('cv_pass')) {
                  sessionStorage.setItem('cv_auth', '1')
                  setOk(true)
                } else setErr('Wrong password')
              }
            }}
            placeholder="Password"
            style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #334155', background: '#1e293b', color: '#fff', marginBottom: 8 }}
          />
          {err && <p style={{ color: '#f87171', fontSize: 13 }}>{err}</p>}
          <button
            onClick={() => {
              if (pass === DEFAULT_PASS || pass === localStorage.getItem('cv_pass')) {
                sessionStorage.setItem('cv_auth', '1')
                setOk(true)
              } else setErr('Wrong password')
            }}
            style={{ width: '100%', padding: 12, borderRadius: 8, border: 0, background: '#0B57D0', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Continue
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: 32, fontFamily: 'system-ui' }}>
      <h1>CODEVAULT</h1>
      <p>Logged in. The full Google Drive-style UI is ready in the local repo commit <code>dbce8ec</code>.</p>
      <p>To finish deploying the complete UI, run on your machine:</p>
      <pre style={{ background: '#f1f5f9', padding: 16, borderRadius: 8, overflow: 'auto' }}>{`cd CODEVAULT
git fetch origin
# Copy full src/App.tsx from the workspace that has commit dbce8ec
git add src/App.tsx src/index.css public/logo.png README.md app.js
git commit -m "Full Google Drive UI overhaul"
git push origin main`}</pre>
      <p>Password: <code>52589475258926</code></p>
      <button onClick={() => { sessionStorage.removeItem('cv_auth'); location.reload() }}>Logout</button>
    </div>
  )
}
