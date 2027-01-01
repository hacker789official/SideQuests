import { Metadata } from "next"

import { LibraryView } from "@/components/nightfall/library-view"

export const metadata: Metadata = {
  title: "Library",
}

export default function LibraryPage() {
  return <LibraryView />
}
