// Regression test: finished web downloads must persist (they were being
// filtered out of localStorage entirely). Run: npx tsx lib/downloads/__tests__/store.test.ts
import assert from "node:assert"

// Minimal localStorage + window shim for Node
const mem = new Map<string, string>()
;(globalThis as any).window = {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
  },
  dispatchEvent: () => true,
}
;(globalThis as any).CustomEvent = class { constructor(public type: string, public init: any) {} }

const { saveLocalDownloads, getLocalDownloads } = await import("../store.ts")
const base = {
  name: "Test Movie", m3u8Url: "https://x/y.m3u8", downloadPath: "Browser download",
  filePath: null, speed: "", size: "1.2 GB", totalFragments: 10, completedFragments: 10,
  startedAt: Date.now(), completedAt: Date.now(), subtitles: [], subtitlePaths: [], blobUrl: null,
}
saveLocalDownloads([
  { ...base, id: "done-1", status: "completed", progress: 100, blobUrl: "blob:http://x/abc", lastMessage: "Completed" } as any,
  { ...base, id: "err-1", status: "error", progress: 42, lastMessage: "CORS blocked", completedFragments: 3 } as any,
  { ...base, id: "live-1", status: "downloading", progress: 10, completedAt: null, lastMessage: "Fragment 1 / 10" } as any,
])
const loaded = getLocalDownloads()
const byId = Object.fromEntries(loaded.map((d: any) => [d.id, d]))
assert.equal(byId["done-1"]?.status, "completed", "completed download must persist")
assert.equal(byId["done-1"]?.blobUrl, null, "blob URL must be stripped on save")
assert.equal(byId["err-1"]?.status, "error", "error download must persist")
assert.equal(byId["err-1"]?.lastMessage, "CORS blocked")
assert.equal(byId["live-1"]?.status, "error", "interrupted download must not stay stuck downloading")
console.log("store.test.ts: all assertions passed")
