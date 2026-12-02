import { beforeEach, describe, expect, it } from 'vitest'
import { executeCommand } from './commands'
import { useFilesystemStore } from '../store/filesystem'
import { seedFiles } from '../filesystem/seed'

beforeEach(() => useFilesystemStore.setState({ nodes: seedFiles }))
describe('terminal commands', () => {
  it('navigates relative, absolute, parent and home paths', () => {
    expect(executeCommand('cd Documents', 'home').cwd).toBe('documents')
    expect(executeCommand('cd ..', 'documents').cwd).toBe('home')
    expect(executeCommand('cd /Users/sanjay/Documents/Projects', 'home').cwd).toBe('projects')
    expect(executeCommand('cd ~', 'projects').cwd).toBe('home')
    expect(executeCommand('pwd', 'projects').output).toBe('/Users/sanjay/Documents/Projects')
  })
  it('reads quoted file names and lists children', () => {
    expect(executeCommand('cat "TypeScript essentials.txt"', 'documents').output).toContain(
      'MODEL VALID STATES',
    )
    expect(executeCommand('ls', 'documents').output).toContain('Projects/')
  })
  it('returns errors without changing the working directory', () => {
    expect(executeCommand('cd missing', 'documents').cwd).toBe('documents')
    expect(executeCommand('cat missing', 'home').output).toContain('No such file')
    expect(executeCommand('sudo rm', 'home').output).toContain('command not found')
  })
  it('handles clear, identity, date and help', () => {
    expect(executeCommand('clear', 'home').clear).toBe(true)
    expect(executeCommand('whoami', 'home').output).toBe('sanjay')
    expect(executeCommand('help', 'home').output).toContain('Available commands')
    expect(executeCommand('date', 'home').output.length).toBeGreaterThan(10)
  })
})
