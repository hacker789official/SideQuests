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

test("username search finds a photo profile and sends a friend request", async ({
  page,
}) => {
  const outgoing: Array<Record<string, unknown>> = []
  await page.route("**/api/social**", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const action = url.searchParams.get("action")

    if (request.method() === "GET" && action === "state") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ friends: [], incoming: [], outgoing }),
      })
    }
    if (request.method() === "GET" && action === "search") {
      expect(url.searchParams.get("username")).toBe("test_friend")
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          result: {
            id: "user_test_friend",
            handle: "test_friend",
            displayName: "Test Friend",
            avatarId: "photo",
            imageUrl: "https://images.example.test/avatar.png",
          },
        }),
      })
    }
    if (request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>
      expect(body).toMatchObject({ action: "request", username: "test_friend" })
      outgoing.push({
        id: "user_test_friend",
        handle: "test_friend",
        displayName: "Test Friend",
        avatarId: "photo",
        imageUrl: "https://images.example.test/avatar.png",
      })
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      })
    }
    return route.fulfill({ status: 400, body: "Unexpected social request" })
  })

  await page.goto("/friends")
  await page
    .getByRole("textbox", { name: "Search by username" })
    .fill("@test_friend")
  await page.getByRole("button", { name: "Search username" }).click()
  await expect(page.getByText("Test Friend")).toBeVisible()
  await expect(
    page.getByRole("img", { name: "Test Friend's profile photo" })
  ).toHaveAttribute("src", "https://images.example.test/avatar.png")
  await page.getByRole("button", { name: /Add/ }).click()
  await expect(page.getByRole("status")).toContainText(
    "Friend request sent to @test_friend."
  )
  await expect(page.getByText("Pending: @test_friend")).toBeVisible()
})

test("annual Replay explains data limits and places its year selector below the heading", async ({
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
  const headingLocator = page.getByRole("heading", {
    name: "Your year in stories.",
  })
  await expect(headingLocator).toBeVisible()
  const yearLocator = page.getByLabel("Replay year")
  await expect(yearLocator).toBeVisible()
  const headingBox = await headingLocator.boundingBox()
  const yearBox = await yearLocator.boundingBox()
  expect(headingBox).not.toBeNull()
  expect(yearBox).not.toBeNull()
  expect(yearBox!.y).toBeGreaterThan(headingBox!.y + headingBox!.height)
  await expect(
    page.getByText(/older views that were never saved/i)
  ).toBeVisible()
})

test("Replay hero clears the fixed search header on mobile and desktop", async ({
  page,
}) => {
  await page.route("**/api/wrapped?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ year: new Date().getFullYear(), events: [] }),
    })
  )

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1536, height: 960 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto("/wrapped")
    const header = await page.locator(".sq-site-header").boundingBox()
    const search = await page
      .getByRole("textbox", { name: "Search movies, shows, anime…" })
      .boundingBox()
    const hero = await page
      .locator(".sq-replay > section")
      .first()
      .boundingBox()

    expect(header).not.toBeNull()
    expect(search).not.toBeNull()
    expect(hero).not.toBeNull()
    expect(hero!.y).toBeGreaterThan(header!.y + header!.height)
    expect(hero!.y).toBeGreaterThan(search!.y + search!.height)
  }
})
