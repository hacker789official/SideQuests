import { randomUUID } from "node:crypto"

import { readAppValue, writeAppValue } from "@/lib/server/app-store"

export type SocialState = {
  friends: string[]
  incoming: Array<{ userId: string; createdAt: string }>
  outgoing: Array<{ userId: string; createdAt: string }>
}
export type DirectMessage = {
  id: string
  senderId: string
  text: string
  createdAt: string
}
type Conversation = { messages: DirectMessage[] }

const emptySocialState = (): SocialState => ({
  friends: [],
  incoming: [],
  outgoing: [],
})
const socialKey = (userId: string) => `sidequests:social:v1:${userId}`
const conversationKey = (left: string, right: string) =>
  `sidequests:dm:v1:${[left, right].sort().join(":")}`

export async function getSocialState(userId: string): Promise<SocialState> {
  const state =
    (await readAppValue<Partial<SocialState>>(socialKey(userId))) || {}
  return {
    friends: Array.isArray(state?.friends)
      ? state.friends.filter((id) => typeof id === "string").slice(0, 500)
      : [],
    incoming: Array.isArray(state?.incoming)
      ? state.incoming
          .filter((item) => item && typeof item.userId === "string")
          .slice(0, 100)
      : [],
    outgoing: Array.isArray(state?.outgoing)
      ? state.outgoing
          .filter((item) => item && typeof item.userId === "string")
          .slice(0, 100)
      : [],
  }
}

export async function saveSocialState(userId: string, state: SocialState) {
  await writeAppValue(socialKey(userId), state)
}

export async function areMutualFriends(leftId: string, rightId: string) {
  if (!leftId || !rightId || leftId === rightId) return false
  const [left, right] = await Promise.all([
    getSocialState(leftId),
    getSocialState(rightId),
  ])
  return left.friends.includes(rightId) && right.friends.includes(leftId)
}

export async function getDirectMessages(leftId: string, rightId: string) {
  const conversation = (await readAppValue<Conversation>(
    conversationKey(leftId, rightId)
  )) || { messages: [] }
  return Array.isArray(conversation?.messages)
    ? conversation.messages.slice(-300)
    : []
}

export async function appendDirectMessage(
  senderId: string,
  recipientId: string,
  text: string
): Promise<DirectMessage> {
  if (!(await areMutualFriends(senderId, recipientId))) {
    throw new Error("FRIENDSHIP_REQUIRED")
  }
  const key = conversationKey(senderId, recipientId)
  const conversation = (await readAppValue<Conversation>(key)) || {
    messages: [],
  }
  const message: DirectMessage = {
    id: randomUUID(),
    senderId,
    text,
    createdAt: new Date().toISOString(),
  }
  const messages = Array.isArray(conversation.messages)
    ? conversation.messages
    : []
  await writeAppValue(key, { messages: [...messages, message].slice(-300) })
  return message
}

export async function removeUserFromConversation(
  userId: string,
  otherId: string
) {
  const key = conversationKey(userId, otherId)
  const conversation = await readAppValue<Conversation>(key)
  if (!conversation) return
  await writeAppValue(key, {
    messages: Array.isArray(conversation.messages)
      ? conversation.messages.slice(-300)
      : [],
  })
}

export function isSafePlainText(value: unknown, maxLength: number) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength &&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
  )
}
