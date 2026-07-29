import { create } from "zustand"

interface ACState {
  selectedGedungId: string
  statusFilter: string
  searchQuery: string
  page: number
  setSelectedGedungId: (id: string) => void
  setStatusFilter: (status: string) => void
  setSearchQuery: (query: string) => void
  setPage: (page: number) => void
  resetFilters: () => void
}

export const useACStore = create<ACState>((set) => ({
  selectedGedungId: "",
  statusFilter: "ALL",
  searchQuery: "",
  page: 1,
  setSelectedGedungId: (id) => set({ selectedGedungId: id, page: 1 }),
  setStatusFilter: (status) => set({ statusFilter: status, page: 1 }),
  setSearchQuery: (query) => set({ searchQuery: query, page: 1 }),
  setPage: (page) => set({ page }),
  resetFilters: () => set({ selectedGedungId: "", statusFilter: "ALL", searchQuery: "", page: 1 }),
}))
