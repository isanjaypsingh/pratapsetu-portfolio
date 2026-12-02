import { useEffect, useRef, useState, type FormEvent } from 'react'
import { TerminalSquare } from 'lucide-react'
import { executeCommand } from './commands'
import { useFilesystemStore } from '../store/filesystem'

interface Line {
  readonly id: number
  readonly command: string
  readonly prompt: string
  readonly output: string
}
export default function Terminal() {
  const [lines, setLines] = useState<readonly Line[]>([])
  const [input, setInput] = useState('')
  const [cwd, setCwd] = useState('home')
  const [history, setHistory] = useState<readonly string[]>([])
  const [historyIndex, setHistoryIndex] = useState(0)
  const bottom = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const nodes = useFilesystemStore((state) => state.nodes)
  const prompt = `sanjay@PratapSetu ${cwd === 'home' ? '~' : (nodes.find((entry) => entry.id === cwd)?.name ?? '~')} %`
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' })
  }, [lines])
  const submit = (event: FormEvent): void => {
    event.preventDefault()
    const result = executeCommand(input, cwd)
    setLines((state) =>
      result.clear
        ? []
        : [...state, { id: Date.now(), command: input, prompt, output: result.output }],
    )
    setCwd(result.cwd)
    if (input.trim()) {
      setHistory([...history, input])
      setHistoryIndex(history.length + 1)
    }
    setInput('')
  }
  return (
    <div className="terminal-app" onClick={() => inputRef.current?.focus()}>
      <div className="terminal-tab">
        <TerminalSquare size={13} />
        sanjay — zsh<span>80 × 24</span>
      </div>
      <div className="terminal-scroll">
        <div className="terminal-welcome">
          <span>Last login: {new Date().toDateString()} on ttys001</span>
          <pre>{'  P R A T A P S E T U\n  A little power at your fingertips.'}</pre>
          <p>
            Type <b>help</b> to see what’s possible.
          </p>
        </div>
        <div role="log" aria-label="Terminal output" aria-live="polite">
          {lines.map((line) => (
            <div key={line.id} className="terminal-line">
              <div>
                <span className="terminal-prompt">{line.prompt}</span> {line.command}
              </div>
              <pre>{line.output}</pre>
            </div>
          ))}
        </div>
        <form onSubmit={submit} className="terminal-input-row">
          <label htmlFor="terminal-command" className="terminal-prompt">
            {prompt}
          </label>
          <input
            id="terminal-command"
            ref={inputRef}
            aria-label="Terminal command"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                const index = Math.max(0, historyIndex - 1)
                setHistoryIndex(index)
                setInput(history[index] ?? '')
              }
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                const index = Math.min(history.length, historyIndex + 1)
                setHistoryIndex(index)
                setInput(history[index] ?? '')
              }
              if (event.ctrlKey && event.key === 'l') {
                event.preventDefault()
                setLines([])
              }
              if (event.ctrlKey && event.key === 'c') {
                event.preventDefault()
                setInput('')
              }
            }}
          />
        </form>
        <div ref={bottom} />
      </div>
      <footer className="terminal-status">
        <span className="green-dot" />
        Local session<span>zsh</span>
      </footer>
    </div>
  )
}
