import { NextRequest } from "next/server"
import { Server as NetServer } from "http"
import { Server as SocketIOServer } from "socket.io"
import type { NextApiResponseServerIO } from "@/types/socket"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  return new Response("Socket.IO endpoint - use client connection", { status: 200 })
}
