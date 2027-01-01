export type Category = {
  id: string
  name: string
  description?: string
  icon?: string
  color?: string
  activities?: Activity[]
}

export type Activity = {
  id: string
  key: string
  categoryId: string
  name: string
  description?: string
  icon?: string
  defaultPoints: number
  frequency: string
  isActive: boolean
  requiresNote?: boolean
  requiresPhoto?: boolean
}

export type FamilyMember = {
  id: string
  name: string
  role: string
}

export type EventItem = {
  id: string
  eventType: string
  occurredAt: string
  activityId?: string
  activity?: { id: string; name: string; icon?: string; defaultPoints: number }
  recordedById: string
  points: number
  pendingPoints?: number | null
  metadata?: string
}
