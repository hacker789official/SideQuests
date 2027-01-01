import { WatchPartyRoom } from "@/components/watch-party-room"

export const dynamic = "force-dynamic"

export default async function WatchPartyPage({
  params,
}: {
  params: Promise<{ roomId: string }>
}) {
  const { roomId } = await params
  return <WatchPartyRoom roomId={roomId} />
}
