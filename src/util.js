export const formatTime = (at) =>
  new Date(at).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }) + ' IST'
export const utc = (at) => new Date(at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
export function age(at) {
  const m = Math.floor((Date.now() - at) / 60000)
  if (m < 1) return 'Just now'
  return m < 60 ? m + 'm ago' : m < 1440 ? Math.floor(m / 60) + 'h ago' : Math.floor(m / 1440) + 'd ago'
}
export const coords = ({ lat, lng }) => lat.toFixed(4) + '°, ' + lng.toFixed(4) + '°'
export const total = (arr, key) => arr.reduce((sum, a) => sum + a[key], 0)
export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export async function api(query = '', command) {
  if (import.meta.env.MODE === 'standalone') return (await import('./standalone')).run(query, command)
  const result = await fetch(
    '/api/desk' + query,
    command
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(command),
        }
      : {},
  )
  const data = await result.json()
  if (!result.ok) throw Object.assign(Error(data.error), { code: result.status })
  return data
}
export function download(rows, name) {
  if (!rows.length) return
  const keys = Object.keys(rows[0])
  const cell = (v) => {
    const s = String(v ?? '')
    return (
      '"' + (/^[=+@\-\t\r]/.test(s) && typeof v !== 'number' ? "'" : '') + s.replaceAll('"', '""') + '"'
    )
  }
  const csv = [keys, ...rows.map((row) => keys.map((k) => row[k]))]
    .map((row) => row.map(cell).join(','))
    .join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'ReliefGrid-' + name + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}
