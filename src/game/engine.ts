export const BOARD_WIDTH = 10
export const BOARD_HEIGHT = 20

export type TetrominoName = 'I' | 'J' | 'L' | 'O' | 'S' | 'T' | 'Z'
export type Cell = TetrominoName | null
export type Board = Cell[][]
export type GameStatus = 'ready' | 'playing' | 'paused' | 'gameover'

export interface Piece {
  type: TetrominoName
  shape: number[][]
  x: number
  y: number
}

export interface GameState {
  board: Board
  active: Piece
  next: TetrominoName
  score: number
  highScore: number
  lines: number
  level: number
  status: GameStatus
}

export type GameAction =
  | { type: 'START' }
  | { type: 'RESTART' }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'MOVE'; dx: number }
  | { type: 'ROTATE' }
  | { type: 'SOFT_DROP' }
  | { type: 'HARD_DROP' }
  | { type: 'TICK' }

export const SHAPES: Record<TetrominoName, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0]
  ],
  O: [
    [1, 1],
    [1, 1]
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0]
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0]
  ]
}

let bag: TetrominoName[] = []

function refillBag(): void {
  bag = (Object.keys(SHAPES) as TetrominoName[]).sort(() => Math.random() - 0.5)
}

export function randomTetromino(): TetrominoName {
  if (bag.length === 0) refillBag()
  return bag.pop()!
}

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_HEIGHT }, () => Array<Cell>(BOARD_WIDTH).fill(null))
}

export function createPiece(type: TetrominoName): Piece {
  const shape = SHAPES[type].map((row) => [...row])
  return {
    type,
    shape,
    x: Math.floor((BOARD_WIDTH - shape[0].length) / 2),
    y: -1
  }
}

export function createInitialState(highScore = 0): GameState {
  const activeType = randomTetromino()
  return {
    board: createEmptyBoard(),
    active: createPiece(activeType),
    next: randomTetromino(),
    score: 0,
    highScore,
    lines: 0,
    level: 1,
    status: 'ready'
  }
}

export function rotateClockwise(shape: number[][]): number[][] {
  return shape[0].map((_, columnIndex) =>
    shape.map((row) => row[columnIndex]).reverse()
  )
}

export function isValidPosition(
  board: Board,
  piece: Piece,
  x = piece.x,
  y = piece.y,
  shape = piece.shape
): boolean {
  for (let row = 0; row < shape.length; row += 1) {
    for (let column = 0; column < shape[row].length; column += 1) {
      if (!shape[row][column]) continue

      const boardX = x + column
      const boardY = y + row

      if (boardX < 0 || boardX >= BOARD_WIDTH || boardY >= BOARD_HEIGHT) return false
      if (boardY >= 0 && board[boardY][boardX] !== null) return false
    }
  }

  return true
}

export function mergePiece(board: Board, piece: Piece): Board {
  const merged = board.map((row) => [...row])

  piece.shape.forEach((row, rowIndex) => {
    row.forEach((occupied, columnIndex) => {
      if (!occupied) return
      const y = piece.y + rowIndex
      const x = piece.x + columnIndex
      if (y >= 0 && y < BOARD_HEIGHT && x >= 0 && x < BOARD_WIDTH) {
        merged[y][x] = piece.type
      }
    })
  })

  return merged
}

export function clearCompletedLines(board: Board): { board: Board; count: number } {
  const remaining = board.filter((row) => row.some((cell) => cell === null))
  const count = BOARD_HEIGHT - remaining.length
  const emptyRows = Array.from({ length: count }, () => Array<Cell>(BOARD_WIDTH).fill(null))
  return { board: [...emptyRows, ...remaining], count }
}

export function getDropDistance(board: Board, piece: Piece): number {
  let distance = 0
  while (isValidPosition(board, piece, piece.x, piece.y + distance + 1)) distance += 1
  return distance
}

export function speedForLevel(level: number): number {
  return Math.max(90, 800 - (level - 1) * 65)
}

function lineScore(linesCleared: number, level: number): number {
  const table = [0, 40, 100, 300, 1200]
  return table[linesCleared] * level
}

function lockPiece(state: GameState, piece: Piece, dropBonus = 0): GameState {
  const merged = mergePiece(state.board, piece)
  const { board, count } = clearCompletedLines(merged)
  const lines = state.lines + count
  const level = Math.floor(lines / 10) + 1
  const score = state.score + dropBonus + lineScore(count, state.level)
  const highScore = Math.max(state.highScore, score)
  const active = createPiece(state.next)

  if (!isValidPosition(board, active)) {
    return { ...state, board, active, score, highScore, lines, level, status: 'gameover' }
  }

  return {
    ...state,
    board,
    active,
    next: randomTetromino(),
    score,
    highScore,
    lines,
    level
  }
}

function dropOne(state: GameState, soft = false): GameState {
  const nextY = state.active.y + 1
  if (isValidPosition(state.board, state.active, state.active.x, nextY)) {
    const score = state.score + (soft ? 1 : 0)
    return {
      ...state,
      active: { ...state.active, y: nextY },
      score,
      highScore: Math.max(state.highScore, score)
    }
  }

  return lockPiece(state, state.active)
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START':
      return state.status === 'ready' ? { ...state, status: 'playing' } : state

    case 'RESTART':
      return { ...createInitialState(state.highScore), status: 'playing' }

    case 'TOGGLE_PAUSE':
      if (state.status === 'playing') return { ...state, status: 'paused' }
      if (state.status === 'paused') return { ...state, status: 'playing' }
      return state

    case 'MOVE': {
      if (state.status !== 'playing') return state
      const x = state.active.x + action.dx
      return isValidPosition(state.board, state.active, x, state.active.y)
        ? { ...state, active: { ...state.active, x } }
        : state
    }

    case 'ROTATE': {
      if (state.status !== 'playing' || state.active.type === 'O') return state
      const rotated = rotateClockwise(state.active.shape)
      const wallKicks = [0, -1, 1, -2, 2]
      for (const offset of wallKicks) {
        const x = state.active.x + offset
        if (isValidPosition(state.board, state.active, x, state.active.y, rotated)) {
          return { ...state, active: { ...state.active, x, shape: rotated } }
        }
      }
      return state
    }

    case 'SOFT_DROP':
      return state.status === 'playing' ? dropOne(state, true) : state

    case 'HARD_DROP': {
      if (state.status !== 'playing') return state
      const distance = getDropDistance(state.board, state.active)
      const dropped = { ...state.active, y: state.active.y + distance }
      return lockPiece(state, dropped, distance * 2)
    }

    case 'TICK':
      return state.status === 'playing' ? dropOne(state) : state

    default:
      return state
  }
}

export function boardWithActivePiece(state: GameState): Array<Array<{ cell: Cell; ghost: boolean }>> {
  const rendered = state.board.map((row) => row.map((cell) => ({ cell, ghost: false })))
  const ghostDistance = getDropDistance(state.board, state.active)

  const paint = (piece: Piece, ghost: boolean): void => {
    piece.shape.forEach((row, rowIndex) => {
      row.forEach((occupied, columnIndex) => {
        if (!occupied) return
        const y = piece.y + rowIndex
        const x = piece.x + columnIndex
        if (y >= 0 && y < BOARD_HEIGHT && x >= 0 && x < BOARD_WIDTH) {
          rendered[y][x] = { cell: piece.type, ghost }
        }
      })
    })
  }

  if (state.status === 'playing' || state.status === 'paused') {
    paint({ ...state.active, y: state.active.y + ghostDistance }, true)
  }
  paint(state.active, false)

  return rendered
}
