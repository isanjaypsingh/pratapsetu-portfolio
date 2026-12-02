import { useFilesystemStore, ancestors } from '../store/filesystem'
import { resolvePath, openNode } from '../filesystem/actions'
import { apps } from '../app/registry'
import { useWindowStore } from '../store/windows'

export interface CommandResult {
  readonly output: string
  readonly cwd: string
  readonly clear: boolean
}
export function executeCommand(input: string, cwd: string): CommandResult {
  const tokens = input.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? []
  const command = tokens[0]?.toLowerCase() ?? ''
  const argument = tokens
    .slice(1)
    .map((token) => token.replace(/^["']|["']$/g, ''))
    .join(' ')
  const result = (output: string, directory = cwd, clear = false): CommandResult => ({
    output,
    cwd: directory,
    clear,
  })
  const { nodes } = useFilesystemStore.getState()
  switch (command) {
    case '':
      return result('')
    case 'help':
      return result(
        'Available commands\n\n  help              Show this guide\n  clear             Clear the terminal\n  ls [path]         List files and folders\n  pwd               Print working directory\n  cd [path]         Change directory\n  cat <file>        Read a text file\n  open <file|app>   Open a file, folder, or application\n  date              Show the current date\n  whoami            Show the current user\n\nUse quotes for paths containing spaces. ~ is your home folder.',
      )
    case 'clear':
      return result('', cwd, true)
    case 'whoami':
      return result('sanjay')
    case 'date':
      return result(new Date().toString())
    case 'pwd':
      return result(
        '/Users/' +
          ancestors(nodes, cwd)
            .map((entry) => entry.name)
            .join('/'),
      )
    case 'ls': {
      const directory = argument
        ? resolvePath(argument, cwd)
        : nodes.find((entry) => entry.id === cwd)
      if (!directory) return result(`ls: ${argument}: No such file or directory`)
      if (directory.kind === 'file') return result(directory.name)
      return result(
        nodes
          .filter((entry) => entry.parentId === directory.id)
          .map((entry) => `${entry.name}${entry.kind === 'folder' ? '/' : ''}`)
          .join('    ') || '(empty folder)',
      )
    }
    case 'cd': {
      const directory = resolvePath(argument || '~', cwd)
      return directory?.kind === 'folder'
        ? result('', directory.id)
        : result(`cd: ${argument}: ${directory ? 'Not a directory' : 'No such file or directory'}`)
    }
    case 'cat': {
      const file = resolvePath(argument, cwd)
      if (!argument) return result('usage: cat <file>')
      return file?.kind === 'file'
        ? result(
            file.format === 'text' || file.format === 'pdf'
              ? file.content
              : `cat: ${argument}: Binary file`,
          )
        : result(`cat: ${argument}: ${file ? 'Is a directory' : 'No such file'}`)
    }
    case 'open': {
      if (!argument) return result('usage: open <file|app>')
      const app = apps.find(
        (entry) =>
          entry.id === argument.toLowerCase() ||
          entry.name.toLowerCase() === argument.toLowerCase(),
      )
      if (app) {
        useWindowStore.getState().open(app.id)
        return result(`Opening ${app.name}...`)
      }
      const node = resolvePath(argument, cwd)
      if (node) {
        openNode(node)
        return result(`Opening ${node.name}...`)
      }
      return result(`open: ${argument}: No such file or application`)
    }
    default:
      return result(`zsh: command not found: ${command}\nType help to see available commands.`)
  }
}
