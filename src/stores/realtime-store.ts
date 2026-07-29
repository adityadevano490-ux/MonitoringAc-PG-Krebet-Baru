import { create } from "zustand"
import { io, Socket } from "socket.io-client"

interface RealtimeState {
  socket: Socket | null
  connected: boolean
  updateCount: number
  connect: () => void
  disconnect: () => void
  triggerUpdate: () => void
}

export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  socket: null,
  connected: false,
  updateCount: 0,
  connect: () => {
    if (get().socket) return
    const socket = io(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000", {
      path: "/api/socket",
      transports: ["polling"],
    })
    socket.on("connect", () => set({ connected: true }))
    socket.on("disconnect", () => set({ connected: false }))
    socket.on("update", () => set(s => ({ updateCount: s.updateCount + 1 })))
    set({ socket })
  },
  disconnect: () => {
    get().socket?.disconnect()
    set({ socket: null, connected: false })
  },
  triggerUpdate: () => set(s => ({ updateCount: s.updateCount + 1 })),
}))
