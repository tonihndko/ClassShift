import Papa from 'papaparse'
import { z } from 'zod'
import config from '../data/scenario.json'

export type Lesson = {
  id: string
  from: string
  title: string
  code: string
  start: string
  end: string
  count: number
}
export type Building = { lessons: Lesson[]; caps: Record<string, number>; start: string }
export type Check = 'Yes' | 'No' | 'Unknown'
export type Setting = {
  closed: boolean
  access: Check
  permission: Check
  projector: Check
  until: string
}
export type Simulation = { lift: boolean; ramp: boolean; rooms: Record<string, Setting> }
export const names = Object.keys(config.rooms)
export const defaultRoom = (): Setting => ({
  closed: false,
  access: 'Yes',
  permission: 'Yes',
  projector: 'Yes',
  until: config.close,
})
export function fresh(): Simulation {
  return { lift: true, ramp: false, rooms: Object.fromEntries(names.map((n) => [n, defaultRoom()])) }
}
export const times = ['13:00', '16:00']
export const extraName = 'Extra room'
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const positive = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().positive())
const schema = z.object({
  day: z.literal('Wednesday'),
  start_time: time,
  end_time: time,
  room: z.string().min(1),
  capacity: positive,
  course_code: z.string(),
  course_title: z.string(),
  student_count: z.union([z.literal(''), positive]),
})
export function parseData(csv: string): Building[] {
  const raw = Papa.parse<Record<string, string>>(csv.trim(), {
    header: true,
    skipEmptyLines: true,
    transform: (x) => x.trim(),
  })
  const data = times.map((start) => ({
    start,
    lessons: [] as Lesson[],
    caps: {} as Record<string, number>,
  }))
  const error = (i: number, m: string): never => {
    throw Error('Schedule row ' + (i + 2) + ': ' + m)
  }
  if (raw.errors.length) error(raw.errors[0].row ?? 0, 'Check CSV columns. ' + raw.errors[0].message)
  raw.data.forEach((line, i) => {
    const result = schema.safeParse(line)
    if (!result.success)
      return error(i, 'Correct ' + result.error.issues.map((e) => e.path.join('.')).join(', ') + '.')
    const {
      start_time: start,
      end_time: end,
      room,
      capacity,
      course_title: title,
      course_code: code,
      student_count: count,
    } = result.data
    const b = data.find((b) => b.start === start)
    if (!b || end <= start) return error(i, 'Use 13:00 or 16:00 and a later end time.')
    if (!names.includes(room)) return error(i, 'Check the room ID against scenario.json.')
    if (b.caps[room]) error(i, 'Remove duplicate ' + room + ' in this session.')
    if (data.some((x) => x.caps[room] && x.caps[room] !== capacity))
      error(i, 'Use a consistent capacity for ' + room + '.')
    b.caps[room] = capacity
    if (count === '' && !code && !title) return
    if (!count || !title || !code)
      return error(i, 'Supply all three course fields or leave all three empty.')
    b.lessons.push({
      id: [line.day, start, room, code].join('/'),
      from: room,
      title,
      code,
      count,
      start,
      end,
    })
  })
  for (const b of data) {
    for (const n of names)
      if (!b.caps[n]) throw Error('Missing row for ' + n + ' at ' + b.start + '. Add a room record.')
    b.lessons.sort((a, b) => a.id.localeCompare(b.id))
  }
  return data
}
export function edges(s: Simulation) {
  return [...config.links, ...Object.entries(config.rooms).map(([n, h]) => [h, n])].map(([a, b]) => ({
    a,
    b,
    stepFree: ![a, b].includes('Stairs'),
    operating: (![a, b].includes('Lift A') || s.lift) && (![a, b].includes('Backup ramp') || s.ramp),
    access: s.rooms[b]?.access ?? 'Yes',
    source: config.source,
    checked: config.checked,
  }))
}
export function inspect(b: Building, s: Simulation, optimistic = false) {
  const paths: Record<string, string[]> = { 'Main entrance': ['Main entrance'] }
  const queue = ['Main entrance'],
    links = edges(s)
  for (const node of queue)
    for (const e of links) {
      if (
        e.a !== node ||
        paths[e.b] ||
        !e.stepFree ||
        !e.operating ||
        e.access === 'No' ||
        (!optimistic && e.access === 'Unknown') ||
        s.rooms[e.b]?.closed
      )
        continue
      paths[e.b] = [...paths[node], e.b]
      queue.push(e.b)
    }
  return Object.keys(b.caps)
    .map((name) => {
      const setting = s.rooms[name]
      const issues: string[] = []
      const check = (v: Check, key: string) => {
        if (v === 'No') issues.push(key + ' unavailable')
        else if (!optimistic && v === 'Unknown') issues.push(key + ' unverified')
      }
      if (setting.closed) issues.push('Room closed')
      if (!paths[name] && !setting.closed)
        issues.push(
          setting.access === 'Unknown' && !optimistic ? 'Access unverified' : 'No step-free route',
        )
      check(setting.permission, 'Permission')
      check(setting.projector, 'Projector')
      if (setting.until <= b.start) issues.push('Outside opening hours')
      return { name, capacity: b.caps[name], path: paths[name] || [], issues, until: setting.until }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}
export type Room = ReturnType<typeof inspect>[number]
export function reasons(l: Lesson, r: Room) {
  return [
    ...r.issues,
    ...(r.capacity < l.count ? ['Only ' + r.capacity + ' seats'] : []),
    ...(r.until < l.end ? ['Closes at ' + r.until] : []),
  ]
}
export type Assignment = { lesson: Lesson; to: string }
export type Plan = { all: Assignment[]; moves: Assignment[]; students: number }
export type Result = {
  plans: Plan[]
  status: 'ok' | 'verify' | 'short' | 'impossible'
  minimum?: number
  example?: Plan
  trial?: Plan
}
export function extra(capacity: number): Room {
  return {
    name: extraName,
    capacity,
    path: ['Hypothetical step-free access'],
    issues: [],
    until: '23:59',
  }
}

type Rank = { ids: string[]; moves: number; students: number }
const order = (a: Rank, b: Rank) =>
  a.moves - b.moves || a.students - b.students || a.ids.join('/').localeCompare(b.ids.join('/'))
// A state depends only on the next meeting and the set of occupied rooms.
// Keep the two cheapest continuations so a coordinator can compare plans.
export function search(classes: Lesson[], rooms: Room[]): Plan[] {
  if (classes.length > rooms.length) return []
  const cache = new Map<number, Rank[]>()
  const eligible = classes.map((l) => rooms.map((r) => reasons(l, r).length === 0))
  function go(i: number, mask: number): Rank[] {
    if (i === classes.length) return [{ ids: [], moves: 0, students: 0 }]
    const cached = cache.get(mask)
    if (cached) return cached // i is the number of set bits
    const picks: Rank[] = []
    rooms.forEach((r, j) => {
      if (mask & (1 << j) || !eligible[i][j]) return
      const move = Number(r.name !== classes[i].from)
      for (const tail of go(i + 1, mask | (1 << j)))
        picks.push({
          ids: [r.name, ...tail.ids],
          moves: tail.moves + move,
          students: tail.students + classes[i].count * move,
        })
    })
    const best = picks.sort(order).slice(0, 2)
    cache.set(mask, best)
    return best
  }
  return go(0, 0).map((best) => {
    const all = classes.map((lesson, i) => ({ lesson, to: best.ids[i] }))
    return { all, moves: all.filter((a) => a.lesson.from !== a.to), students: best.students }
  })
}
export function valid(b: Building, s: Simulation, p: Plan) {
  const rooms = inspect(b, s)
  if (p.all.length !== b.lessons.length || new Set(p.all.map((a) => a.to)).size !== p.all.length)
    return false
  const moves = p.all.filter((a) => a.lesson.from !== a.to)
  return (
    b.lessons.every((l) => {
      const a = p.all.find((x) => x.lesson.id === l.id),
        r = rooms.find((r) => r.name === a?.to)
      return (
        a &&
        r &&
        JSON.stringify(a.lesson) === JSON.stringify(l) &&
        r.path.length > 0 &&
        !r.issues.length &&
        r.until >= l.end &&
        r.capacity >= l.count
      )
    }) &&
    JSON.stringify(moves) === JSON.stringify(p.moves) &&
    p.students === moves.reduce((n, a) => n + a.lesson.count, 0)
  )
}
export function solve(b: Building, s: Simulation, trial?: number): Result {
  const rooms = inspect(b, s),
    lessons = b.lessons
  const plans = search(lessons, rooms)
  if (plans.length) {
    if (!plans.every((p) => valid(b, s, p))) throw Error('Assignment failed verification.')
    return { status: 'ok', plans }
  }
  if (search(lessons, inspect(b, s, true)).length) return { plans, status: 'verify' }
  const withRoom = (n: number) => search(lessons, [...rooms, extra(n)])[0]
  for (const n of Array.from(new Set(lessons.map((l) => l.count))).sort((x, y) => x - y)) {
    const example = withRoom(n)
    if (example)
      return { plans, status: 'short', minimum: n, example, trial: trial ? withRoom(trial) : undefined }
  }
  return { status: 'impossible', plans }
}

// A deficient set of simultaneous classes is a compact proof of the shortage.
// Choose the smallest group whose combined candidate list has too few rooms.
export function bottleneck(classes: Lesson[], rooms: Room[]) {
  let best: { group: Lesson[]; choices: string[] } | undefined
  for (let mask = 1; mask < 1 << classes.length; mask++) {
    const group = classes.filter((_, i) => mask & (1 << i))
    if (best && best.group.length <= group.length) continue
    const choices = rooms.filter((r) => group.some((l) => !reasons(l, r).length)).map((r) => r.name)
    if (choices.length < group.length) best = { group, choices }
  }
  return best
}
