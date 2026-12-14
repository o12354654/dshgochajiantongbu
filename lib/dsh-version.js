// Find the running DSH desktop version. The plugin runs inside DSH's Electron
// process, where process.execPath is the Harness exe and `resources/app.asar`
// is a virtual directory readable through fs. This returns the same version
// that `engines.dsh` is compared against, e.g. "0.2.2-rc.5".
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const APP_PKG = join('resources', 'app.asar', 'package.json')
let cached

function fromPackage(path) {
  try {
    const json = JSON.parse(readFileSync(path, 'utf8'))
    if (json && typeof json.version === 'string' && /dsh/i.test(json.name || '')) return json.version
  } catch {}
  return ''
}

export function detectDshVersion() {
  if (cached !== undefined) return cached
  const candidates = []

  // DSH_INSTALL_DIR points inside app.asar; walk up to the app root.
  const installDir = process.env.DSH_INSTALL_DIR
  if (installDir) {
    let dir = resolve(installDir)
    for (let i = 0; i < 8; i++) {
      candidates.push(join(dir, APP_PKG))
      const parent = dirname(dir)
      if (parent === dir) break
      dir = parent
    }
  }

  // In the Electron process execPath is the Harness exe; its folder is the root.
  if (process.execPath) candidates.push(join(dirname(process.execPath), APP_PKG))

  let found = ''
  for (const path of candidates) {
    found = fromPackage(path)
    if (found) break
  }
  cached = found
  return cached
}
