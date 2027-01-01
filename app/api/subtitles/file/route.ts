import { inflateRawSync } from "node:zlib"
import { NextRequest, NextResponse } from "next/server"

export const runtime = "nodejs"

const ZIP_MAX_OUTPUT_BYTES = 10 * 1024 * 1024
const SUBTITLE_EXTS = new Set(["srt", "vtt", "ass", "ssa"])

const isSafeSubtitleUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== "https:") return false
    const host = parsed.hostname.toLowerCase()
    if (
      host === "localhost" ||
      host === "::1" ||
      host.endsWith(".local") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false
    }
    return true
  } catch {
    return false
  }
}

const extractFromZip = (buf: Buffer): { data: Buffer; name: string } | null => {
  let offset = 0
  while (offset < buf.length - 30) {
    if (
      buf[offset] === 0x50 &&
      buf[offset + 1] === 0x4b &&
      buf[offset + 2] === 0x03 &&
      buf[offset + 3] === 0x04
    ) {
      const compression = buf.readUInt16LE(offset + 8)
      const compressedSize = buf.readUInt32LE(offset + 18)
      const fileNameLen = buf.readUInt16LE(offset + 26)
      const extraLen = buf.readUInt16LE(offset + 28)
      const dataOffset = offset + 30 + fileNameLen + extraLen
      const fileName = buf
        .slice(offset + 30, offset + 30 + fileNameLen)
        .toString("utf8")
        .split(/[\\/]/)
        .pop() || ""
      const ext = fileName.toLowerCase().split(".").pop() || ""

      if (SUBTITLE_EXTS.has(ext) && dataOffset + compressedSize <= buf.length) {
        const compressed = buf.slice(dataOffset, dataOffset + compressedSize)
        let data: Buffer | null = null
        if (compression === 0 && compressed.length <= ZIP_MAX_OUTPUT_BYTES) {
          data = compressed
        } else if (compression === 8) {
          try {
            data = inflateRawSync(compressed, {
              maxOutputLength: ZIP_MAX_OUTPUT_BYTES,
            })
          } catch {
            data = null
          }
        }
        if (data) return { data, name: fileName }
      }
      offset = dataOffset + compressedSize
    } else {
      offset++
    }
  }
  return null
}

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id")?.trim() || ""
  const parts = id.split("_")
  if (parts.length < 3) {
    return NextResponse.json({ error: "Invalid subtitle id" }, { status: 400 })
  }
  const kind = parts[0]
  const encoded = decodeURIComponent(parts.slice(2).join("_"))

  if (kind === "subdl" && encoded.startsWith("/")) {
    const url = `https://dl.subdl.com${encoded}`
    if (!isSafeSubtitleUrl(url)) {
      return NextResponse.json({ error: "Invalid subtitle URL" }, { status: 400 })
    }
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "Nightfall" },
        signal: AbortSignal.timeout(20000),
        cache: "no-store",
      })
      if (!res.ok) {
        return NextResponse.json({ error: `SubDL download failed (${res.status})` }, { status: 502 })
      }
      const buf = Buffer.from(await res.arrayBuffer())
      const extracted = extractFromZip(buf)
      if (!extracted) {
        return NextResponse.json({ error: "No subtitle file found in archive" }, { status: 422 })
      }
      return new NextResponse(new Uint8Array(extracted.data), {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="${extracted.name.replace(/["\r\n]/g, "")}"`,
          "Cache-Control": "private, max-age=300",
        },
      })
    } catch {
      return NextResponse.json({ error: "Could not fetch subtitle from SubDL" }, { status: 502 })
    }
  }

  if (kind === "wyzie" && isSafeSubtitleUrl(encoded)) {
    try {
      const res = await fetch(encoded, {
        signal: AbortSignal.timeout(20000),
        cache: "no-store",
      })
      if (!res.ok) {
        return NextResponse.json({ error: `Subtitle download failed (${res.status})` }, { status: 502 })
      }
      return new NextResponse(await res.text(), {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "private, max-age=300",
        },
      })
    } catch {
      return NextResponse.json({ error: "Could not fetch subtitle" }, { status: 502 })
    }
  }

  return NextResponse.json({ error: "Invalid subtitle id" }, { status: 400 })
}
