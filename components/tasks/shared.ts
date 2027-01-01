export type Activity = {
  id: string
  name: string
  icon?: string | null
  defaultPoints: number
  category: { name: string }
}

export type UserTask = {
  id: string
  title: string
  description?: string
  activityId?: string | null
  activity?: { id: string; name: string; icon?: string | null; defaultPoints: number } | null
  points?: number | null
  assignedById: string
  assignedToId: string
  isCompleted: boolean
  completedAt?: string
  createdAt: string
  assignedBy: { id: string; name: string | null; role: string }
  assignedTo: { id: string; name: string | null }
}

export type FamilyMember = {
  id: string
  name: string | null
  role: string
}

// Flying star particle
export type Star = { id: number; x: number; size: number; delay: number; color: string }

export const STAR_COLORS = ['#FBBF24', '#F59E0B', '#FCD34D', '#FDE68A', '#FACC15']

export const BONUS_POINTS = 20

export function generateStars(count: number): Star[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i,
    x: 5 + Math.random() * 90,
    size: 16 + Math.floor(Math.random() * 20),
    delay: Math.random() * 600,
    color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)]
  }))
}

// ── Task section component ──────────────────────────────────────────────────
export type TaskSectionProps = {
  title: string
  tasks: UserTask[]
  emptyMsg: string
  sessionUserId: string
  userIsManager: boolean
  toggling: string | null
  deleting: string | null
  onToggle: (task: UserTask) => void
  onDelete: (task: UserTask) => void
  accentColor: string
}
