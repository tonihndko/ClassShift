import React, { useState, useRef, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import {
  LayoutDashboard,
  CalendarDays,
  History,
  RotateCcw,
  CircleHelp,
  X,
  AlertTriangle,
  Check,
  CheckCircle2,
  ArrowRight,
  ChevronRight,
  ArrowLeft,
  Users,
  Search,
  SlidersHorizontal,
  CircleAlert,
  Copy,
  Printer,
  Download,
  ArrowUpDown,
  Route,
  DoorOpen,
  Accessibility,
  BookOpen,
  Clock,
  Info,
  ChevronDown,
  BadgeCheck,
  CirclePlay,
  MapPin,
} from 'lucide-react'
import raw from '../data/ITS-Wednesday-Schedule.csv?raw'
import {
  parseData,
  inspect,
  reasons,
  bottleneck,
  valid,
  fresh,
  times,
  extraName,
  type Simulation,
  type Building,
  type Result,
  type Lesson,
  type Assignment,
} from './engine'
import DecisionWorker from './worker?worker&inline'
import { MapView, type Place } from './Map'
import './style.css'

const source =
  'https://www.its.ac.id/tmi/wp-content/uploads/sites/51/2024/10/Jadwal-Perkuliahan-DTMI-Semester-Gasal-2024-2025.pdf#page=2'
const pageNames = ['Overview', 'Schedule', 'Activity log']
const icons = [LayoutDashboard, CalendarDays, History]
const duration = (l: Lesson) => l.start + '–' + l.end
const total = (ls: Lesson[]) => ls.reduce((sum, l) => sum + l.count, 0)
function Logo() {
  return (
    <span className="brand">
      <svg viewBox="0 0 36 36" width="35" height="35" fill="none" aria-hidden="true">
        <path d="M2 10L18 1.5L34 10L18 18.5Z" fill="#2e60f4" />
        <path d="M2 17.8L8.1 14.5L18 19.9L27.9 14.5L34 17.8L18 26.5Z" fill="#1947cf" />
        <path d="M2 25.7L8.1 22.4L18 27.8L27.9 22.4L34 25.7L18 34.5Z" fill="#51cdb1" />
      </svg>
      ClassShift
    </span>
  )
}
function Modal({
  title,
  close,
  children,
  wide = false,
  back,
}: {
  title: string
  close: () => void
  children: React.ReactNode
  wide?: boolean
  back?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'expanded' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialogContent">
        {!wide && (
          <div className="dialogTop">
            {back && (
              <button className="icon" aria-label="Go back" onClick={back}>
                <ArrowLeft />
              </button>
            )}
            <h2>{title}</h2>
            <button className="icon" aria-label="Close" onClick={close}>
              <X />
            </button>
          </div>
        )}
        <div className={wide ? '' : 'body'}>{children}</div>
      </div>
    </dialog>
  )
}
function Switch({
  checked,
  label,
  sub,
  change,
}: {
  checked: boolean
  label: string
  sub: string
  change: (v: boolean) => void
}) {
  return (
    <button
      className="switch"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => change(!checked)}
    >
      <span>
        <b>{label}</b>
        <small>{sub}</small>
      </span>
      <span className="track" />
    </button>
  )
}
function CopyText({ text, label }: { text: string; label: string }) {
  const [message, setMessage] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => setMessage(''), [text])
  return (
    <>
      <textarea ref={input} readOnly aria-label={label + ' text'} value={text} rows={6} />
      <button
        className="secondary stretch"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            setMessage('Copied to clipboard.')
          } catch {
            input.current?.focus()
            input.current?.select()
            setMessage('Text selected. Copy it with your device’s copy command.')
          }
        }}
      >
        <Copy />
        {label}
      </button>
      <small role="status">{message}</small>
    </>
  )
}
function Dashboard({ data }: { data: Building[] }) {
  const [b, setB] = useState(data[0]),
    [s, setS] = useState(fresh)
  const [page, setPage] = useState(0),
    [drawer, open] = useState(''),
    [expanded, expand] = useState(false)
  const [draft, edit] = useState(s),
    [selected, select] = useState('')
  const [result, setResult] = useState<Result>(),
    [idx, setIdx] = useState(0),
    [confirmed, confirm] = useState<string[]>([]),
    [approved, approve] = useState(false)
  const [trial, setTrial] = useState('24'),
    [tested, setTested] = useState<number>(),
    [notice, setNotice] = useState(0)
  const [activity, log] = useState<string[]>([]),
    [query, search] = useState(''),
    [filter, setFilter] = useState('All rooms'),
    [sort, setSort] = useState('')
  const [busy, setBusy] = useState(false),
    [failed, fail] = useState(false)
  const rev = useRef(0),
    worker = useRef<Worker | null>(null),
    timeout = useRef(0)
  const record = (msg: string, time = b.start) => log((a) => ['Wednesday ' + time + '|' + msg, ...a])
  const plan = result?.plans[idx]
  const rooms = useMemo(() => inspect(b, s), [b, s])
  const places: Place[] = rooms.map((r) => {
    const lesson = approved
      ? plan?.all.find((a) => a.to === r.name)?.lesson
      : b.lessons.find((l) => l.from === r.name)
    const blocks = lesson ? reasons(lesson, r) : [...r.issues]
    if (!lesson && !blocks.length && b.lessons.length && !b.lessons.some((l) => l.end <= r.until))
      blocks.push('Closes too early')
    return { ...r, lesson, blocks, state: blocks.length ? 'Blocked' : lesson ? 'Occupied' : 'Available' }
  })
  const affected = places.filter((p) => p.lesson && p.blocks.length)
  const selectedRoom = places.find((p) => p.name === selected)
  const entries = ['Occupied', 'Available', 'Blocked'].map((state) => ({
    state,
    n: places.filter((p) => p.state === state).length,
  }))
  const changed = JSON.stringify(s) !== JSON.stringify(fresh())
  const details = (n: string) => {
    edit(structuredClone(s))
    select(n)
    open('Room details')
  }
  const report = () => {
    edit(structuredClone(s))
    open('Report disruption')
  }
  const clearFilters = () => {
    setFilter('All rooms')
    search('')
    setSort('')
  }
  function cancel() {
    rev.current++
    window.clearTimeout(timeout.current)
    worker.current?.terminate()
    worker.current = null
    setBusy(false)
  }
  function close() {
    if (busy) cancel()
    open('')
  }
  function invalidate() {
    cancel()
    setResult(undefined)
    setIdx(0)
    confirm([])
    approve(false)
    setTested(undefined)
    setTrial('24')
    setNotice(0)
    fail(false)
  }
  function changeSession(next: Building) {
    if (next === b) return
    invalidate()
    setB(next)
    clearFilters()
    record('Session selected. Access settings retained.', next.start)
  }
  function reset() {
    invalidate()
    setS(fresh())
    setB(data[0])
    clearFilters()
    log([])
    setPage(0)
    open('')
    expand(false)
  }
  function apply() {
    if (JSON.stringify(s) === JSON.stringify(draft)) {
      close()
      return
    }
    const changes = Object.keys(s.rooms).filter(
      (n) => JSON.stringify(s.rooms[n]) !== JSON.stringify(draft.rooms[n]),
    )
    const summary = [
      s.lift !== draft.lift ? 'Lift A ' + (draft.lift ? 'restored' : 'out of service') : '',
      s.ramp !== draft.ramp ? 'Backup ramp ' + (draft.ramp ? 'enabled' : 'disabled') : '',
      changes.length ? 'Room settings updated for ' + changes.join(', ') : '',
    ]
      .filter(Boolean)
      .join('. ')
    invalidate()
    setS(draft)
    open('')
    expand(false)
    setPage(0)
    clearFilters()
    record(summary + '.' + (approved ? ' Previous approval cleared.' : ''))
    window.scrollTo(0, 0)
  }
  function run(test?: number) {
    cancel()
    const revision = rev.current
    fail(false)
    setBusy(true)
    open('Relocation plan')
    if (!test) {
      setResult(undefined)
      setIdx(0)
      confirm([])
      setTested(undefined)
    }
    const stop = () => {
      if (rev.current === revision) {
        cancel()
        fail(true)
      }
    }
    try {
      const w = new DecisionWorker()
      worker.current = w
      timeout.current = window.setTimeout(stop, 3000)
      w.onerror = stop
      w.onmessage = ({ data }) => {
        if (rev.current !== revision || data.revision !== revision) return
        const out: Result = data.result
        if (!out || out.plans.some((p) => !valid(b, s, p))) {
          stop()
          return
        }
        cancel()
        setResult(out)
        setTested(test)
        record(
          test
            ? 'Tested a ' + test + '-seat room. ' + (out.trial ? 'Feasible.' : 'No match.')
            : out.status === 'ok'
              ? 'Found a plan with ' + out.plans[0].moves.length + ' moves.'
              : out.status === 'short'
                ? 'Additional room required. Minimum capacity ' + out.minimum + '.'
                : out.status === 'verify'
                  ? 'Verification needed.'
                  : 'No plan found with one additional room.',
        )
      }
      w.postMessage({ revision, b, s, trial: test })
    } catch {
      stop()
    }
  }
  const label = approved ? 'View notices' : result ? 'View relocation plan' : 'Find replacement rooms'
  const solveAction = () => (approved ? open('Class notices') : result ? open('Relocation plan') : run())
  const route = (n: string) =>
    rooms.find((p) => p.name === n)?.path.join(' → ') || 'No verified step-free route'
  const shortage =
    result?.status === 'short' || result?.status === 'impossible'
      ? bottleneck(b.lessons, rooms)
      : undefined
  const explanation = shortage && (
    <details>
      <summary>Why the schedule does not fit</summary>
      <p>
        {shortage.group.length === 1
          ? 'One class has no suitable room.'
          : shortage.group.length +
            ' classes start together and share only ' +
            shortage.choices.length +
            ' suitable ' +
            (shortage.choices.length === 1 ? 'room.' : 'rooms.')}
      </p>
      <p>
        <b>Classes</b> · {shortage.group.map((l) => l.title + ' (' + l.count + ')').join(', ')}
      </p>
      <p>
        <b>Eligible rooms</b> · {shortage.choices.join(', ') || 'None'}
      </p>
      <p>
        Each class must stay together in one room for its full duration. Open the room checks below to
        see which constraints rule out each option.
      </p>
    </details>
  )
  const request = result?.example?.moves.find((a) => a.to === extraName)?.lesson
  const requestText = request
    ? 'Simulation only. Please confirm a step-free room for ' +
      request.title +
      ' (' +
      request.code +
      '), Wednesday ' +
      duration(request) +
      ', with at least ' +
      result?.minimum +
      ' seats, a working projector and teaching permission. Please confirm availability before any move.'
    : ''
  const summary = plan
    ? [
        'ClassShift — Wednesday ' + b.start,
        'Simulation only · ' + (approved ? 'Approved' : 'Draft'),
        ...plan.moves.map(
          (a) =>
            a.lesson.title +
            ' (' +
            a.lesson.code +
            '), ' +
            duration(a.lesson) +
            ': ' +
            a.lesson.from +
            ' → ' +
            a.to +
            ' (' +
            a.lesson.count +
            ' students). ' +
            route(a.to),
        ),
      ].join('\n')
    : ''
  const printable = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([summary], { type: 'text/plain' }))
    a.download = 'ClassShift-' + b.start.slice(0, 2) + '-plan.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 500)
  }
  const tools = (
    <div className="row tools">
      <button className="secondary" onClick={printable}>
        <Download />
        Save summary
      </button>
      <button className="secondary" onClick={() => window.print()}>
        <Printer />
        Print
      </button>
    </div>
  )
  function moves(items: Assignment[], review = false) {
    return items
      .slice()
      .sort(
        (a, b) =>
          Number(b.to === extraName || !bld.has(b.to)) - Number(a.to === extraName || !bld.has(a.to)),
      )
      .map(({ lesson: l, to }) => (
        <article key={l.id} className="move">
          <b>{l.title}</b>
          <small>
            {l.code} · {duration(l)} · {l.count} students
          </small>
          <div className="shift">
            {l.from}
            <ArrowRight />
            <strong>{to}</strong>
            <small>{to === extraName ? 'Hypothetical' : b.caps[to] + ' seats'}</small>
          </div>
          {to !== extraName && (
            <p className="fine">
              <Route />
              {route(to)}
            </p>
          )}
          {review &&
            [
              'Room is available for the full class',
              'Step-free route confirmed',
              'Projector and teaching permission confirmed',
            ].map((text, j) => {
              const key = l.id + j
              return (
                <label key={key} className="checkbox">
                  <input
                    type="checkbox"
                    checked={confirmed.includes(key)}
                    onChange={(e) =>
                      confirm((c) => (e.target.checked ? [...c, key] : c.filter((x) => x !== key)))
                    }
                  />
                  {text}
                </label>
              )
            })}
        </article>
      ))
  }
  const bld = new Set(b.lessons.map((l) => l.from))
  const candidates = (l: Lesson) => (
    <details key={l.id}>
      <summary>Room checks for {l.title}</summary>
      {rooms.map((r) => {
        const excluded = reasons(l, r)
        return (
          <div className="pair" key={r.name}>
            <b>{r.name}</b>
            <span>
              {excluded.join(' · ') || (bld.has(r.name) ? 'Suitable if vacated' : 'Suitable')}
              <small>
                {r.capacity} seats · {r.path.length ? 'Step-free' : 'No verified route'} · Permission{' '}
                {s.rooms[r.name].permission.toLowerCase()} · Projector{' '}
                {s.rooms[r.name].projector.toLowerCase()}
              </small>
            </span>
          </div>
        )
      })}
    </details>
  )
  const visible = places.filter(
    (p) =>
      (filter === 'All rooms' || p.state === filter) &&
      [p.name, p.lesson?.code, p.lesson?.title]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  )
  if (sort) visible.sort((a, b) => (sort === 'up' ? 1 : -1) * (a.capacity - b.capacity))
  const mapProps = { places, s, onRoom: details, onLift: report, expand: () => expand(!expanded) }
  const navigate = (i: number) => {
    setPage(i)
    clearFilters()
    window.scrollTo(0, 0)
  }
  const nav = (
    <nav>
      {pageNames.map((x, i) => {
        const Icon = icons[i]
        return (
          <button key={x} aria-current={i === page ? 'page' : undefined} onClick={() => navigate(i)}>
            <Icon />
            {x}
          </button>
        )
      })}
    </nav>
  )
  const heading = page === 0 ? 'Campus overview' : page === 1 ? 'Room schedule' : 'Activity log'
  useEffect(() => {
    document.title = heading + ' — ClassShift'
  }, [heading])
  return (
    <>
      <header>
        <div className="wrap top">
          <button aria-label="ClassShift home" onClick={() => navigate(0)}>
            <Logo />
          </button>
          {nav}
          <div className="topActions">
            <button className="demo" title="Simulation mode" onClick={() => open('Simulation guide')}>
              <CirclePlay />
              Simulation mode
            </button>
            <span className="sep" />
            <button
              className="icon"
              title="Reset simulation"
              aria-label="Reset simulation"
              onClick={() => open('Reset simulation')}
            >
              <RotateCcw />
            </button>
            <button
              className="icon"
              title="Help"
              aria-label="Help"
              onClick={() => open('Simulation guide')}
            >
              <CircleHelp />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>{heading}</h1>
            <p>
              {page === 2
                ? 'Historical schedule. Simulated access conditions.'
                : 'Historical schedule. Simulated access conditions.'}
            </p>
          </div>
          {page !== 2 && (
            <div className="selector">
              <span>
                <CalendarDays />
                Wednesday
              </span>
              <div className="segments">
                {times.map((t, i) => (
                  <button key={t} aria-pressed={b.start === t} onClick={() => changeSession(data[i])}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="sr" role="status">
          {b.start} session. {affected.length} affected classes. {approved ? 'Plan approved.' : ''}
        </div>
        {page === 0 && (
          <div className="grid">
            <MapView {...mapProps} />
            <section className="card summaryCard">
              <div className="summaryTitle">
                <h2>Session summary</h2>
                <button
                  className="icon"
                  aria-label="About this session"
                  onClick={() => open('Simulation guide')}
                >
                  <Info />
                </button>
              </div>
              <div className="graph">
                <div
                  className="ring"
                  style={{
                    background:
                      'conic-gradient(var(--blue) 0 ' +
                      entries[0].n * 12.5 +
                      '%, #42c9a6 0 ' +
                      (8 - entries[2].n) * 12.5 +
                      '%, #ef7867 0)',
                  }}
                >
                  <div>
                    <strong>{places.length}</strong>
                    <span>Rooms</span>
                  </div>
                </div>
                <div className="stats">
                  {entries.map((x) => (
                    <div key={x.state}>
                      <i className={x.state} />
                      {x.state}
                      <b>{x.n}</b>
                    </div>
                  ))}
                </div>
              </div>
              <div className="totals">
                <div>
                  <BookOpen />
                  <span>Classes</span>
                  <b>{b.lessons.length}</b>
                </div>
                <div>
                  <Users />
                  <span>Students</span>
                  <b>{total(b.lessons)}</b>
                </div>
              </div>
              <div className={'health ' + (affected.length ? 'warning' : '')} role="status">
                {affected.length ? <CircleAlert /> : <CheckCircle2 />}
                <div>
                  <strong>
                    {approved
                      ? 'Plan approved'
                      : affected.length
                        ? affected.length +
                          ' ' +
                          (affected.length === 1 ? 'class needs' : 'classes need') +
                          ' attention'
                        : entries[2].n
                          ? 'No classes affected'
                          : !s.lift
                            ? 'Backup route active'
                            : 'All rooms accessible'}
                  </strong>
                  <small>
                    {approved
                      ? 'Room changes applied in this simulation.'
                      : affected.length
                        ? affected.map((p) => p.name + ' · ' + p.blocks[0]).join(', ')
                        : entries[2].n
                          ? 'All scheduled classes have verified rooms.'
                          : 'Step-free access verified for all 8 rooms.'}
                  </small>
                </div>
              </div>
              <div className="summaryButtons">
                {affected.length || approved ? (
                  <>
                    <button className="primary stretch" onClick={solveAction}>
                      {label}
                      <ArrowRight />
                    </button>
                    <button
                      className="secondary edit"
                      aria-label="Edit disruption"
                      title="Edit disruption"
                      onClick={report}
                    >
                      <SlidersHorizontal />
                    </button>
                  </>
                ) : (
                  <button className="primary stretch" onClick={report}>
                    <AlertTriangle />
                    {changed ? 'Edit disruption' : 'Report disruption'}
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
        {page === 2 ? (
          <section className="card activity">
            {activity.length ? (
              activity.map((line, i) => (
                <div key={i} className="event">
                  <Clock />
                  <b>{line.split('|')[0]}</b>
                  <span>{line.split('|')[1]}</span>
                </div>
              ))
            ) : (
              <div className="empty">
                <History />
                <h2>No activity yet</h2>
                <p>Session changes, access updates and decisions will appear here.</p>
                <button className="secondary" onClick={() => navigate(0)}>
                  Go to overview
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className="card tableCard">
            <div className="tableHead">
              <div className="tableLabel">
                <h2>{page === 1 ? 'Wednesday' : 'Room schedule'}</h2>
                <span>
                  {visible.length} {visible.length === 1 ? 'room' : 'rooms'}
                </span>
              </div>
              <div className="filters">
                <label className="search">
                  <Search />
                  <input
                    type="search"
                    placeholder="Search rooms or classes"
                    aria-label="Search rooms or classes"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <label className="filter">
                  <SlidersHorizontal />
                  <select
                    aria-label="Filter rooms"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    {['All rooms', 'Occupied', 'Available', 'Blocked'].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
              </div>
            </div>
            {page === 1 && (
              <div className="scheduleActions">
                <button className="secondary" onClick={report}>
                  <AlertTriangle />
                  Edit disruptions
                </button>
                {(!!affected.length || approved) && (
                  <button className="primary" onClick={solveAction}>
                    {label}
                  </button>
                )}
              </div>
            )}
            <div className="tableScroll">
              <table>
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Class</th>
                    <th>Time</th>
                    <th>
                      <button
                        onClick={() => setSort(sort === 'up' ? 'down' : 'up')}
                        aria-label="Sort by capacity"
                      >
                        Capacity <ArrowUpDown />
                      </button>
                    </th>
                    <th>Status</th>
                    <th aria-label="Details" />
                  </tr>
                </thead>
                <tbody>
                  {visible.map((p) => (
                    <tr key={p.name} onClick={() => details(p.name)}>
                      <td>
                        <button className="roomButton" aria-label={p.name + ' room details'}>
                          <DoorOpen />
                          {p.name}
                        </button>
                      </td>
                      <td>
                        {p.lesson ? (
                          <>
                            <span className="course">{p.lesson.title}</span>
                            <small>{p.lesson.code}</small>
                          </>
                        ) : (
                          <span className="dim">No class scheduled</span>
                        )}
                      </td>
                      <td>{p.lesson ? duration(p.lesson) : '—'}</td>
                      <td>
                        <div className="capacity">
                          <span>
                            {p.lesson?.count || 0} <span className="dim">/ {p.capacity}</span>
                          </span>
                          <i>
                            <i style={{ width: ((p.lesson?.count || 0) / p.capacity) * 100 + '%' }} />
                          </i>
                        </div>
                      </td>
                      <td>
                        <span className={'status ' + p.state}>{p.state}</span>
                      </td>
                      <td>
                        <ChevronRight />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!visible.length && (
              <div className="empty">
                No matching rooms.
                <button className="secondary" onClick={clearFilters}>
                  Clear filters
                </button>
              </div>
            )}
          </section>
        )}
        <footer>
          <span>
            <MapPin />
            ITS Surabaya · Wednesday schedule, 2024–25
          </span>
          <a href={source} target="_blank" rel="noreferrer">
            View source timetable ↗
          </a>
        </footer>
      </main>
      {expanded && (
        <Modal title="Expanded building map" wide close={() => expand(false)}>
          <MapView {...mapProps} full />
        </Modal>
      )}
      {drawer && (
        <Modal
          key={drawer}
          title={drawer}
          close={close}
          back={
            ['Review changes', 'Class notices'].includes(drawer)
              ? () => open('Relocation plan')
              : undefined
          }
        >
          <div className="eyebrow">
            <CalendarDays />
            Wednesday · {b.start} <span>Simulation only</span>
          </div>
          {drawer === 'Reset simulation' && (
            <>
              <p>
                Restore the 13:00 timetable, reopen all rooms and clear this session’s changes, approvals
                and activity log?
              </p>
              <div className="row">
                <button className="secondary" onClick={close}>
                  Cancel
                </button>
                <button className="primary" onClick={reset}>
                  Reset simulation
                </button>
              </div>
            </>
          )}
          {drawer === 'Simulation guide' && (
            <>
              <h3>Try a lift outage</h3>
              <p>
                From Overview, select Report disruption and mark Lift A out of service. Apply the change,
                then find replacement rooms. At 13:00 you can review two moves and prepare class notices.
              </p>
              <h3>Explore a shortage</h3>
              <p>
                Switch to 16:00 with Lift A still offline. Try a 24-seat room, then a 25-seat room. A
                hypothetical room cannot be approved.
              </p>
              <h3>What is simulated?</h3>
              <p>
                The{' '}
                <a href={source} target="_blank" rel="noreferrer">
                  ITS timetable
                </a>{' '}
                provides eight rooms, class sizes and times. The floor plan, checks, access conditions
                and incidents are illustrative. Never use this demo for live navigation or booking.
              </p>
              <p>
                Changes stay in this tab until you reload or reset. Nothing is sent to students. Changing
                a session or facility clears any plan and approval.
              </p>
              <button
                className="primary stretch"
                onClick={() => {
                  expand(false)
                  navigate(0)
                  close()
                }}
              >
                Go to overview
              </button>
            </>
          )}
          {drawer === 'Report disruption' && (
            <>
              <h3>Step-free routes</h3>
              <Switch
                label="Lift A out of service"
                sub="Affects access to BB 203."
                checked={!draft.lift}
                change={(v) => edit({ ...draft, lift: !v })}
              />
              <Switch
                label="Backup ramp available"
                sub="An alternate step-free route to BB 203."
                checked={draft.ramp}
                change={(v) => edit({ ...draft, ramp: v })}
              />
              <h3>Room closures</h3>
              <p>Choose rooms to close for both sessions.</p>
              <div className="roomGrid">
                {places.map((p) => (
                  <label key={p.name}>
                    <input
                      type="checkbox"
                      checked={draft.rooms[p.name].closed}
                      onChange={(e) =>
                        edit({
                          ...draft,
                          rooms: {
                            ...draft.rooms,
                            [p.name]: { ...draft.rooms[p.name], closed: e.target.checked },
                          },
                        })
                      }
                    />
                    {p.name}
                  </label>
                ))}
              </div>
              <div className="note">
                <Info />
                Changes apply to both Wednesday sessions and clear any existing plan.
              </div>
              <button
                className="primary stretch"
                disabled={JSON.stringify(draft) === JSON.stringify(s)}
                onClick={apply}
              >
                Apply changes
                <ArrowRight />
              </button>
            </>
          )}
          {drawer === 'Room details' && selectedRoom && (
            <>
              <div className="spread">
                <h3>{selected}</h3>
                <span className={'status ' + selectedRoom.state}>{selectedRoom.state}</span>
              </div>
              <p>
                {selectedRoom.lesson
                  ? selectedRoom.lesson.title +
                    ' · ' +
                    selectedRoom.lesson.code +
                    ' · ' +
                    duration(selectedRoom.lesson)
                  : 'No class scheduled'}
                <br />
                {selectedRoom.lesson?.count || 0} students · {selectedRoom.capacity} seats
              </p>
              <div className="note">
                <Accessibility />
                {route(selected)}
              </div>
              {!!selectedRoom.blocks.length && (
                <p className="error">{selectedRoom.blocks.join(' · ')}</p>
              )}
              <small>Simulated route check · 12:45 baseline</small>
              <h3>Room settings</h3>
              <Switch
                label="Room closed"
                sub="Exclude this room from all plans."
                checked={draft.rooms[selected].closed}
                change={(v) =>
                  edit({
                    ...draft,
                    rooms: { ...draft.rooms, [selected]: { ...draft.rooms[selected], closed: v } },
                  })
                }
              />
              {(['access', 'permission', 'projector', 'until'] as const).map((key, i) => (
                <label className="setting" key={key}>
                  {
                    ['Step-free access', 'Teaching permission', 'Working projector', 'Available until'][
                      i
                    ]
                  }
                  <select
                    value={draft.rooms[selected][key]}
                    onChange={(e) =>
                      edit({
                        ...draft,
                        rooms: {
                          ...draft.rooms,
                          [selected]: { ...draft.rooms[selected], [key]: e.target.value },
                        },
                      })
                    }
                  >
                    {(key === 'until'
                      ? ['13:00', '14:20', '15:30', '16:00', '17:40', '18:30', '19:00']
                      : ['Yes', 'No', 'Unknown']
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ))}
              <p>
                All classes require a projector and permission. Saving changes clears the current plan
                and any approval.
              </p>
              <button
                className="primary stretch"
                onClick={apply}
                disabled={JSON.stringify(draft) === JSON.stringify(s)}
              >
                Save changes
              </button>
              {selectedRoom.lesson && candidates(selectedRoom.lesson)}
            </>
          )}
          {drawer === 'Relocation plan' && (
            <>
              {busy ? (
                <p role="status">Checking routes and room assignments…</p>
              ) : failed ? (
                <>
                  <p role="alert">The solver could not finish. Your settings are unchanged.</p>
                  <button className="primary" onClick={() => run(tested)}>
                    Retry
                  </button>
                </>
              ) : (
                <>
                  {result?.status === 'ok' && plan && (
                    <>
                      <div className="spread">
                        <h3>{approved ? 'Approved changes' : 'Recommended moves'}</h3>
                        <BadgeCheck color="#067758" />
                      </div>
                      {result.plans.length > 1 && !approved && (
                        <div className="segments options">
                          {result.plans.map((p, i) => (
                            <button
                              key={i}
                              aria-pressed={i === idx}
                              onClick={() => {
                                setIdx(i)
                                confirm([])
                              }}
                            >
                              {i ? 'Alternative' : 'Best fit'} · {p.students} students
                            </button>
                          ))}
                        </div>
                      )}
                      <p>
                        <b>
                          {plan.moves.length} classes moving · {plan.students} students
                        </b>
                        <br />
                        All times stay the same.{' '}
                        {idx
                          ? 'This option moves more students or ranks later on a tie.'
                          : 'We minimize class moves first, then students moved.'}
                      </p>
                      {moves(plan.moves)}
                      <button
                        className="primary stretch"
                        onClick={() => open(approved ? 'Class notices' : 'Review changes')}
                      >
                        {approved ? 'View notices' : 'Review changes'}
                        <ArrowRight />
                      </button>
                      {tools}
                      <details>
                        <summary>All room assignments</summary>
                        {plan.all.map((a) => (
                          <div key={a.lesson.id} className="pair">
                            <b>{a.to}</b>
                            <span>
                              {a.lesson.title}
                              <small>
                                {duration(a.lesson)} · {a.lesson.count} students
                              </small>
                            </span>
                          </div>
                        ))}
                      </details>
                    </>
                  )}
                  {result?.status === 'short' && (
                    <>
                      <h3>One extra room needed</h3>
                      <div className="shortage">
                        <b>{result.minimum} seats</b>
                        <span>Minimum additional room capacity</span>
                      </div>
                      <p>
                        No complete assignment fits the verified rooms.{' '}
                        {b.caps['BB 200'] < Math.min(...b.lessons.map((l) => l.count)) &&
                          'BB 200 seats just ' +
                            b.caps['BB 200'] +
                            ', below the smallest class of ' +
                            Math.min(...b.lessons.map((l) => l.count)) +
                            '. '}
                        An extra room for {request?.title} would free {request?.from}.
                      </p>
                      {explanation}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault()
                          run(Number(trial))
                        }}
                      >
                        <label htmlFor="trial">Try another room (seats)</label>
                        <div className="row">
                          <input
                            type="number"
                            required
                            min={1}
                            max={9999}
                            step={1}
                            id="trial"
                            value={trial}
                            onChange={(e) => {
                              setTrial(e.target.value)
                              setTested(undefined)
                            }}
                          />
                          <button className="primary" type="submit">
                            Check capacity
                          </button>
                        </div>
                      </form>
                      {tested !== undefined && (
                        <div className={'note ' + (result.trial ? 'success' : 'warning')} role="status">
                          {result.trial ? <CheckCircle2 /> : <CircleAlert />}
                          {tested} seats{' '}
                          {result.trial
                            ? 'work. This plan needs a confirmed room.'
                            : 'cannot fit a complete schedule.'}
                        </div>
                      )}
                      <h3>{tested && result.trial ? 'Trial moves' : 'Minimum feasible moves'}</h3>
                      {moves((tested && result.trial ? result.trial : result.example)!.moves)}
                      <p>
                        No approval is possible until a real room is verified. The trial assumes
                        step-free access, permission, availability and a working projector.
                      </p>
                      <CopyText text={requestText} label="Copy room request" />
                    </>
                  )}
                  {result?.status === 'verify' && (
                    <>
                      <h3>Verification needed</h3>
                      <p>
                        A plan could work if the following checks are confirmed. Open the room to update
                        its settings.
                      </p>
                      {places
                        .filter((p) => Object.values(s.rooms[p.name]).includes('Unknown'))
                        .map((p) => (
                          <button
                            className="secondary stretch"
                            key={p.name}
                            onClick={() => details(p.name)}
                          >
                            {p.name} · {p.blocks.join(', ')}
                            <ChevronRight />
                          </button>
                        ))}
                    </>
                  )}
                  {result?.status === 'impossible' && (
                    <>
                      <h3>Escalate to campus staff</h3>
                      <p>
                        Even one additional fully equipped room cannot fit all classes at the original
                        times. Recheck closures or request help from the scheduling office.
                      </p>
                      {explanation}
                      <button className="secondary" onClick={report}>
                        Edit disruption
                      </button>
                    </>
                  )}
                  {b.lessons
                    .filter(
                      (l) =>
                        shortage?.group.includes(l) ||
                        affected.some((a) => a.name === l.from) ||
                        plan?.moves.some((m) => m.lesson.id === l.id),
                    )
                    .map(candidates)}
                </>
              )}
            </>
          )}
          {drawer === 'Review changes' && plan && (
            <>
              <h3>Confirm {plan.moves.length} destinations</h3>
              <p>
                Review each move for {plan.students} students. Approval updates the simulated schedule
                only.
              </p>
              {moves(plan.moves, true)}
              <button
                className="primary stretch"
                disabled={confirmed.length !== plan.moves.length * 3}
                onClick={() => {
                  if (!valid(b, s, plan)) {
                    invalidate()
                    open('Relocation plan')
                    fail(true)
                    return
                  }
                  approve(true)
                  record(
                    'Approved ' +
                      plan.moves.length +
                      ' moves for ' +
                      plan.students +
                      ' students in the simulation.',
                  )
                  setNotice(0)
                  open('Class notices')
                }}
              >
                <Check />
                Approve plan
              </button>
              <button className="secondary stretch" onClick={() => open('Relocation plan')}>
                Back to plan
              </button>
            </>
          )}
          {drawer === 'Class notices' && approved && plan && (
            <>
              <div className="note success">
                <CheckCircle2 />
                Plan approved in simulation. No messages sent.
              </div>
              <label className="field">
                Select class
                <select value={notice} onChange={(e) => setNotice(Number(e.target.value))}>
                  {plan.moves.map((a, i) => (
                    <option value={i} key={a.lesson.id}>
                      {a.lesson.title} · {a.to}
                    </option>
                  ))}
                </select>
              </label>
              {plan.moves.map(
                ({ lesson: l, to }, i) =>
                  i === notice && (
                    <CopyText
                      key={l.id}
                      label="Copy notice"
                      text={
                        'Simulation only. ' +
                        l.title +
                        ' (' +
                        l.code +
                        ') will meet in ' +
                        to +
                        ' instead of ' +
                        l.from +
                        ' on Wednesday, ' +
                        duration(l) +
                        '. The time is unchanged. Step-free route: ' +
                        route(to) +
                        '. Contact the department office for assistance.'
                      }
                    />
                  ),
              )}
              {tools}
              <button
                className="primary stretch"
                onClick={() => {
                  close()
                  navigate(0)
                }}
              >
                Done
              </button>
            </>
          )}
        </Modal>
      )}
      <div className="printOnly">{summary}</div>
    </>
  )
}
const root = createRoot(document.getElementById('root')!)
try {
  root.render(<Dashboard data={parseData(raw)} />)
} catch (err) {
  root.render(
    <main className="wrap">
      <h1>Schedule unavailable</h1>
      <p role="alert">{String(err)}</p>
    </main>,
  )
}
