import prisma from './prisma'

export type NotifyKind =
  | 'POINTS_ADDED'
  | 'POINTS_REMOVED'
  | 'TASK_ASSIGNED'
  | 'TASK_COMPLETED'
  | 'TASK_UNCOMPLETED'
  | 'WALLET_CREDIT'
  | 'WALLET_DEBIT'
  | 'WALLET_RECURRING'
  | 'WALLET_TX_CANCELLED'
  | 'WALLET_REQUEST_CREATED'
  | 'WALLET_REQUEST_APPROVED'
  | 'WALLET_REQUEST_DENIED'

export const SENT_CONFIRMATION = 'SENT_CONFIRMATION'

type Person = { id: string; name?: string | null }

export type OnBehalfParams = {
  actor: Person
  target: Person | Person[]
  kind: NotifyKind
  subject?: string
  points?: number
  bonusPoints?: number
  /** Shekel amount of the wallet action (always positive). */
  amount?: number
  /** Signed shekel change applied to the balance (used for cancellations). */
  balanceDelta?: number
  /** Recipient's wallet balance after the action. */
  balance?: number
  description?: string | null
}

type Text = { title: string; titleHe: string; message: string; messageHe: string }

function displayName(p: Person) {
  return p.name?.trim() || '?'
}

export function formatNis(n: number) {
  const abs = Math.abs(n)
  const s = Number.isInteger(abs) ? String(abs) : abs.toFixed(2)
  return `₪${s}`
}

function signed(n: number) {
  return `${n < 0 ? '-' : '+'}${formatNis(n)}`
}

// Isolate signed values as LTR so the +/- sign stays in front inside Hebrew (RTL) text
const ltr = (s: string) => `\u2066${s}\u2069`

export function buildOnBehalfText(p: OnBehalfParams): Text {
  const a = displayName(p.actor)
  const subject = p.subject ?? ''
  const points = p.points ?? 0
  const bonusPoints = p.bonusPoints ?? 0
  const amount = formatNis(p.amount ?? 0)
  const desc = p.description?.trim()
  const descEn = desc ? ` (${desc})` : ''
  const descHe = desc ? ` (${desc})` : ''
  const balEn = p.balance !== undefined ? ` New balance: ${p.balance < 0 ? '-' : ''}${formatNis(p.balance)}.` : ''
  const balHe = p.balance !== undefined ? ` יתרה חדשה: ${ltr(`${p.balance < 0 ? '-' : ''}${formatNis(p.balance)}`)}.` : ''
  const bonusEn = bonusPoints > 0 ? ` Bonus: +${bonusPoints} points!` : ''
  const bonusHe = bonusPoints > 0 ? ` בונוס: ${ltr(`+${bonusPoints}`)} נקודות!` : ''

  switch (p.kind) {
    case 'POINTS_ADDED':
      return {
        title: `+${points} points`,
        titleHe: `${ltr(`+${points}`)} נקודות`,
        message: `${a} recorded "${subject}" for you: +${points} points.${bonusEn}`,
        messageHe: `${a} רשם/ה עבורך את "${subject}": ${ltr(`+${points}`)} נקודות.${bonusHe}`,
      }
    case 'POINTS_REMOVED':
      return {
        title: `-${points} points`,
        titleHe: `${ltr(`-${points}`)} נקודות`,
        message: `${a} cancelled "${subject}" for you: -${points} points.`,
        messageHe: `${a} ביטל/ה עבורך את "${subject}": ${ltr(`-${points}`)} נקודות.`,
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
          ? `${a} סימן/ה עבורך את "${subject}" כבוצעה: ${ltr(`+${points}`)} נקודות.${bonusHe}`
          : `${a} סימן/ה עבורך את "${subject}" כבוצעה.${bonusHe}`,
      }
    case 'TASK_UNCOMPLETED':
      return {
        title: 'Task reopened',
        titleHe: 'משימה נפתחה מחדש',
        message: `${a} marked "${subject}" as not done.`,
        messageHe: `${a} סימן/ה את "${subject}" כלא בוצעה.`,
      }
    case 'WALLET_CREDIT':
      return {
        title: `+${amount} to your wallet`,
        titleHe: `${ltr(`+${amount}`)} לארנק`,
        message: `${a} added ${amount} to your wallet${descEn}.${balEn}`,
        messageHe: `${a} הוסיף/ה ${amount} לארנק שלך${descHe}.${balHe}`,
      }
    case 'WALLET_DEBIT':
      return {
        title: `-${amount} from your wallet`,
        titleHe: `${ltr(`-${amount}`)} מהארנק`,
        message: `${a} withdrew ${amount} from your wallet${descEn}.${balEn}`,
        messageHe: `${a} משך/ה ${amount} מהארנק שלך${descHe}.${balHe}`,
      }
    case 'WALLET_RECURRING':
      return {
        title: `Recurring payment +${amount}`,
        titleHe: `תשלום קבוע ${ltr(`+${amount}`)}`,
        message: `A recurring payment of ${amount} from ${a} was added to your wallet${descEn}.${balEn}`,
        messageHe: `תשלום קבוע בסך ${amount} מאת ${a} נוסף לארנק שלך${descHe}.${balHe}`,
      }
    case 'WALLET_TX_CANCELLED': {
      const delta = p.balanceDelta ?? 0
      return {
        title: 'Wallet transaction cancelled',
        titleHe: 'פעולה בארנק בוטלה',
        message: `${a} cancelled a wallet transaction of ${amount}${descEn}. Balance change: ${signed(delta)}.${balEn}`,
        messageHe: `${a} ביטל/ה פעולה בארנק בסך ${amount}${descHe}. שינוי ביתרה: ${ltr(signed(delta))}.${balHe}`,
      }
    }
    case 'WALLET_REQUEST_CREATED':
      return {
        title: 'Money request',
        titleHe: 'בקשת כסף',
        message: `${a} is requesting ${amount}${descEn}.`,
        messageHe: `${a} מבקש/ת ${amount}${descHe}.`,
      }
    case 'WALLET_REQUEST_APPROVED':
      return {
        title: 'Request approved',
        titleHe: 'הבקשה אושרה',
        message: `${a} approved your request for ${amount}${descEn}. The money was added to your wallet.${balEn}`,
        messageHe: `${a} אישר/ה את בקשתך לסך ${amount}${descHe}. הכסף נוסף לארנק שלך.${balHe}`,
      }
    case 'WALLET_REQUEST_DENIED':
      return {
        title: 'Request declined',
        titleHe: 'הבקשה נדחתה',
        message: `${a} declined your request for ${amount}${descEn}.`,
        messageHe: `${a} דחה/תה את בקשתך לסך ${amount}${descHe}.`,
      }
  }
}

