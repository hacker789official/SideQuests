# Clerk migration research notes

- Clerk's current App Router quickstart: install `@clerk/nextjs`, configure `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and server-only `CLERK_SECRET_KEY`, use `clerkMiddleware()` (Next 16 convention: `proxy.ts`), and wrap the app with `ClerkProvider`.
  Source: https://clerk.com/docs/nextjs/getting-started/quickstart
- Clerk route handlers can call `auth()` and reject when `isAuthenticated` is false. `currentUser()` retrieves the current backend user, but carries rate-limit cost; do not expose the entire backend user object.
  Source: https://clerk.com/docs/reference/nextjs/app-router/route-handlers
- Clerk `<SignIn />` supports a combined sign-in/sign-up flow controlled by Clerk Dashboard settings. Its App Router page example uses a Suspense boundary; embedded usage should follow the same page/rendering requirements.
  Source: https://clerk.com/docs/nextjs/reference/components/authentication/sign-in
- Clerk `currentUser()` and `clerkClient.users.getUser(userId)` are supported server-side identity lookups; user email verification/primary address must be checked before mapping legacy accounts by email.
  Source: https://clerk.com/docs/reference/backend/user/get-user
