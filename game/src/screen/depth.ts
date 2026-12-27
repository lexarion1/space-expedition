/** The depth of a picture, made soft, so that a picture can move with the eye and never tears. It needs no browser, so the tests can read it. */

/** How wide a soft depth is, in pixels. Its height follows the picture, so that a pixel is square. */
export const SOFT = 128
/** How far the nearest thing in a picture moves against the farthest one, in widths of the picture. The eye goes from -1 to 1. */
export const DEEP = 0.018
const REACH = 4, BLUR = 2 // both in pixels of a soft depth

/**
 * depth: a higher number is nearer. At the outline of somebody the depth jumps, and there a moving picture would tear.
 * So everything near first grows a little: then its outline moves as one piece. And the jump becomes a slope, which lies outside of it and is never so steep that a place is seen twice.
 */
export function soften(depth: ArrayLike<number>, w: number, h: number): Float32Array {
  let from = Float32Array.from(depth)
  const pass = (all: (get: (d: number) => number) => number) => {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const to = new Float32Array(w * h)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) to[y * w + x] = all((d) => from[Math.max(0, Math.min(h - 1, y + d * dy)) * w + Math.max(0, Math.min(w - 1, x + d * dx))])
      from = to
    }
  }
  pass((get) => { let m = 0; for (let d = -REACH; d <= REACH; d++) m = Math.max(m, get(d)); return m })
  for (let i = 0; i < 3; i++) pass((get) => { let sum = 0; for (let d = -BLUR; d <= BLUR; d++) sum += get(d); return sum / (2 * BLUR + 1) })
  return from
}
