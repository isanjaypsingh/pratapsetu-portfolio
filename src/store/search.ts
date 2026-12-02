import { create } from 'zustand'
interface SearchStore {
  readonly isOpen: boolean
  readonly query: string
  readonly setOpen: (open: boolean) => void
  readonly setQuery: (query: string) => void
}
export const useSearchStore = create<SearchStore>((set) => ({
  isOpen: false,
  query: '',
  setOpen: (isOpen) => set({ isOpen, query: '' }),
  setQuery: (query) => set({ query }),
}))
