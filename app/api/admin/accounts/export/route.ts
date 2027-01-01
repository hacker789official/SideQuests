import { NextResponse } from "next/server"

import {
  isSidequestsAdmin,
  listAdminAccountRows,
} from "@/lib/server/admin-accounts"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
}

function csvCell(value: string): string {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replaceAll('"', '""')}"`
}

export async function GET() {
  try {
    if (!(await isSidequestsAdmin())) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers })
    }

    const rows = await listAdminAccountRows()
    const table = [
      ["Name", "Country", "Email", "Account created", "Last sign-in"],
      ...rows.map((row) => [
        row.name,
        row.country,
        row.email,
        row.createdAt,
        row.lastSignInAt,
      ]),
    ]
    const csv = `\uFEFF${table
      .map((line) => line.map(csvCell).join(","))
      .join("\r\n")}`
    return new Response(csv, {
      status: 200,
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="sidequests-account-report.csv"',
      },
    })
  } catch (error) {
    console.error("[AdminAccounts] CSV export failed", error)
    return NextResponse.json(
      { error: "Account report is unavailable." },
      { status: 503, headers }
    )
  }
}
