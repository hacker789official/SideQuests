import { expect, test } from "@playwright/test"

for (const [width, height] of [[390, 844], [844, 390], [1024, 768], [1440, 900]]) {
  test(`Replay year never overlaps the header at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto("/wrapped")
    const header = await page.locator(".sq-site-header").boundingBox()
    const year = await page.getByLabel("Replay year").boundingBox()
    expect(year!.y).toBeGreaterThanOrEqual(header!.y + header!.height)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
