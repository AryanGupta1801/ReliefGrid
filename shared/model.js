export const kinds = {
  fire: 'Forest fire',
  flood: 'Flood',
  landslide: 'Landslide',
  grass: 'Grass fire',
  smoke: 'Smoke',
}
export const levels = ['Critical', 'High', 'Moderate', 'Low']
export const open = (r) => !['Cancelled', 'Delivered'].includes(r.stage)
export function distance(a, b) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}
export function allocation(depots, incident, count) {
  let left = count
  const plan = []
  for (const d of depots.map((d) => ({ ...d, km: distance(incident, d) })).sort((a, b) => a.km - b.km)) {
    const qty = Math.min(left, d.stock)
    if (qty > 0) plan.push({ depot: d.id, qty, km: d.km, stage: 'Reserved' })
    left -= qty
  }
  return { plan, left }
}
export const point = ({ lng, lat }) => ({ type: 'Point', coordinates: [lng, lat] })
export const validCoords = ({ lat, lng }) =>
  Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180
export const period = (incident, hours) => [incident.at - hours * 3600000, incident.at + hours * 3600000]
export const region = [13.666, 75.612]
export function near(rows, incident, km, hours) {
  const [from, to] = period(incident, hours)
  return rows
    .filter((o) => o.at >= from && o.at <= to)
    .map((o) => ({ ...o, km: distance(o, incident) }))
    .filter((o) => o.km <= km)
    .sort((a, b) => a.km - b.km)
}
