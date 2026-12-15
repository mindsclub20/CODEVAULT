const OWNER_EMAIL = 'bvshyam7777@gmail.com';
const DB_NAME = 'codevault';
const STORE = 'files';

let db;
let currentPath = '/';
let currentView = 'files';

// ---------- Auth ----------
function getPass() {
  return localStorage.getItem('cv_pass') || 'codevault';
}
function setPass(p) {
  localStorage.setItem('cv_pass', p);
}
function isLoggedIn() {
  return sessionStorage.getItem('cv_auth') === '1';
}
function login(pass) {
  if (pass === getPass()) {
    sessionStorage.setItem('cv_auth', '1');
    return true;
  }
  return false;
}
function logout() {
  sessionStorage.removeItem('cv_auth');
  location.reload();
}

// ---------- IndexedDB ----------
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = e => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains(STORE)) {
        d.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = e => { db = e.target.result; resolve(db); };
    req.onerror = e => reject(e);
  });
}

function idbAll() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = reject;
  });
}

function idbPut(item) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(item);
    tx.oncomplete = resolve;
    tx.onerror = reject;
  });
}

function idbDelete(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = reject;
  });
}

// ---------- Accounts ----------
function getAccounts() {
  return JSON.parse(localStorage.getItem('cv_accounts') || '{}');
}
function saveAccounts(a) {
  localStorage.setItem('cv_accounts', JSON.stringify(a));
}

// ---------- UI ----------
function show(el) { el.classList.remove('hidden'); }
function hide(el) { el.classList.add('hidden'); }

function switchView(name) {
  currentView = name;
  document.querySelectorAll('.view').forEach(v => hide(v));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const view = document.getElementById(name + '-view');
  if (view) show(view);
  const btn = document.querySelector(`[data-view="${name}"]`);
  if (btn) btn.classList.add('active');
  if (name === 'files') renderFiles();
  if (name === 'templates') renderTemplates();
  if (name === 'accounts') loadAccountFields();
}

function renderFiles() {
  idbAll().then(items => {
    const list = document.getElementById('file-list');
    const filtered = items.filter(i => i.path === currentPath && i.type !== 'template');
    list.innerHTML = '';
    if (currentPath !== '/') {
      const up = document.createElement('div');
      up.className = 'file-card';
      up.innerHTML = `<div class="icon">⬆️</div><div class="name">..</div>`;
      up.onclick = () => {
        currentPath = currentPath.replace(/\/?[^/]+\/?$/, '') || '/';
        document.getElementById('current-path').textContent = currentPath;
        renderFiles();
      };
      list.appendChild(up);
    }
    filtered.forEach(item => {
      const card = document.createElement('div');
      card.className = 'file-card';
      const icon = item.isFolder ? '📁' : '📄';
      card.innerHTML = `<div class="icon">${icon}</div><div class="name">${item.name}</div><div class="meta">${item.storage || 'local'}</div>`;
      card.onclick = () => {
        if (item.isFolder) {
          currentPath = (currentPath === '/' ? '' : currentPath) + '/' + item.name;
          document.getElementById('current-path').textContent = currentPath;
          renderFiles();
        } else {
          downloadItem(item);
        }
      };
      card.oncontextmenu = e => {
        e.preventDefault();
        if (confirm('Delete ' + item.name + '?')) {
          idbDelete(item.id).then(renderFiles);
        }
      };
      list.appendChild(card);
    });
  });
}

function renderTemplates() {
  idbAll().then(items => {
    const list = document.getElementById('template-list');
    const tpls = items.filter(i => i.type === 'template');
    list.innerHTML = '';
    if (tpls.length === 0) {
      list.innerHTML = '<p style="color:#71717a">No templates yet. Upload files and mark as template from context.</p>';
      return;
    }
    tpls.forEach(item => {
      const card = document.createElement('div');
      card.className = 'file-card';
      card.innerHTML = `<div class="icon">📋</div><div class="name">${item.name}</div>`;
      card.onclick = () => downloadItem(item);
      list.appendChild(card);
    });
  });
}

function downloadItem(item) {
  if (!item.data) return;
  const a = document.createElement('a');
  a.href = item.data;
  a.download = item.name;
  a.click();
}