async function withNames(people: Person[]): Promise<Person[]> {
  const missing = people.filter(p => !p.name).map(p => p.id)
  if (missing.length === 0) return people
  const rows: { id: string; name: string | null }[] =
    (await prisma.user.findMany({ where: { id: { in: missing } }, select: { id: true, name: true } })) ?? []
  const byId = new Map(rows.map(r => [r.id, r.name]))
  return people.map(p => (p.name ? p : { ...p, name: byId.get(p.id) ?? null }))
}

/**
 * Notifies the target(s) about an action `actor` performed for them, and sends `actor`
 * one confirmation that quotes the exact notification that was delivered.
 * Never throws: a notification failure must not fail the action itself.
 */
export async function notifyOnBehalf(params: OnBehalfParams): Promise<void> {
  try {
    const rawTargets = (Array.isArray(params.target) ? params.target : [params.target])
      .filter(t => t.id !== params.actor.id)
    if (rawTargets.length === 0) return

    const [actor, ...targets] = await withNames([params.actor, ...rawTargets])
    const text = buildOnBehalfText({ ...params, actor })
    const names = targets.map(displayName).join(', ')
    const metadata = JSON.stringify({
      kind: params.kind,
      actorId: actor.id,
      targetIds: targets.map(t => t.id),
      subject: params.subject ?? null,
      points: params.points ?? 0,
      bonusPoints: params.bonusPoints ?? 0,
      amount: params.amount ?? null,
      balance: params.balance ?? null,
    })

    for (const t of targets) {
      await prisma.notification.create({
        data: { userId: t.id, type: params.kind, ...text, metadata },
      })
    }
    await prisma.notification.create({
      data: {
        userId: actor.id,
        type: SENT_CONFIRMATION,
        title: `Notification sent to ${names}`,
        titleHe: `נשלחה התראה אל ${names}`,
        message: `"${text.message}"`,
        messageHe: `"${text.messageHe}"`,
        metadata,
      },
    })
  } catch (err) {
    console.error('notifyOnBehalf failed', err)
  }
}
