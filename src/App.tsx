import { useEffect, useMemo, useReducer, useState } from 'react'
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  SHAPES,
  boardWithActivePiece,
  createInitialState,
  gameReducer,
  speedForLevel,
  type TetrominoName
} from './game/engine'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const HIGH_SCORE_KEY = 'block-drop-high-score'

function readHighScore(): number {
  const stored = Number.parseInt(localStorage.getItem(HIGH_SCORE_KEY) ?? '0', 10)
  return Number.isFinite(stored) ? stored : 0
}

function MiniPiece({ type }: { type: TetrominoName }) {
  const shape = SHAPES[type]
  return (
    <div
      className="mini-grid"
      style={{
        gridTemplateColumns: `repeat(${shape[0].length}, 1fr)`,
        gridTemplateRows: `repeat(${shape.length}, 1fr)`
      }}
      aria-label={`Next piece: ${type}`}
    >
      {shape.flatMap((row, rowIndex) =>
        row.map((filled, columnIndex) => (
          <div
            key={`${rowIndex}-${columnIndex}`}
            className={filled ? `mini-cell block block-${type.toLowerCase()}` : 'mini-cell'}
          />
        ))
      )}
    </div>
  )
}

function Icon({ children }: { children: string }) {
  return <span aria-hidden="true">{children}</span>
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => createInitialState(readHighScore()))
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const renderedBoard = useMemo(() => boardWithActivePiece(state), [state])

  useEffect(() => {
    localStorage.setItem(HIGH_SCORE_KEY, String(state.highScore))
  }, [state.highScore])

  useEffect(() => {
    if (state.status !== 'playing') return
    const timer = window.setInterval(() => dispatch({ type: 'TICK' }), speedForLevel(state.level))
    return () => window.clearInterval(timer)
  }, [state.status, state.level])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const controlledKeys = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'p', 'P', 'Enter']
      if (controlledKeys.includes(event.key)) event.preventDefault()

      switch (event.key) {
        case 'ArrowLeft':
          dispatch({ type: 'MOVE', dx: -1 })
          break
        case 'ArrowRight':
          dispatch({ type: 'MOVE', dx: 1 })
          break
        case 'ArrowDown':
          dispatch({ type: 'SOFT_DROP' })
          break
        case 'ArrowUp':
          dispatch({ type: 'ROTATE' })
          break
        case ' ':
          dispatch({ type: 'HARD_DROP' })
          break
        case 'p':
        case 'P':
          dispatch({ type: 'TOGGLE_PAUSE' })
          break
        case 'Enter':
          if (state.status === 'ready') dispatch({ type: 'START' })
          if (state.status === 'gameover') dispatch({ type: 'RESTART' })
          break
      }
    }

    window.addEventListener('keydown', onKeyDown, { passive: false })
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [state.status])

  useEffect(() => {
    const onInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', onInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onInstallPrompt)
  }, [])

  const installApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice
    setInstallPrompt(null)
  }

  const overlayTitle =
    state.status === 'ready' ? 'Ready to play?' : state.status === 'paused' ? 'Paused' : 'Game over'

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">OFFLINE PUZZLE PWA</p>
          <h1>BLOCK DROP</h1>
        </div>
        <div className="header-actions">
          {installPrompt && (
            <button className="button secondary install-button" onClick={installApp}>
              Install app
            </button>
          )}
          <button
            className="icon-button"
            onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })}
            disabled={state.status === 'ready' || state.status === 'gameover'}
            aria-label={state.status === 'paused' ? 'Resume game' : 'Pause game'}
          >
            {state.status === 'paused' ? '▶' : 'Ⅱ'}
          </button>
        </div>
      </header>

      <section className="game-layout">
        <aside className="panel stats-panel" aria-label="Game statistics">
          <div className="stat-card accent">
            <span>Score</span>
            <strong>{state.score.toLocaleString()}</strong>
          </div>
          <div className="stat-card">
            <span>High score</span>
            <strong>{state.highScore.toLocaleString()}</strong>
          </div>
          <div className="stat-row">
            <div className="stat-card small">
              <span>Level</span>
              <strong>{state.level}</strong>
            </div>
            <div className="stat-card small">
              <span>Lines</span>
              <strong>{state.lines}</strong>
            </div>
          </div>
        </aside>

        <div className="board-wrap">
          <div
            className="game-board"
            style={{
              gridTemplateColumns: `repeat(${BOARD_WIDTH}, 1fr)`,
              gridTemplateRows: `repeat(${BOARD_HEIGHT}, 1fr)`
            }}
            role="grid"
            aria-label="Block Drop game board"
          >
            {renderedBoard.flatMap((row, rowIndex) =>
              row.map(({ cell, ghost }, columnIndex) => (
                <div
                  key={`${rowIndex}-${columnIndex}`}
                  className={`board-cell ${cell ? `block block-${cell.toLowerCase()}` : ''} ${ghost ? 'ghost' : ''}`}
                  role="gridcell"
                />
              ))
            )}
          </div>

          {state.status !== 'playing' && (
            <div className="game-overlay">
              <div className="overlay-card">
                <p className="eyebrow">BLOCK DROP</p>
                <h2>{overlayTitle}</h2>
                {state.status === 'gameover' && <p>Score: {state.score.toLocaleString()}</p>}
                <button
                  className="button primary"
                  onClick={() => dispatch({ type: state.status === 'ready' ? 'START' : state.status === 'paused' ? 'TOGGLE_PAUSE' : 'RESTART' })}
                >
                  {state.status === 'ready' ? 'Start game' : state.status === 'paused' ? 'Resume' : 'Play again'}
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="panel next-panel">
          <div className="next-card">
            <span>Next</span>
            <MiniPiece type={state.next} />
          </div>
          <div className="keyboard-help">
            <h2>Controls</h2>
            <p><kbd>←</kbd><kbd>→</kbd> Move</p>
            <p><kbd>↑</kbd> Rotate</p>
            <p><kbd>↓</kbd> Soft drop</p>
            <p><kbd>Space</kbd> Hard drop</p>
            <p><kbd>P</kbd> Pause</p>
          </div>
        </aside>
      </section>

      <section className="mobile-controls" aria-label="Touch controls">
        <button onClick={() => dispatch({ type: 'MOVE', dx: -1 })} aria-label="Move left">
          <Icon>←</Icon>
        </button>
        <button onClick={() => dispatch({ type: 'ROTATE' })} aria-label="Rotate piece">
          <Icon>↻</Icon>
        </button>
        <button onClick={() => dispatch({ type: 'MOVE', dx: 1 })} aria-label="Move right">
          <Icon>→</Icon>
        </button>
        <button onClick={() => dispatch({ type: 'SOFT_DROP' })} aria-label="Soft drop">
          <Icon>↓</Icon>
        </button>
        <button className="wide" onClick={() => dispatch({ type: 'HARD_DROP' })} aria-label="Hard drop">
          <Icon>⇓</Icon> DROP
        </button>
      </section>

      <footer>
        <span>Works offline after the first visit.</span>
        <span>On iPhone/iPad: Share → Add to Home Screen.</span>
      </footer>
    </main>
  )
}
