import { notFound } from "next/navigation"

import {
  isSidequestsAdmin,
  listAdminAccountRows,
} from "@/lib/server/admin-accounts"

export const dynamic = "force-dynamic"
export const metadata = { title: "Account report | Nightfall" }

const dateLabel = (value: string) =>
  value
    ? new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—"

export default async function AdminAccountsPage() {
  if (!(await isSidequestsAdmin())) notFound()

  const rows = await listAdminAccountRows()
  return (
    <main className="min-h-screen bg-[#08090d] px-4 py-8 text-white sm:px-8 sm:py-12">
      <section className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-gold-200">
              Administration
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Account report
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              {rows.length.toLocaleString()} accounts · private admin view
            </p>
          </div>
          <a
            href="/api/admin/accounts/export"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gold-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-gold-200 focus:outline-none focus:ring-2 focus:ring-gold-200 focus:ring-offset-2 focus:ring-offset-[#08090d]"
          >
            Download CSV
          </a>
        </header>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-2xl shadow-black/20">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] border-collapse text-left text-sm">
              <thead className="bg-white/[0.05] text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-4 font-semibold">Name</th>
                  <th className="px-5 py-4 font-semibold">Country</th>
                  <th className="px-5 py-4 font-semibold">Email</th>
                  <th className="px-5 py-4 font-semibold">Account created</th>
                  <th className="px-5 py-4 font-semibold">Last sign-in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {rows.length ? (
                  rows.map((row, index) => (
                    <tr
                      key={`${row.email}-${index}`}
                      className="transition hover:bg-white/[0.035]"
                    >
                      <td className="px-5 py-4 font-medium text-zinc-100">
                        {row.name || "—"}
                      </td>
                      <td className="px-5 py-4 text-zinc-300">
                        {row.country || "—"}
                      </td>
                      <td className="px-5 py-4 text-zinc-300">
                        {row.email || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-zinc-400">
                        {dateLabel(row.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-zinc-400">
                        {dateLabel(row.lastSignInAt)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-12 text-center text-zinc-400"
                    >
                      No accounts found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="border-t border-white/[0.07] px-5 py-3 text-xs text-zinc-500">
            Country is shown only when provided in the user profile.
          </p>
        </div>
      </section>
    </main>
  )
}
