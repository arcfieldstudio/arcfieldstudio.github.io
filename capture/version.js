const en = document.documentElement.lang === 'en'
const current = Number(new URLSearchParams(location.search).get('installed'))
const output = document.getElementById('version')
fetch('/capture/version.json', { cache: 'no-store' }).then(response => {
  if (!response.ok) throw Error()
  return response.json()
}).then(({versionCode, versionName}) => {
  if (!Number.isSafeInteger(versionCode) || versionCode < 1 || !/^\d+\.\d+\.\d+$/.test(versionName)) throw Error()
  const status = !Number.isSafeInteger(current) || current < 1
    ? (en ? 'Preview' : 'Vorschau')
    : current < versionCode ? (en ? 'Newer build available' : 'Neuerer Build vorhanden')
    : current === versionCode ? (en ? 'Up to date' : 'Auf dem neuesten Stand')
    : (en ? 'Your build is newer' : 'Dein Build ist neuer')
  output.textContent = status + ' · Studio ' + versionName
}).catch(() => {
  output.textContent = en ? 'Version check unavailable' : 'Versionsprüfung nicht verfügbar'
})
