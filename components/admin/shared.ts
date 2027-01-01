export type Category = {
  id: string
  key: string
  name: string
  description?: string
  icon?: string
  color?: string
  position: number
  isActive: boolean
  householdId?: string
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
  position: number
  isActive: boolean
  requiresNote: boolean
  requiresPhoto: boolean
  requiresApproval: boolean
}
