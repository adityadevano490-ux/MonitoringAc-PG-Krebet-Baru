import "next-auth"

declare module "next-auth" {
  interface User {
    role?: string
    telegramId?: string | null
  }
  interface Session {
    user: {
      id: string
      name?: string | null
      email?: string | null
      image?: string | null
      role: string
      telegramId?: string
    }
  }
  interface JWT {
    id: string
    role: string
    telegramId?: string
  }
}
