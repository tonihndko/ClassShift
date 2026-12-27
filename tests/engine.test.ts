import { it, expect } from 'vitest'
import { parseData, inspect, solve, fresh, valid, search, type Room, type Lesson } from '../src/engine'
import csv from '../data/ITS-Wednesday-Schedule.csv?raw'
const [early, late] = parseData(csv)
it('accepts both 8-room sessions and rejects damaged CSV', () => {
  expect(early.lessons.length).toBe(6)
  expect(late.lessons.length).toBe(7)
  for (const broken of [
    csv.replace('Machine Elements I', ''),
    csv.replace('AA 101', 'AA 102'),
    csv.replace('13:00', '12:00'),
    csv.replace('15:30', '10:00'),
    csv.replace('28', '0'),
    csv.split('\n').slice(0, 15).join('\n'),
  ])
    expect(() => parseData(broken)).toThrow()
})
it('keeps valid classes, checks routes and chooses the best two plans', () => {
  const s = fresh()
  expect(solve(early, s).plans[0].moves).toHaveLength(0)
  s.lift = false
  const r = solve(early, s)
  expect(r.plans.map((p) => p.students)).toEqual([75, 90])
  expect(r.plans[0].moves.map((a) => a.to)).toEqual(['Computer Lab', 'AA 101'])
  expect(valid(early, s, r.plans[0])).toBe(true)
  expect(valid(early, s, { ...r.plans[0], students: 74 })).toBe(false)
  s.ramp = true
  expect(inspect(early, s).find((p) => p.name === 'BB 203')?.path).toContain('Backup ramp')
  expect(solve(early, s).plans[0].students).toBe(0)
  s.rooms['BB 203'].closed = true
  expect(solve(early, s).plans[0].students).toBe(75)
})
it('finds the minimum feasible new room, never approves a hypothetical assignment', () => {
  const s = fresh()
  s.lift = false
  for (let i = 1; i <= 25; i++) {
    const res = solve(late, s, i)
    expect(res.minimum).toBe(25)
    expect(res.trial?.students).toBe(i === 25 ? 72 : undefined)
    expect(valid(late, s, res.example!)).toBe(false)
  }
  s.rooms['AA 101'].closed = true
  expect(solve(late, s).status).toBe('impossible')
})
it('fails closed on unverified or unacceptable access, time and equipment', () => {
  const s = fresh()
  s.lift = false
  const lab = s.rooms['Computer Lab']
  const p = solve(early, s).plans[0]
  for (const key of ['permission', 'access', 'projector'] as const) {
    lab[key] = 'Unknown'
    expect(solve(early, s).status).toBe('verify')
    expect(valid(early, s, p)).toBe(false)
    lab[key] = 'No'
    expect(solve(early, s).status).toBe('short')
    lab[key] = 'Yes'
  }
  lab.until = '14:20'
  expect(valid(early, s, p)).toBe(false)
  lab.until = '15:30'
  expect(valid(early, s, p)).toBe(true)
})
it('matches exhaustive enumeration of all distinct room orders on 120 reproducible cases', () => {
  let seed = 343
  const random = (max: number) => {
    seed = (seed * 16807) % 2147483647
    return seed % max
  }
  for (let t = 0; t < 120; t++) {
    const rooms: Room[] = Array.from({ length: 3 + random(4) }, (_, i) => ({
      name: 'R' + i,
      capacity: 1 + random(5),
      path: ['A'],
      issues: random(7) === 0 ? ['Closed'] : [],
      until: '19:00',
    }))
    const lessons: Lesson[] = rooms
      .slice(0, 1 + random(rooms.length))
      .map((r, i) => ({ ...early.lessons[i], from: r.name, count: 1 + random(5) }))
    const all: string[] = []
    function enumerate(rest: Room[], order: Room[]) {
      const i = order.length
      if (i < lessons.length) {
        for (const r of rest)
          enumerate(
            rest.filter((a) => a !== r),
            [...order, r],
          )
        return
      }
      if (!order.every((r, j) => r.capacity >= lessons[j].count && !r.issues.length)) return
      const moved = lessons.filter((l, j) => l.from !== order[j].name)
      all.push(
        [
          moved.length,
          String(moved.reduce((sum, l) => sum + l.count, 0)).padStart(2, '0'),
          ...order.map((r) => r.name),
        ].join('/'),
      )
    }
    enumerate(rooms, [])
    const answer = search(lessons, rooms).map((p) =>
      [p.moves.length, String(p.students).padStart(2, '0'), ...p.all.map((a) => a.to)].join('/'),
    )
    expect(answer).toEqual(all.sort().slice(0, 2))
  }
})