function loadAccountFields() {
  const a = getAccounts();
  document.getElementById('gh-token').value = a.github?.token || '';
  document.getElementById('gh-owner').value = a.github?.owner || '';
  document.getElementById('gh-repo').value = a.github?.repo || '';
  document.getElementById('gd-token').value = a.drive?.token || '';
}

// ---------- GitHub upload ----------
async function uploadToGitHub(file, path) {
  const a = getAccounts().github;
  if (!a?.token || !a.owner || !a.repo) {
    alert('Configure GitHub account first');
    return false;
  }
  const content = await fileToBase64(file);
  const apiPath = (path === '/' ? '' : path.slice(1) + '/') + file.name;
  const url = `https://api.github.com/repos/${a.owner}/${a.repo}/contents/${apiPath}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `token ${a.token}`,
      'Content-Type': 'application/json',
      Accept: 'application/vnd.github.v3+json'
    },
    body: JSON.stringify({
      message: `Upload ${file.name} via CODEVAULT`,
      content: content.split(',')[1]
    })
  });
  return res.ok;
}

function fileToBase64(file) {
  return new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
}

// ---------- Events ----------
document.getElementById('login-btn').onclick = () => {
  const pass = document.getElementById('login-pass').value;
  if (login(pass)) {
    hide(document.getElementById('login-screen'));
    show(document.getElementById('app'));
    openDB().then(() => renderFiles());
  } else {
    document.getElementById('login-error').textContent = 'Wrong password';
  }
};

document.getElementById('logout-btn').onclick = logout;

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.onclick = () => switchView(btn.dataset.view);
});

document.getElementById('upload-btn').onclick = () => {
  document.getElementById('file-input').click();
};

document.getElementById('file-input').onchange = async e => {
  const files = Array.from(e.target.files);
  const target = document.getElementById('storage-target').value;
  for (const file of files) {
    const data = await fileToBase64(file);
    const item = {
      id: crypto.randomUUID(),
      name: file.name,
      path: currentPath,
      isFolder: false,
      storage: target,
      data,
      size: file.size,
      type: 'file',
      created: Date.now()
    };
    await idbPut(item);
    if (target === 'github') {
      const ok = await uploadToGitHub(file, currentPath);
      if (!ok) alert('GitHub upload failed for ' + file.name);
    }
    if (target === 'drive') {
      alert('Google Drive upload requires a backend or full OAuth client. Token saved for future use.');
    }
  }
  renderFiles();
  e.target.value = '';
};

document.getElementById('new-folder-btn').onclick = () => {
  const name = prompt('Folder name');
  if (!name) return;
  idbPut({
    id: crypto.randomUUID(),
    name,
    path: currentPath,
    isFolder: true,
    storage: 'local',
    type: 'folder',
    created: Date.now()
  }).then(renderFiles);
};

document.getElementById('save-gh').onclick = () => {
  const a = getAccounts();
  a.github = {
    token: document.getElementById('gh-token').value.trim(),
    owner: document.getElementById('gh-owner').value.trim(),
    repo: document.getElementById('gh-repo').value.trim()
  };
  saveAccounts(a);
  document.getElementById('gh-status').innerHTML = '<span class="success">Saved</span>';
};

document.getElementById('save-gd').onclick = () => {
  const a = getAccounts();
  a.drive = { token: document.getElementById('gd-token').value.trim() };
  saveAccounts(a);
  document.getElementById('gd-status').innerHTML = '<span class="success">Saved</span>';
};

document.getElementById('change-pass').onclick = () => {
  const email = document.getElementById('verify-email').value.trim().toLowerCase();
  const newPass = document.getElementById('new-pass').value;
  if (email !== OWNER_EMAIL) {
    alert('Email verification failed. Only ' + OWNER_EMAIL + ' can change password.');
    return;
  }
  if (!newPass || newPass.length < 4) {
    alert('Password too short');
    return;
  }
  setPass(newPass);
  alert('Password changed');
  document.getElementById('new-pass').value = '';
  document.getElementById('verify-email').value = '';
};

// ---------- Init ----------
if (isLoggedIn()) {
  hide(document.getElementById('login-screen'));
  show(document.getElementById('app'));
  openDB().then(() => renderFiles());
}
