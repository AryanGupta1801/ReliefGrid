import { MapPin } from 'lucide-react'
import { levels } from '../shared/model'

export function Severity({ level }) {
  return (
    <span className={'severity s' + level}>
      <i />
      {levels[level]}
    </span>
  )
}
export function Stage({ value }) {
  return <span className={'stage ' + value.replaceAll(' ', '')}>{value}</span>
}
export function Pic({ i }) {
  return (
    <span className="pic">
      <img alt="" src={'/images/' + (i.example ? i.kind : 'supply') + '.webp'} />
      {!i.example && <MapPin size={23} />}
    </span>
  )
}
export function Select({ name, value, options, change }) {
  return (
    <select aria-label={name} value={value} onChange={(e) => change(e.target.value)}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  )
}
