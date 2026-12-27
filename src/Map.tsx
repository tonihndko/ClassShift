import { useState } from 'react'
import {
  ArrowUp,
  Check,
  CircleAlert,
  DoorOpen,
  List,
  Map as MapIcon,
  Maximize2,
  Minus,
  Plus,
  Scan,
  UsersRound,
  X,
} from 'lucide-react'
import type { Lesson, Room, Simulation } from './engine'
export type Place = Room & {
  lesson?: Lesson
  blocks: string[]
  state: 'Occupied' | 'Available' | 'Blocked'
}
const layouts: [string, number, number, number, boolean][] = [
  ['AA 101', 56, 36, 190, false],
  ['AA 102', 246, 36, 174, false],
  ['BB 103', 420, 36, 174, false],
  ['BB 104', 594, 36, 190, false],
  ['Computer Lab', 56, 212, 184, true],
  ['BB 200', 240, 212, 144, true],
  ['BB 208', 456, 212, 144, true],
  ['BB 203', 600, 212, 184, true],
]
function Tree({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g
      transform={'translate(' + x + ' ' + y + ') scale(' + r / 30 + ')'}
      fill="#e4eee9"
      stroke="#d3e5dc"
      strokeWidth={1.1}
    >
      <path d="M-26 7Q-36 -5 -23 -15Q-21 -28 -8 -26Q4 -34 13 -24Q29 -25 27 -9Q36 4 24 14Q22 27 9 26Q-4 36 -13 24Q-28 24 -26 7Z" />
      <path
        fill="none"
        d="M-19 -16L0 0L12 -17M-5 -4L-4 -21M-12 -10L-19 -8M0 0L-15 14M-6 6L-19 4M0 0L7 22M4 12L16 14M0 0L21 -3M12 -2L17 -10"
      />
    </g>
  )
}
export function MapView({
  places,
  s,
  onRoom,
  onLift,
  full = false,
  expand,
}: {
  places: Place[]
  s: Simulation
  onRoom: (n: string) => void
  onLift: () => void
  full?: boolean
  expand: () => void
}) {
  const [list, setList] = useState(false),
    [zoom, setZoom] = useState(1),
    [hover, setHover] = useState('')
  const active = places.find((p) => p.name === hover)
  const target = layouts.find((l) => l[0] === hover)
  const drawRoute = !!(active?.path.length && target)
  return (
    <section className={'card mapCard' + (full ? ' full' : '')}>
      <div className="mapTitle">
        <h2>Building map</h2>
        <div className="mapActions">
          <div className="segments">
            <button aria-pressed={!list} onClick={() => setList(false)}>
              <MapIcon />
              Map
            </button>
            <button aria-pressed={list} onClick={() => setList(true)}>
              <List />
              List
            </button>
          </div>
          <button
            className="icon"
            aria-label={full ? 'Close expanded map' : 'Expand map'}
            onClick={expand}
          >
            {full ? <X /> : <Maximize2 />}
          </button>
        </div>
      </div>
      {list ? (
        <div className="routeList">
          {places.map((p) => (
            <button key={p.name} onClick={() => onRoom(p.name)}>
              <b>{p.name}</b>
              <span>
                {p.path.join(' → ') || 'No verified route'}
                {p.blocks.length > 0 ? ' · ' + p.blocks.join(', ') : ''}
              </span>
              <span className={'status ' + p.state}>{p.state}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="canvas">
          <div className="scrollMap">
            <svg
              className="drawing"
              viewBox="0 0 840 365"
              style={{ width: zoom * 100 + '%', height: zoom * 100 + '%' }}
              aria-label="Simulated building. Choose a room to inspect its step-free route."
              role="group"
            >
              <defs>
                <filter id={full ? 'drop2' : 'drop'} x="-15%" y="-20%" width="130%" height="150%">
                  <feDropShadow
                    dx="0"
                    dy="4"
                    stdDeviation="5"
                    floodColor="#253b69"
                    floodOpacity="0.10"
                  />
                </filter>
              </defs>
              <g opacity=".85">
                <Tree x={30} y={95} r={16} />
                <Tree x={11} y={133} r={25} />
                <Tree x={784} y={8} r={17} />
                <Tree x={820} y={28} r={24} />
                <Tree x={816} y={248} r={18} />
                <Tree x={35} y={305} r={19} />
                <Tree x={58} y={335} r={15} />
              </g>
              <g filter={'url(#' + (full ? 'drop2' : 'drop') + ')'}>
                <path
                  d="M56 36H784V322H456V309H384V322H56Z"
                  fill="#fff"
                  stroke="#8493ab"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
              </g>
              <g stroke="#c5cedc" strokeWidth="1.1" fill="none">
                <path d="M58 155H782M58 203H391V309M449 309V203H782" strokeDasharray="4 5" />
                <path d="M384 309H456M384 314H456M384 319H456" strokeWidth="2" />
              </g>
              {layouts.map(([n, x, y, w, lower]) => {
                const p = places.find((p) => p.name === n)!,
                  a = n === hover
                const fill = p.state === 'Blocked' ? '#ffe5df' : p.lesson ? '#e2ebff' : '#d4f5e9'
                const ink = p.state === 'Blocked' ? '#ad382d' : p.lesson ? '#234da9' : '#106d53'
                const door = x + (x < 420 ? w - 42 : 19)
                return (
                  <g
                    key={n}
                    className="roomShape"
                    role="button"
                    tabIndex={0}
                    aria-label={
                      n +
                      ' ' +
                      (p.state === 'Blocked'
                        ? 'Blocked'
                        : p.lesson
                          ? p.lesson.count + ' / ' + p.capacity
                          : p.capacity + ' seats') +
                      ', ' +
                      p.state +
                      ', room details'
                    }
                    onFocus={() => setHover(n)}
                    onBlur={() => setHover('')}
                    onMouseEnter={() => setHover(n)}
                    onMouseLeave={() => setHover('')}
                    onClick={() => onRoom(n)}
                    onKeyDown={(e) => {
                      if (['Enter', ' '].includes(e.key)) {
                        e.preventDefault()
                        onRoom(n)
                      }
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={w}
                      height={110}
                      fill={fill}
                      stroke={a ? ink : '#8596ad'}
                      strokeWidth={a ? 3 : 2.4}
                    />
                    <rect
                      x={x + 5}
                      y={y + 5}
                      width={w - 10}
                      height={100}
                      rx={2}
                      fill="none"
                      stroke={ink}
                      strokeWidth={a ? 1.8 : 1}
                      opacity={a ? 0.9 : 0.13}
                    />
                    <g transform={'translate(' + x + ' ' + (lower ? 322 : 36) + ')'} stroke="#8b9cb2">
                      {[w * 0.15, w * 0.56].map((t) => (
                        <g key={t}>
                          <rect x={t} y="-2.6" width={w * 0.29} height={5.2} fill="white" />
                          <path d={'M' + t + ' 0h' + w * 0.29 + 'm-' + w * 0.145 + ' -2.5v5'} />
                        </g>
                      ))}
                    </g>
                    <g
                      transform={
                        'translate(' +
                        door +
                        ' ' +
                        (lower ? 212 : 146) +
                        ') scale(1 ' +
                        (lower ? -1 : 1) +
                        ')'
                      }
                    >
                      <path d="M0 0H23" stroke="white" strokeWidth="4" />
                      <path
                        d="M0 -1V-23 A23 23 0 0 1 23 0"
                        fill="none"
                        stroke="#96a8c1"
                        strokeWidth="1.1"
                      />
                      <path d="M0 0V-23" stroke="#8193ad" strokeWidth="2" />
                    </g>
                    <text
                      textAnchor="middle"
                      x={x + w / 2}
                      y={y + 50}
                      fontWeight="700"
                      fontSize={n === 'Computer Lab' ? 18 : 19}
                      fill="#1c304e"
                    >
                      {n + ' '}
                    </text>
                    <g
                      transform={
                        'translate(' +
                        (x + w / 2 - (p.state === 'Blocked' ? 38 : p.lesson ? 39 : 43)) +
                        ' ' +
                        (y + 62) +
                        ')'
                      }
                      color={ink}
                    >
                      {p.state === 'Blocked' ? (
                        <CircleAlert size={16} />
                      ) : p.lesson ? (
                        <UsersRound size={16} />
                      ) : (
                        <DoorOpen size={16} />
                      )}
                      <text x={22} y={13} fontSize={14} fontWeight="560" fill={ink}>
                        {p.state === 'Blocked'
                          ? 'Blocked'
                          : p.lesson
                            ? p.lesson.count + ' / ' + p.capacity
                            : p.capacity + ' seats'}
                      </text>
                    </g>
                  </g>
                )
              })}
              <g stroke="#a3afc0" strokeWidth={1.6}>
                <rect x={56} y={146} width={80} height={66} fill="#edf1f6" />
                {Array.from({ length: 9 }, (_, i) => (
                  <path key={i} d={'M' + (66 + i * 7.4) + ' 149v60'} />
                ))}
                <path d="M60 179H133" strokeWidth="4" stroke="white" />
                <path d="M66 179h59l-6 -5m6 5l-6 5" fill="none" stroke="#6a7a90" />
              </g>
              <g
                role="button"
                tabIndex={0}
                aria-label={s.lift ? 'Lift A settings' : 'Outage, Lift A settings'}
                className="roomShape lift"
                onClick={onLift}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onLift()
                  }
                }}
              >
                <rect
                  x={697}
                  y={146}
                  width={87}
                  height={66}
                  fill={s.lift ? '#f2f5fb' : '#ffddd5'}
                  stroke={s.lift ? '#8c9bb2' : '#cd5042'}
                  strokeWidth={2.25}
                />
                <g
                  fill="none"
                  stroke={s.lift ? '#46546c' : '#b73520'}
                  strokeWidth="1.9"
                  transform="translate(728 154)"
                >
                  <rect x="1" y="1" width="23" height="24" rx="4" />
                  <path d="M8 19V7l-3 4m3-4l3 4M17 7v12l-3-4m3 4l3-4" />
                </g>
                <text
                  x={740}
                  y={199}
                  fill={s.lift ? '#364965' : '#b73520'}
                  fontSize={14}
                  fontWeight={650}
                  textAnchor="middle"
                >
                  {s.lift ? 'Lift A' : 'Outage'}
                </text>
              </g>
              <path
                d="M420 303V179H154M420 179H684"
                stroke="#bcc8db"
                strokeDasharray="4 6"
                strokeLinecap="round"
                strokeWidth={2.4}
                fill="none"
              />
              {!drawRoute && (
                <g>
                  <rect x="345" y="163" width="150" height="32" rx={12} fill="white" />
                  <text
                    x={420}
                    y={184}
                    textAnchor="middle"
                    fill="#687993"
                    fontSize={12}
                    fontWeight={650}
                    letterSpacing="2"
                  >
                    CENTRAL HALL
                  </text>
                </g>
              )}
              {drawRoute && (
                <g stroke="#2558eb" fill="none" strokeWidth={4} strokeLinecap="round">
                  <path
                    strokeDasharray="5 7"
                    pointerEvents="none"
                    className="direction"
                    d={
                      'M420 311V179H' +
                      (active.path.includes('Lift A')
                        ? 697
                        : target[1] + (target[1] < 420 ? target[3] - 31 : 30)) +
                      (active.path.includes('Lift A') ? 'V205H630V212' : 'V' + (target[4] ? 212 : 146))
                    }
                  />
                </g>
              )}
              <circle cx={420} cy={298} r={13} fill="#2454e8" />
              <ArrowUp x={411} y={289} size={18} color="white" strokeWidth={2.6} />
              <text x={420} y={343} fill="#34496c" fontWeight={600} fontSize={14} textAnchor="middle">
                Main entrance
              </text>
            </svg>
          </div>
          <div className="zoom">
            <button
              className="icon"
              aria-label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => setZoom(zoom - 0.25)}
            >
              <Minus />
            </button>
            <button className="icon" aria-label="Fit map" onClick={() => setZoom(1)}>
              <Scan />
            </button>
            <button
              className="icon"
              aria-label="Zoom in"
              disabled={zoom >= 2}
              onClick={() => setZoom(zoom + 0.25)}
            >
              <Plus />
            </button>
          </div>
        </div>
      )}
      <div className="mapLegend">
        {['Occupied', 'Available', 'Blocked'].map((x) => (
          <span key={x}>
            <i className={x} />
            {x}
          </span>
        ))}
        <button className={'liftStatus ' + (!s.lift ? 'danger' : '')} onClick={onLift}>
          {s.lift ? <Check /> : <CircleAlert />}Lift A {s.lift ? 'online' : 'offline'}
        </button>
      </div>
    </section>
  )
}
