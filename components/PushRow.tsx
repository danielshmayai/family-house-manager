'use client'
import React, { useEffect, useState } from 'react'
import { HubRow } from '@/components/HubRow'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { useLang } from '@/lib/language-context'
import { disablePush, enablePush, pushState, type PushState } from '@/lib/pushClient'

/** Turns notifications on this device on or off. Hidden where the browser has no push at all. */
export function PushRow() {
  const { lang } = useLang()
  const { alertDialog } = useConfirm()
  const he = lang === 'he'
  const [state, setState] = useState<PushState>('unsupported')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    pushState().then(setState).catch(() => setState('unsupported'))
  }, [])

  if (state === 'unsupported') return null

  async function toggle() {
    setBusy(true)
    try {
      setState(state === 'on' ? await disablePush() : await enablePush())
    } catch {
      await alertDialog({ title: he ? 'ההגדרה לא נשמרה. נסו שוב.' : 'Not saved. Try again.' })
    } finally {
      setBusy(false)
    }
  }

  const desc = {
    on: he ? 'המכשיר הזה מקבל התראות' : 'This device gets notifications',
    off: he ? 'קבלו התראה גם כשהאפליקציה סגורה' : 'Get notified even when the app is closed',
    blocked: he ? 'ההתראות חסומות. אפשרו אותן בהגדרות הדפדפן' : 'Blocked. Allow notifications in your browser settings',
    hint: he ? 'באייפון: שתפו ← "הוסף למסך הבית", ופתחו משם' : 'On iPhone: Share → Add to Home Screen, then open it from there',
  }[state]
  const canToggle = (state === 'on' || state === 'off') && !busy

  return (
    <HubRow
      icon="🔔"
      label={he ? 'התראות במכשיר הזה' : 'Notifications on this device'}
      desc={desc}
      onClick={canToggle ? toggle : undefined}
      trailing={state === 'on' || state === 'off' ? (
        <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--color-brand)' }}>
          {state === 'on' ? (he ? 'כבה' : 'Turn off') : (he ? 'הפעל' : 'Turn on')}
        </span>
      ) : <span aria-hidden="true" />}
    />
  )
}
