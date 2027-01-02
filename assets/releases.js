// Keep the static links until a release is available on Pages.
async function updateRelease(row) {
  const app = row.dataset.release
  const apk = row.querySelector('a[download]')
  const manifest = await fetch('/'+app+'/version.json', {cache:'no-cache'})
  if (!manifest.ok) return
  const {versionName:v,sha256} = await manifest.json()
  if (!/^\d+(?:\.\d+){1,3}$/.test(v) || !/^[a-f0-9]{64}$/i.test(sha256)) return
  const version = row.querySelector('[data-v]')
  if (v === version.textContent) return
  const url = apk.pathname.replace(/-[\d.]+\.apk$/, '-'+v+'.apk')
  const response = await fetch(url, {method:'HEAD'})
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) return
  const hash = row.querySelector('[data-hash]')
  if (hash) {
    const file = await fetch(url+'.sha256')
    if (!file.ok || !(await file.text()).toLowerCase().includes(sha256.toLowerCase())) return
    hash.href = url+'.sha256'
    const bytes = Number(response.headers.get('content-length'))
    row.querySelector('[data-size]').textContent = bytes ? (bytes/1048576).toFixed(1)+' MB' : 'APK'
  }
  apk.href = url
  version.textContent = v
}
document.querySelectorAll('.af-product[data-release]:not([data-release=""])').forEach(row =>
  updateRelease(row).catch(() => {}))
