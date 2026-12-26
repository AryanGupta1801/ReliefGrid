import { useState, useEffect, useRef, useMemo } from 'react'
import { createElement, Flame, Waves, Mountain, Wind, Warehouse, MapPin as PinNode } from 'lucide'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  MapPin,
  Search,
  Layers,
  Plus,
  Minus,
  Maximize2,
  Minimize2,
  LocateFixed,
  X,
  Check,
  ChevronDown,
} from 'lucide-react'
import { region } from '../shared/model'
import { reduced } from './util'

const symbol = {
  fire: Flame,
  grass: Flame,
  smoke: Wind,
  flood: Waves,
  landslide: Mountain,
  depot: Warehouse,
}
const places = [
  ['Thirthahalli', 13.69, 75.246],
  ['Bhadravathi', 13.85, 75.704, 1],
  ['Tarikere', 13.706, 75.818, 1],
  ['Narasimharajapura', 13.611, 75.512],
  ['Koppa', 13.533, 75.363, 1],
  ['Birur', 13.599, 75.973, 1],
  ['Shivamogga', 13.933, 75.575, 1],
  ['Kemmannagundi', 13.547, 75.753],
  ['Sakrebailu', 13.836, 75.512],
  ['Bhadra Reservoir', 13.66, 75.577, 2],
  ['Bhadra Wildlife Sanctuary', 13.517, 75.625, 3],
  ['Lakkavalli', 13.71, 75.64],
  ['Jagara', 13.444, 75.673],
  ['Muduba', 13.717, 75.429],
  ['Hirebailu', 13.755, 75.352],
  ['Kudluru', 13.659, 75.951],
  ['Kamsagara', 13.51, 75.98],
  ['Harava', 13.487, 75.436],
  ['Jayanti', 13.743, 75.485],
  ['Kudli', 14.004, 75.674],
].map(([title, lat, lng, size]) => ({ title, lat, lng, size }))
const bounds = [
  [13.154376055418524, 75.146484375],
  [14.179186142354176, 76.11328125],
]
const tiles = {
  terrain: 'https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png',
  satellite:
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
}
const zoomFor = (m) => {
  const { x, y } = m.getSize()
  return Math.log2((Math.max(x / (x < 550 ? 0.697 : 0.77), y / 0.965) * 360) / 256)
}
function goHome(m, animate = true) {
  const { x } = m.getSize()
  m.setView(x < 550 ? [13.657, 75.59] : region, zoomFor(m), { animate: animate && !reduced() })
}
function icon(kind, main) {
  const node = document.createElement('span')
  const svg = createElement(symbol[kind] || PinNode)
  const size = kind === 'depot' ? 17 : 20
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  if (['fire', 'grass'].includes(kind)) svg.setAttribute('fill', 'white')
  node.append(svg)
  return L.divIcon({
    className: 'pin ' + kind + (main ? ' featured' : ''),
    iconSize: [36, 36],
    html: node,
  })
}
const safeText = (text) => {
  const el = document.createElement('span')
  el.textContent = text
  return el
}
export default function Terrain({ state, feed, open, highlight, onHover, fly, pick, onPick }) {
  const ref = useRef(),
    mapRef = useRef(),
    search = useRef(),
    pins = useRef({}),
    callbacks = useRef()
  callbacks.current = { open, onHover, onPick }
  const [layers, setLayers] = useState({ Incidents: true, Depots: true, 'NASA FIRMS': true })
  const [layerMenu, setLayerMenu] = useState(false),
    [expanded, setExpanded] = useState(false),
    [base, setBase] = useState('terrain')
  const [query, setQuery] = useState(''),
    [focus, setFocus] = useState(false)
  const incidents = useMemo(() => state.incidents.filter((i) => i.status !== 'Resolved'), [state])
  const depots = useMemo(
    () => state.depots.map((d) => ({ ...d, kind: 'depot', title: d.name + ' depot' })),
    [state],
  )
  const results = [...incidents, ...depots, ...places]
    .filter((i) => (i.title + ' ' + (i.place || '')).toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 6)
  useEffect(() => {
    const m = (mapRef.current = L.map(ref.current, {
      attributionControl: false,
      zoomControl: false,
      zoomSnap: 0,
      scrollWheelZoom: false,
      minZoom: 3,
      maxZoom: 17,
      worldCopyJump: true,
      zoomAnimation: !reduced(),
      markerZoomAnimation: !reduced(),
    }))
    goHome(m, false)
    const ro = new ResizeObserver(() => m.invalidateSize({ animate: false }))
    ro.observe(ref.current)
    m.on('click', (e) => {
      setLayerMenu(false)
      setFocus(false)
      if (pick)
        callbacks.current.onPick({ lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.wrap().lng.toFixed(5) })
    })
    const fn = (e) => {
      if (e.key === 'Escape') {
        setLayerMenu(false)
        setFocus(false)
        setExpanded(false)
      }
      if (
        e.key === '/' &&
        !pick &&
        !document.querySelector('dialog[open]') &&
        !['INPUT', 'TEXTAREA'].includes(e.target.tagName)
      ) {
        e.preventDefault()
        search.current.focus()
      }
    }
    document.addEventListener('keydown', fn)
    return () => {
      ro.disconnect()
      m.off('moveend')
      document.removeEventListener('keydown', fn)
      m.remove()
    }
  }, [])
  useEffect(() => {
    const m = mapRef.current
    const tile = L.tileLayer(tiles[base], { maxZoom: 18, updateWhenIdle: true })
    const raster = L.imageOverlay('/ghats.webp', bounds, { className: 'topography' })
    const group = L.layerGroup()
    for (const p of places) {
      const el = safeText(p.title)
      L.marker(p, {
        icon: L.divIcon({
          className: 'map-label place' + (p.size || 0) + ' label-' + p.title.split(' ')[0],
          html: el,
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: -2000,
      }).addTo(group)
    }
    function refresh() {
      const z = m.getZoom(),
        nativeTerrain = base === 'terrain' && z >= 8.94 && z < 12.7
      if (nativeTerrain && L.latLngBounds(bounds).contains(m.getBounds())) tile.remove()
      else tile.addTo(m)
      if (nativeTerrain) {
        raster.addTo(m)
        group.addTo(m)
      } else {
        raster.remove()
        group.remove()
      }
      if (ref.current) ref.current.dataset.dense = z < 10.3 ? 'no' : 'yes'
    }
    refresh()
    m.on('moveend', refresh)
    return () => {
      m.off('moveend', refresh)
      raster.remove()
      tile.remove()
      group.remove()
    }
  }, [base])
  useEffect(() => {
    const m = mapRef.current,
      group = L.layerGroup().addTo(m)
    pins.current = {}
    if (pick) {
      if (
        Number.isFinite(pick.lat) &&
        Number.isFinite(pick.lng) &&
        Math.abs(pick.lat) <= 90 &&
        Math.abs(pick.lng) <= 180
      ) {
        L.marker(pick, { icon: icon('point') }).addTo(group)
        if (!m.getBounds().contains(pick)) m.panTo(pick)
      }
    } else {
      for (const i of [...(layers.Incidents ? incidents : []), ...(layers.Depots ? depots : [])]) {
        const depot = i.kind === 'depot',
          title = i.title
        const marker = L.marker(i, {
          icon: icon(i.kind, i.level === 0),
          title,
          alt: title,
          zIndexOffset: depot ? 200 : 600,
        }).addTo(group)
        pins.current[i.id] = marker
        marker.getElement().setAttribute('aria-label', title)
        marker.bindTooltip(safeText(title), {
          direction: 'top',
          offset: [0, -23],
          permanent: i.id === 'hill' && m.getSize().x >= 550,
          className: 'pin-title',
        })
        marker.on('click', () => callbacks.current.open(depot ? 'depot' : 'incident', i.id))
        marker
          .on('mouseover', () => callbacks.current.onHover(i.id))
          .on('mouseout', () => callbacks.current.onHover(null))
      }
      if (layers['NASA FIRMS'])
        for (const o of feed?.rows || []) {
          L.circleMarker(o, {
            radius: 5,
            color: '#fff',
            weight: 1.6,
            fillColor: '#ff6b18',
            fillOpacity: 0.95,
            className: 'thermal',
          })
            .bindTooltip('NASA FIRMS · ' + (o.power ?? '—') + ' MW')
            .on('click', () => callbacks.current.open('observation', o.id))
            .addTo(group)
        }
    }
    return () => group.remove()
  }, [layers, incidents, depots, feed, pick])
  useEffect(() => {
    const marker = pins.current[highlight]
    if (!marker || !marker.getElement()) return
    marker.getElement()?.classList.add('hovered')
    if (highlight !== 'hill') marker.openTooltip()
    return () => {
      marker.getElement()?.classList.remove('hovered')
      if (highlight !== 'hill') marker.closeTooltip()
    }
  }, [highlight])
  useEffect(() => {
    const m = mapRef.current
    if (expanded) {
      document.body.classList.add('map-open')
      m.scrollWheelZoom.enable()
    } else m.scrollWheelZoom.disable()
    m.invalidateSize()
    return () => document.body.classList.remove('map-open')
  }, [expanded])
  function flyTo(p, z) {
    const m = mapRef.current
    if (reduced()) m.setView(p, z, { animate: false })
    else m.flyTo(p, z, { duration: 0.85 })
  }
  useEffect(() => {
    if (!fly || pick) return
    setExpanded(false)
    if (fly.all) {
      setLayers((l) => ({ ...l, 'NASA FIRMS': true }))
      mapRef.current.fitBounds(
        [
          [11, 74],
          [16, 78],
        ],
        { padding: [20, 20], animate: !reduced() },
      )
    } else {
      setLayers({ Incidents: true, Depots: true, 'NASA FIRMS': true })
      flyTo(fly, fly.instrument ? 13 : 11.8)
    }
  }, [fly])
  function find(p) {
    setQuery('')
    setFocus(false)
    search.current.blur()
    if (p.id) setLayers((l) => ({ ...l, [p.kind === 'depot' ? 'Depots' : 'Incidents']: true }))
    flyTo(p, 11.8)
  }
  return (
    <section
      className={'map ' + (expanded ? 'expanded ' : '') + (pick ? 'pick ' : '')}
      aria-label={pick ? 'Choose a report location' : 'Response map'}
    >
      <div ref={ref} className="map-canvas" />
      {!pick && (
        <>
          <div
            className="map-search floating"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
            }}
          >
            <Search size={18} />
            <input
              aria-label="Search map"
              ref={search}
              placeholder="Search map"
              value={query}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results.length) find(results[0])
              }}
              onFocus={() => {
                setFocus(true)
                setLayerMenu(false)
              }}
              onChange={(e) => {
                setFocus(true)
                setQuery(e.target.value)
              }}
            />
            {query ? (
              <button
                aria-label="Clear search"
                onClick={() => {
                  setQuery('')
                  search.current.focus()
                }}
              >
                <X size={15} />
              </button>
            ) : (
              <kbd>/</kbd>
            )}
            {focus && (
              <aside className="menu">
                {results.length ? (
                  results.map((p) => (
                    <button key={p.title + (p.id || '')} onClick={() => find(p)}>
                      <MapPin size={16} />
                      {p.title}
                    </button>
                  ))
                ) : (
                  <small>No matching places or reports</small>
                )}
              </aside>
            )}
          </div>
          <div className="map-tools">
            <button
              className="floating"
              aria-expanded={layerMenu}
              aria-label="Map layers"
              onClick={() => setLayerMenu(!layerMenu)}
            >
              <Layers size={18} />
              <span>Layers</span>
              <ChevronDown size={14} />
            </button>
            <button
              className="floating square"
              aria-label={expanded ? 'Collapse map' : 'Expand map'}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <Minimize2 /> : <Maximize2 />}
            </button>
            {layerMenu && (
              <aside className="menu">
                <strong>Base map</strong>
                {['terrain', 'satellite'].map((k) => (
                  <button key={k} onClick={() => setBase(k)}>
                    {k === 'terrain' ? 'Terrain' : 'Satellite'}
                    {base === k && <Check size={15} />}
                  </button>
                ))}
                <strong>Show on map</strong>
                {Object.keys(layers).map((k) => (
                  <button
                    key={k}
                    role="checkbox"
                    aria-checked={layers[k]}
                    onClick={() => setLayers({ ...layers, [k]: !layers[k] })}
                  >
                    {k}
                    {layers[k] && <Check size={15} />}
                  </button>
                ))}
              </aside>
            )}
          </div>
          <div className="legend floating">
            {Object.keys(layers).map((k, i) => (
              <button
                key={k}
                aria-pressed={layers[k]}
                onClick={() => setLayers({ ...layers, [k]: !layers[k] })}
              >
                <i className={'dot layer' + i} />
                {k}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="zooms">
        <button
          className="floating square"
          aria-label="Reset map view"
          onClick={() => goHome(mapRef.current)}
        >
          <LocateFixed />
        </button>
        <div className="floating">
          <button className="square" aria-label="Zoom in" onClick={() => mapRef.current.zoomIn()}>
            <Plus />
          </button>
          <button className="square" aria-label="Zoom out" onClick={() => mapRef.current.zoomOut()}>
            <Minus />
          </button>
        </div>
      </div>
      <div className="credit">
        {base === 'terrain' ? (
          <>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap
            </a>{' '}
            · OpenFreeMap · Mapzen · CARTO
          </>
        ) : (
          <>Imagery © Esri, Maxar, Earthstar Geographics</>
        )}
      </div>
    </section>
  )
}
