/**
 * Nightfall × Vercel AI Gateway — minimal example.
 *
 * Run it locally (the key is read from .env.local):
 *   npx tsx --env-file=.env.local index.ts
 *
 * The AI Gateway key lives in AI_GATEWAY_API_KEY. The `gateway(...)` provider
 * routes the "provider/model" id through Vercel AI Gateway.
 */
import { generateText, gateway } from "ai"

async function main() {
  const { text } = await generateText({
    model: gateway("google/gemini-2.5-flash-lite"),
    prompt:
      "Invent a brand-new, joyful holiday that does not exist yet. " +
      "Give it a memorable name, the date or season it falls in, its origin story, " +
      "and describe in detail the traditions people follow — food, decorations, " +
      "music, rituals and how families or communities celebrate together. " +
      "Write it as a warm, vivid magazine feature in about 300 words.",
  })

  console.log("\n=== Nightfall AI Gateway example ===\n")
  console.log(text)
  console.log("\n=== ✓ Received text from google/gemini-2.5-flash-lite ===\n")
}

main().catch((error) => {
  console.error("AI Gateway example failed:")
  console.error(error)
  process.exitCode = 1
})
