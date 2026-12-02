import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { ClipboardPaste, Copy, Scissors, TextSelect } from 'lucide-react'
import { useNotificationStore } from '../store/notifications'

interface TextMenuState {
  readonly x: number
  readonly y: number
  readonly text: string
  readonly field: HTMLInputElement | HTMLTextAreaElement | null
  readonly editor: HTMLElement | null
  readonly start: number
  readonly end: number
  readonly originalValue: string
  readonly scope: Element
  readonly previousFocus: HTMLElement | null
}
type TextAction = 'copy' | 'cut' | 'paste' | 'select-all'

export function TextContextMenu() {
  const [menu, setMenu] = useState<TextMenuState | null>(null)
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const show = (event: MouseEvent): void => {
      event.preventDefault()
      const target = event.target
      if (!(target instanceof Element) || target.closest('.text-context-menu')) return
      const field =
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLInputElement && target.selectionStart !== null)
          ? target
          : null
      const start = field?.selectionStart ?? 0
      const codeEditor = target.closest('.cm-content[contenteditable="true"]')
      const editor = codeEditor instanceof HTMLElement ? codeEditor : null
      const end = field?.selectionEnd ?? 0
      const text = field ? field.value.slice(start, end) : (window.getSelection()?.toString() ?? '')
      if (!field && !editor && !text) {
        setMenu(null)
        return
      }
      event.stopPropagation()
      const bounds = target.getBoundingClientRect()
      setMenu({
        x: Math.max(8, Math.min(event.clientX || bounds.left, window.innerWidth - 220)),
        y: Math.max(8, Math.min(event.clientY || bounds.bottom, window.innerHeight - 170)),
        text,
        field,
        editor,
        start,
        end,
        originalValue: field?.value ?? '',
        scope: target.closest('.window-content') ?? target,
        previousFocus:
          document.activeElement instanceof HTMLElement ? document.activeElement : null,
      })
    }
    const dismiss = (event: PointerEvent): void => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setMenu(null)
    }
    document.addEventListener('contextmenu', show, true)
    document.addEventListener('pointerdown', dismiss, true)
    return () => {
      document.removeEventListener('contextmenu', show, true)
      document.removeEventListener('pointerdown', dismiss, true)
    }
  }, [])
  useEffect(() => {
    if (menu) container.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
  }, [menu])

  if (!menu) return null
  const editable =
    menu.editor !== null || (menu.field !== null && !menu.field.readOnly && !menu.field.disabled)
  const restoreFocus = (): void =>
    (menu.field ?? menu.previousFocus)?.focus({ preventScroll: true })
  const replaceSelection = (text: string): void => {
    if (menu.editor) {
      menu.editor.focus({ preventScroll: true })
      const handled = !menu.editor.dispatchEvent(
        new CustomEvent('pratapsetu-replace-text', {
          bubbles: true,
          cancelable: true,
          detail: text,
        }),
      )
      if (!handled) throw new Error('Editor selection is no longer available')
      return
    }
    const field = menu.field
    if (!editable || !field?.isConnected) return
    if (field.value !== menu.originalValue)
      throw new Error('The text changed. Select it again before editing.')
    field.focus({ preventScroll: true })
    field.setRangeText(text, menu.start, menu.end, 'end')
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const perform = async (action: TextAction): Promise<void> => {
    try {
      if (action === 'copy' || action === 'cut') {
        if (!navigator.clipboard?.writeText)
          throw new Error('Clipboard access requires a secure browser context.')
        await navigator.clipboard.writeText(menu.text)
        if (action === 'cut') replaceSelection('')
        else restoreFocus()
      } else if (action === 'paste') {
        if (!navigator.clipboard?.readText)
          throw new Error('Clipboard reading is not available in this browser.')
        replaceSelection(await navigator.clipboard.readText())
      } else {
        restoreFocus()
        if (menu.field) menu.field.select()
        else if (menu.editor)
          menu.editor.dispatchEvent(
            new CustomEvent('pratapsetu-select-all', { bubbles: true, cancelable: true }),
          )
        else {
          const range = document.createRange()
          range.selectNodeContents(menu.scope)
          const selection = window.getSelection()
          selection?.removeAllRanges()
          selection?.addRange(range)
        }
      }
    } catch (error) {
      useNotificationStore
        .getState()
        .push(
          'Clipboard action unavailable',
          error instanceof Error ? error.message : 'The browser denied this action.',
        )
      restoreFocus()
    } finally {
      setMenu(null)
    }
  }
  const keyboard = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault()
      setMenu(null)
      restoreFocus()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const buttons = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
      )
      const index = buttons.findIndex((button) => button === document.activeElement)
      buttons[
        (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
      ]?.focus()
    }
  }
  return createPortal(
    <div
      ref={container}
      role="menu"
      aria-label="Text actions"
      className="text-context-menu dropdown glass"
      style={{ left: menu.x, top: menu.y }}
      onKeyDown={keyboard}
    >
      <button
        role="menuitem"
        disabled={!menu.text || !editable}
        onClick={() => {
          void perform('cut')
        }}
      >
        <Scissors size={14} />
        Cut<span>⌘X</span>
      </button>
      <button
        role="menuitem"
        disabled={!menu.text}
        onClick={() => {
          void perform('copy')
        }}
      >
        <Copy size={14} />
        Copy<span>⌘C</span>
      </button>
      <button
        role="menuitem"
        disabled={!editable}
        onClick={() => {
          void perform('paste')
        }}
      >
        <ClipboardPaste size={14} />
        Paste<span>⌘V</span>
      </button>
      <hr />
      <button
        role="menuitem"
        onClick={() => {
          void perform('select-all')
        }}
      >
        <TextSelect size={14} />
        Select All<span>⌘A</span>
      </button>
    </div>,
    document.body,
  )
}
