/** Multi-vault auth — each password is a separate account (isolated storage). */

export const OWNER_EMAIL = 'bvshyam7777@gmail.com'

export const VAULT_PASSWORDS: Record<string, { id: string; name: string }> = {
  '52589475258926': { id: 'main', name: 'Main' },
  maxweb: { id: 'maxweb', name: 'MaxWeb' },
}

export const DEFAULT_VAULT_ID = 'main'

export function vaultAccountsKey(vaultId: string) {
  return `cv_${vaultId}_accounts`
}
export function vaultItemsKey(vaultId: string) {
  return `cv_${vaultId}_items`
}
export function vaultPassKey(vaultId: string) {
  return `cv_${vaultId}_pass`
}

export function resolveVaultByPassword(
  password: string
): { id: string; name: string } | null {
  const trimmed = password.trim()
  if (VAULT_PASSWORDS[trimmed]) return VAULT_PASSWORDS[trimmed]
  for (const [defaultPass, vault] of Object.entries(VAULT_PASSWORDS)) {
    const custom = localStorage.getItem(vaultPassKey(vault.id))
    if (custom && custom === trimmed) return vault
    if (!custom && trimmed === defaultPass) return vault
  }
  return null
}

export function getCurrentVaultId(): string {
  return sessionStorage.getItem('cv_vault') || DEFAULT_VAULT_ID
}

export function getCurrentVaultName(): string {
  const id = getCurrentVaultId()
  const found = Object.values(VAULT_PASSWORDS).find((v) => v.id === id)
  return found?.name || id
}

export function isLoggedIn() {
  return sessionStorage.getItem('cv_auth') === '1' && !!sessionStorage.getItem('cv_vault')
}

export function setLoggedIn(v: boolean, vaultId?: string) {
  if (v && vaultId) {
    sessionStorage.setItem('cv_auth', '1')
    sessionStorage.setItem('cv_vault', vaultId)
  } else {
    sessionStorage.removeItem('cv_auth')
    sessionStorage.removeItem('cv_vault')
  }
}

export function setVaultPassword(vaultId: string, p: string) {
  localStorage.setItem(vaultPassKey(vaultId), p)
}
