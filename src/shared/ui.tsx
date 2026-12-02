import type { ButtonHTMLAttributes, ReactNode } from 'react'
import * as Tooltip from '@radix-ui/react-tooltip'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { Check } from 'lucide-react'
import { cn } from './utils'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly label: string
  readonly children: ReactNode
}
export function IconButton({ label, children, className, ...props }: IconButtonProps) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn('icon-button', className)}
          {...props}
        >
          {children}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tooltip" sideOffset={7}>
          {label}
          <Tooltip.Arrow />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

export interface MenuAction {
  readonly label: string
  readonly action: () => void
  readonly shortcut?: string
  readonly checked?: boolean
  readonly disabled?: boolean
}
export function Menu({
  children,
  items,
  label,
  align = 'start',
}: {
  readonly children: ReactNode
  readonly items: readonly MenuAction[]
  readonly label: string
  readonly align?: 'start' | 'end'
}) {
  return (
    <Dropdown.Root>
      <Dropdown.Trigger asChild>
        <button type="button" aria-label={label} className="menu-trigger">
          {children}
        </button>
      </Dropdown.Trigger>
      <Dropdown.Portal>
        <Dropdown.Content className="dropdown glass" sideOffset={5} align={align}>
          {items.map((item) => (
            <Dropdown.Item
              key={item.label}
              disabled={item.disabled ?? false}
              className="dropdown-item"
              onSelect={item.action}
            >
              <span className="menu-check">{item.checked && <Check size={12} />}</span>
              {item.label}
              {item.shortcut && <span className="shortcut">{item.shortcut}</span>}
            </Dropdown.Item>
          ))}
        </Dropdown.Content>
      </Dropdown.Portal>
    </Dropdown.Root>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  readonly label: string
  readonly checked: boolean
  readonly onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className={cn('toggle', checked && 'on')}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  )
}
