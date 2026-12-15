# CODEVAULT

Personal Google Drive-style file manager.

## Features
- Single-user login (default password: `codevault`)
- Password change only with email verification: `bvshyam7777@gmail.com`
- Local storage via IndexedDB
- Upload to GitHub (configure PAT + repo in Accounts)
- Google Drive token storage (full upload needs OAuth client)
- Folders, file browser, templates section

## Setup
1. Open `index.html` or deploy the repo (GitHub Pages / Vercel / Netlify)
2. Login with default password `codevault`
3. Go to **Accounts** → add GitHub Personal Access Token (repo scope) + owner/repo
4. Upload files and choose storage target

## Security note
This is a client-side app. Tokens are stored in localStorage. For production use a proper backend.