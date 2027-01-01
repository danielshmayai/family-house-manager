"use client"
import React from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useLang } from '@/lib/language-context'
import { t } from '@/lib/i18n'
import PageHeader from '@/components/ui/PageHeader'
import { PushRow } from '@/components/PushRow'
import { HubRow } from '@/components/HubRow'
import { signOutDevice } from '@/lib/pushClient'
import Card from '@/components/ui/Card'
import WelcomeModal from '@/components/WelcomeModal'
import WhatsNewModal from '@/components/WhatsNewModal'
import { LATEST_VERSION, WHATS_NEW_STORAGE_KEY } from '@/lib/changelog'

type HubLink = {
  path: string
  icon: string
  label: string
  desc?: string
}

export default function MorePage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { lang, setLang } = useLang()
  const [showHelp, setShowHelp] = React.useState(false)
  const [showWhatsNew, setShowWhatsNew] = React.useState(false)

  React.useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login')
  }, [status, router])

  if (status !== 'authenticated') return null

  const sessionUser = session?.user as any
  const isManager = sessionUser?.role === 'ADMIN' || sessionUser?.role === 'MANAGER'
  const isProductAdmin = sessionUser?.email === (process.env.NEXT_PUBLIC_PRODUCT_ADMIN_EMAIL || 'danielshmayai@gmail.com')

  const managementLinks: HubLink[] = [
    { path: '/users', icon: '👥', label: t(lang, 'navFamily'), desc: t(lang, 'moreFamilyDesc') },
    { path: '/prizes', icon: '🎁', label: lang === 'he' ? 'חנות פרסים' : 'Prize store', desc: lang === 'he' ? 'מממשים נקודות בפרסים' : 'Spend points on prizes' },
    ...(isManager ? [
      { path: '/history', icon: '📜', label: t(lang, 'navHistory'), desc: t(lang, 'moreHistoryDesc') },
      { path: '/admin', icon: '⚙️', label: t(lang, 'navManage'), desc: t(lang, 'moreManageDesc') },
      { path: '/rotations', icon: '🔄', label: lang === 'he' ? 'תורנות' : 'Chore rotation', desc: lang === 'he' ? 'מטלה שעוברת בין בני המשפחה' : 'A chore that passes between members' },
    ] : []),
    ...(isProductAdmin ? [
      { path: '/product-admin', icon: '🛡️', label: t(lang, 'moreProductAdmin') },
    ] : []),
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-surface)' }}>
      <PageHeader title={t(lang, 'moreTitle')} subtitle={t(lang, 'moreSubtitle')} />

      <div style={{ maxWidth: 'var(--page-max-width)', margin: '0 auto', padding: 'clamp(16px,4vw,24px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card padding="sm">
          <p style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
            {t(lang, 'moreManagement')}
          </p>
          {managementLinks.map(link => (
            <HubRow
              key={link.path}
              icon={link.icon}
              label={link.label}
              desc={link.desc}
              onClick={() => router.push(link.path)}
            />
          ))}
        </Card>

        <Card padding="sm">
          <p style={{ margin: '0 0 4px', fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--color-muted)' }}>
            {t(lang, 'moreSettings')}
          </p>
          <HubRow
            icon="🌐"
            label={t(lang, 'moreLanguage')}
            onClick={() => setLang(lang === 'he' ? 'en' : 'he')}
            trailing={
              <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--color-brand)' }}>
                {lang === 'he' ? 'עברית → English' : 'English → עברית'}
              </span>
            }
          />
          <PushRow />
          <HubRow
            icon="❓"
            label={lang === 'he' ? 'עזרה ומדריך' : 'Help & Guide'}
            onClick={() => setShowHelp(true)}
          />
          <HubRow
            icon="🎉"
            label={t(lang, 'whatsNewOpen')}
            onClick={() => setShowWhatsNew(true)}
          />
          <HubRow
            icon="🚪"
            label={t(lang, 'signOut')}
            onClick={signOutDevice}
            trailing={<span aria-hidden="true" />}
          />
        </Card>
      </div>

      {showHelp && <WelcomeModal onClose={() => setShowHelp(false)} />}
      {showWhatsNew && (
        <WhatsNewModal onClose={() => {
          localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_VERSION)
          setShowWhatsNew(false)
        }} />
      )}
    </div>
  )
}
