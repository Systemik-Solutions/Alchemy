import { packager } from '@electron/packager'
import { execFile } from 'node:child_process'
import { access, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)
const root = fileURLToPath(new URL('../', import.meta.url))
const site = path.join(root, 'dist')
const release = path.join(root, 'release')
const { version } = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const electronVersion = createRequire(import.meta.url)('electron/package.json').version
const platform = process.env.ALCHEMY_KIOSK_PLATFORM || process.platform
const arch = process.env.ALCHEMY_KIOSK_ARCH || process.arch
const electronZipDir = process.env.ALCHEMY_ELECTRON_ZIP_DIR
const product = 'Alchemy Kiosk'
const macSigning = {
  identity: '-',
  identityValidation: false,
  preAutoEntitlements: false,
  preEmbedProvisioningProfile: false,
  continueOnError: false,
  optionsForFile: () => ({
    hardenedRuntime: false,
    entitlements: ['com.apple.security.cs.allow-jit'],
    additionalArguments: ['--options', '0'],
  }),
}

await access(path.join(site, 'index.html'))
await access(path.join(site, 'iiif', 'manifest.json'))
await mkdir(release, { recursive: true })
const staging = await mkdtemp(path.join(os.tmpdir(), 'alchemy-kiosk-'))

try {
  const source = path.join(staging, 'app')
  const launcher = path.join(source, 'electron')
  await mkdir(launcher, { recursive: true })
  await Promise.all([
    cp(site, path.join(source, 'dist'), { recursive: true }),
    cp(path.join(root, 'electron', 'main.cjs'), path.join(launcher, 'main.cjs')),
    cp(path.join(root, 'electron', 'local-server.cjs'), path.join(launcher, 'local-server.cjs')),
    writeFile(path.join(source, 'package.json'), JSON.stringify({
      name: 'alchemy-kiosk', productName: product, version, main: 'electron/main.cjs',
    })),
  ])

  const [bundle] = await packager({
    dir: source,
    out: staging,
    name: product,
    appBundleId: 'local.alchemy.kiosk',
    appVersion: version,
    electronVersion,
    platform,
    arch,
    asar: true,
    ...(electronZipDir && { electronZipDir }),
    ...(platform === 'win32' && { win32metadata: { CompanyName: product } }),
    ...(platform === 'darwin' && { osxSign: macSigning }),
  })
  const archive = path.join(staging, `Alchemy-Kiosk-${version}-${platform}-${arch}.zip`)
  if (platform === 'darwin') {
    await run('codesign', ['--verify', '--deep', '--strict', path.join(bundle, `${product}.app`)])
  }
  if (process.platform === 'darwin') {
    await run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', bundle, archive])
  } else if (process.platform === 'win32') {
    await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      'Compress-Archive -LiteralPath $env:ALCHEMY_BUNDLE_DIR -DestinationPath $env:ALCHEMY_BUNDLE_ZIP'], {
      env: { ...process.env, ALCHEMY_BUNDLE_DIR: bundle, ALCHEMY_BUNDLE_ZIP: archive },
    })
  } else {
    await run('zip', ['-qr', archive, path.basename(bundle)], { cwd: path.dirname(bundle) })
  }

  const result = path.join(release, path.basename(archive))
  await cp(archive, result)
  console.log(`Packaged ${result}`)
} finally {
  await rm(staging, { recursive: true, force: true })
}
