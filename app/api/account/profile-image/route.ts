import { NextRequest, NextResponse } from "next/server"
import { clerkClient } from "@clerk/nextjs/server"

import { getCurrentSignedInClerkUser } from "@/lib/server/sidequests-session"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const privateHeaders = { "Cache-Control": "private, no-store" }
const MAX_FILE_BYTES = 2 * 1024 * 1024
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])

function matchesImageSignature(type: string, bytes: Uint8Array) {
  if (type === "image/jpeg")
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === "image/png")
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    )
  if (type === "image/webp")
    return (
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    )
  return false
}

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin")
    if (origin !== request.nextUrl.origin) {
      return NextResponse.json(
        { error: "Cross-origin request rejected." },
        { status: 403, headers: privateHeaders }
      )
    }
    const identity = await getCurrentSignedInClerkUser()
    if (!identity) {
      return NextResponse.json(
        { error: "Sign in with a verified email to upload a profile photo." },
        { status: 401, headers: privateHeaders }
      )
    }
    const form = await request.formData()
    const file = form.get("file")
    if (
      !(file instanceof File) ||
      file.size <= 0 ||
      file.size > MAX_FILE_BYTES
    ) {
      return NextResponse.json(
        { error: "Choose a photo smaller than 2 MB." },
        { status: 400, headers: privateHeaders }
      )
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Use a JPEG, PNG, or WebP image." },
        { status: 415, headers: privateHeaders }
      )
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!matchesImageSignature(file.type, bytes)) {
      return NextResponse.json(
        { error: "The selected file does not match a supported image format." },
        { status: 400, headers: privateHeaders }
      )
    }
    const client = await clerkClient()
    const updated = await client.users.updateUserProfileImage(
      identity.user.id,
      {
        file,
      }
    )
    return NextResponse.json(
      { imageUrl: updated.imageUrl },
      { headers: privateHeaders }
    )
  } catch (error) {
    console.error("[Account profile image] Upload failed", error)
    return NextResponse.json(
      { error: "Your profile photo could not be saved right now." },
      { status: 503, headers: privateHeaders }
    )
  }
}
