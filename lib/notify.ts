import prisma from './prisma'

export type OnBehalfKind =
  | 'POINTS_ADDED'
  | 'POINTS_REMOVED'
  | 'TASK_ASSIGNED'
  | 'TASK_COMPLETED'
  | 'TASK_UNCOMPLETED'

export const SENT_CONFIRMATION = 'SENT_CONFIRMATION'

type Person = { id: string; name?: string | null }

export type OnBehalfParams = {
  actor: Person
  target: Person
  kind: OnBehalfKind
  subject: string
  points?: number
  bonusPoints?: number
}

type Text = { title: string; titleHe: string; message: string; messageHe: string }

function displayName(p: Person) {
  return p.name?.trim() || '?'
}

export function buildOnBehalfText({ actor, kind, subject, points = 0, bonusPoints = 0 }: OnBehalfParams): Text {
  const a = displayName(actor)
  const bonusEn = bonusPoints > 0 ? ` Bonus: +${bonusPoints} points!` : ''
  const bonusHe = bonusPoints > 0 ? ` בונוס: ‎+${bonusPoints} נקודות!` : ''

  switch (kind) {
    case 'POINTS_ADDED':
      return {
        title: `+${points} points`,
        titleHe: `‎+${points} נקודות`,
        message: `${a} recorded "${subject}" for you: +${points} points.${bonusEn}`,
        messageHe: `${a} רשם/ה עבורך את "${subject}": ‎+${points} נקודות.${bonusHe}`,
      }
    case 'POINTS_REMOVED':
      return {
        title: `-${points} points`,
        titleHe: `‎-${points} נקודות`,
        message: `${a} cancelled "${subject}" for you: -${points} points.`,
        messageHe: `${a} ביטל/ה עבורך את "${subject}": ‎-${points} נקודות.`,
      }
    case 'TASK_ASSIGNED':
      return {
        title: 'New task',
        titleHe: 'משימה חדשה',
        message: `${a} assigned you a new task: "${subject}".`,
        messageHe: `${a} הקצה/תה לך משימה חדשה: "${subject}".`,
      }
    case 'TASK_COMPLETED':
      return {
        title: 'Task completed',
        titleHe: 'משימה הושלמה',
        message: points > 0
          ? `${a} marked "${subject}" as done for you: +${points} points.${bonusEn}`
          : `${a} marked "${subject}" as done for you.${bonusEn}`,
        messageHe: points > 0
          ? `${a} סימן/ה עבורך את "${subject}" כבוצעה: ‎+${points} נקודות.${bonusHe}`
          : `${a} סימן/ה עבורך את "${subject}" כבוצעה.${bonusHe}`,
      }
    case 'TASK_UNCOMPLETED':
      return {
        title: 'Task reopened',
        titleHe: 'משימה נפתחה מחדש',
        message: `${a} marked "${subject}" as not done.`,
        messageHe: `${a} סימן/ה את "${subject}" כלא בוצעה.`,
      }
  }
}

/**
 * Notifies `target` about an action `actor` performed for them, and sends `actor`
 * a confirmation that quotes the exact notification that was delivered.
 * Never throws: a notification failure must not fail the action itself.
 */
export async function notifyOnBehalf(params: OnBehalfParams): Promise<void> {
  const { actor, target, kind } = params
  if (actor.id === target.id) return

  const text = buildOnBehalfText(params)
  const t = displayName(target)
  const metadata = JSON.stringify({
    kind,
    actorId: actor.id,
    targetId: target.id,
    subject: params.subject,
    points: params.points ?? 0,
    bonusPoints: params.bonusPoints ?? 0,
  })

  try {
    await prisma.notification.create({
      data: { userId: target.id, type: kind, ...text, metadata },
    })
    await prisma.notification.create({
      data: {
        userId: actor.id,
        type: SENT_CONFIRMATION,
        title: `Notification sent to ${t}`,
        titleHe: `נשלחה התראה אל ${t}`,
        message: `"${text.message}"`,
        messageHe: `"${text.messageHe}"`,
        metadata,
      },
    })
  } catch (err) {
    console.error('notifyOnBehalf failed', err)
  }
}
