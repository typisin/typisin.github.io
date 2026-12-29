export const directions = ['Up', 'Right', 'Down', 'Left']
export function blocker(board, n, i) {
  const d = board[i],
    step = [-n, 1, n, -1][d]
  if (d < 0 || step === undefined) return -1
  for (let j = i + step; j >= 0 && j < board.length; j += step) {
    if (d % 2 === 1 && Math.floor(j / n) !== Math.floor(i / n)) break
    if (board[j] >= 0) return j
  }
  return -1
}
export const open = (board, n) =>
  board.flatMap((v, i) => (v >= 0 && blocker(board, n, i) < 0 ? [i] : []))
// Place tiles in reverse. Every added tile has a clear exit at the time of placement.
export function makeBoard(n, random) {
  const board = Array(n * n).fill(-1),
    solution = []
  const options = []
  while (solution.length < n * n) {
    options.length = 0
    for (let i = 0; i < board.length; i++)
      if (board[i] === -1) {
        for (let d = 0; d < 4; d++) {
          board[i] = d
          if (blocker(board, n, i) < 0) {
            options.push([i, d])
            // Prefer paths through the interior over immediately free edge tiles.
            const len = [Math.floor(i / n), n - 1 - (i % n), n - 1 - Math.floor(i / n), i % n][d]
            for (let p = 0; p < len; p++) options.push([i, d])
          }
        }
        board[i] = -1
      }
    if (!options.length) break
    const [i, d] = options[Math.floor(random() * options.length)]
    board[i] = d
    solution.unshift(i)
  }
  return { board, solution }
}
