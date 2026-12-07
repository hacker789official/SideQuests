import { expect, test } from "@playwright/test"

test("Friends hub exposes username search and private chat surfaces", async ({
  page,
}) => {
  await page.route("**/api/social*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ friends: [], incoming: [], outgoing: [] }),
    })
  )
  await page.goto("/friends")
  await expect(
    page.getByRole("heading", { name: "Friends & chat" })
  ).toBeVisible()
  await expect(
    page.getByRole("heading", { name: "Find a friend" })
  ).toBeVisible()
  await expect(
    page.getByRole("textbox", { name: "Search by username" })
  ).toBeVisible()
})

test("annual Replay explains its playback data and offers a year selector", async ({
  page,
}) => {
  await page.route("**/api/wrapped?*", (route) => {
    const year = new URL(route.request().url()).searchParams.get("year")
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ year: Number(year), events: [] }),
    })
  })
  await page.goto("/wrapped")
  await expect(
    page.getByRole("heading", { name: "Your year in stories." })
  ).toBeVisible()
  await expect(page.getByLabel("Replay year")).toBeVisible()
  await expect(
    page.getByText(/older views that were never saved/i)
  ).toBeVisible()
})
