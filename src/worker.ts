import { solve } from './engine'
self.onmessage = ({ data: { revision, b, s, trial } }) => {
  try {
    self.postMessage({ revision, result: solve(b, s, trial) })
  } catch {
    self.postMessage({ revision, error: true })
  }
}
