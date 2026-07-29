import { writeFile, mkdir } from "fs/promises"
import path from "path"

export async function uploadFile(file: File, subfolder: string = ""): Promise<string> {
  const uploadDir = process.env.UPLOAD_DIR || "public/uploads"
  const targetDir = path.join(uploadDir, subfolder)
  
  await mkdir(targetDir, { recursive: true })
  
  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)
  
  const ext = file.name.split(".").pop()
  const filename = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`
  const filepath = path.join(targetDir, filename)
  
  await writeFile(filepath, buffer)
  
  return `/uploads/${subfolder ? subfolder + "/" : ""}${filename}`
}
