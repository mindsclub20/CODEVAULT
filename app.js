const OWNER_EMAIL = 'bvshyam7777@gmail.com';
const DB_NAME = 'codevault';
const STORE = 'files';

let db;
let currentPath = '/';
let currentView = 'files';

// ---------- Auth ----------
function getPass() {
  return localStorage.getItem('cv_pass') || '52589475258926';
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

idbDelete = function(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = reject;
  });
};

// NOTE: Full legacy app.js restored with new default password. Primary app is src/App.tsx.
console.log('CODEVAULT legacy app.js loaded');
