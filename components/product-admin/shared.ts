export const PRODUCT_ADMIN_EMAIL = process.env.NEXT_PUBLIC_PRODUCT_ADMIN_EMAIL || 'danielshmayai@gmail.com'

export type PendingUser = {
  id: string
  name: string | null
  email: string
  approvalToken: string | null
  createdAt: string
  language: string
}

export type HouseholdMember = {
  id: string
  name: string | null
  email: string
  role: string
  createdAt: string
}

export type Household = {
  id: string
  name: string
  createdAt: string
  revokeToken: string | null
  members: HouseholdMember[]
}
