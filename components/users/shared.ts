export type User = {
  id: string
  name: string | null
  email: string
  role: string
  householdId: string | null
  createdAt: string
  setupPending?: boolean
}

export function getGradientColors(name: string): string {
  const gradients = [
    '#667eea, #764ba2',
    '#f093fb, #f5576c',
    '#4facfe, #00f2fe',
    '#43e97b, #38f9d7',
    '#fa709a, #fee140',
    '#30cfd0, #330867',
    '#a8edea, #fed6e3',
    '#ff9a9e, #fecfef'
  ]
  const index = name.charCodeAt(0) % gradients.length
  return gradients[index]
}
