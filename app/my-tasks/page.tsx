"use client"
import React, { useEffect, useState, useCallback, useRef } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useLang } from '@/lib/language-context'
import { t } from '@/lib/i18n'
import { useConfirm } from '@/components/ui/ConfirmProvider'
import { Activity, UserTask, FamilyMember, Star, generateStars } from '@/components/tasks/shared'
import { TaskSection } from '@/components/tasks/TaskSection'
import { AddTaskModal } from '@/components/tasks/AddTaskModal'
import { FamilyProgress } from '@/components/tasks/FamilyProgress'
import { MemberPicker } from '@/components/tasks/MemberPicker'
import { BonusCelebration } from '@/components/tasks/BonusCelebration'

export default function MyTasksPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const { lang } = useLang()
  const { confirm } = useConfirm()
  const sessionUser = session?.user as any
  const userId = sessionUser?.id
  const householdId = sessionUser?.householdId
  const userRole = sessionUser?.role
  const userIsManager = userRole === 'ADMIN' || userRole === 'MANAGER'

  const [tasks, setTasks] = useState<UserTask[]>([])
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [activities, setActivities] = useState<Activity[]>([])
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  // Add task modal
  const [showModal, setShowModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [assignTo, setAssignTo] = useState<string>('')
  const [selectedActivityId, setSelectedActivityId] = useState<string>('')
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [newPoints, setNewPoints] = useState<string>('')
  const [saving, setSaving] = useState(false)

  // Bonus animation
  const [showBonus, setShowBonus] = useState(false)
  const [stars] = useState<Star[]>(() => generateStars(18))
  const bonusTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const viewedUserId = selectedMemberId || userId

  const loadTasks = useCallback(async () => {
    if (!viewedUserId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/my-tasks?userId=${viewedUserId}`)
      if (res.ok) setTasks(await res.json())
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }, [viewedUserId])

  useEffect(() => {
    if (status === 'loading') return
    if (status !== 'authenticated') { router.push('/auth/login'); return }
    if (!householdId) return
    loadTasks()
  }, [status, loadTasks, householdId, router])

  useEffect(() => {
    if (!userIsManager || !householdId) return
    fetch(`/api/users?householdId=${householdId}`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setMembers(data) })
      .catch(() => {})
  }, [userIsManager, householdId])

  useEffect(() => {
    if (!userIsManager) return
    fetch('/api/activities')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setActivities(data) })
      .catch(() => {})
  }, [userIsManager])

  // Split tasks
  const managerTasks = tasks.filter(t => t.assignedById !== t.assignedToId)
  const selfTasks = tasks.filter(t => t.assignedById === t.assignedToId)

  const managerDone = managerTasks.filter(t => t.isCompleted).length
  const managerTotal = managerTasks.length
  const progress = managerTotal > 0 ? (managerDone / managerTotal) * 100 : 0
  const allManagerDone = managerTotal > 0 && managerDone === managerTotal

  async function toggleTask(task: UserTask) {
    setToggling(task.id)
    try {
      const res = await fetch('/api/my-tasks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: task.id, isCompleted: !task.isCompleted })
      })
      if (res.ok) {
        const { task: updated, bonusGranted } = await res.json()
        setTasks(prev => prev.map(t => t.id === updated.id ? updated : t))
        if (bonusGranted) triggerBonusAnimation()
      }
    } catch { /* ignore */ }
    finally { setToggling(null) }
  }

  function triggerBonusAnimation() {
    setShowBonus(true)
    if (bonusTimer.current) clearTimeout(bonusTimer.current)
    bonusTimer.current = setTimeout(() => setShowBonus(false), 3800)
  }

  async function deleteTask(task: UserTask) {
    const isSelf = task.assignedById === task.assignedToId
    const confirmMsg = isSelf
      ? t(lang, 'deleteTaskConfirm')(task.title)
      : t(lang, 'cancelAssignmentConfirm')(task.title)
    if (!(await confirm({ title: confirmMsg, danger: true }))) return
    setDeleting(task.id)
    try {
      const res = await fetch(`/api/my-tasks?id=${task.id}`, { method: 'DELETE' })
      if (res.ok) setTasks(prev => prev.filter(t => t.id !== task.id))
    } catch { /* ignore */ }
    finally { setDeleting(null) }
  }

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault()
    if (!newTitle.trim()) return
    setSaving(true)
    try {
      const res = await fetch('/api/my-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDesc.trim() || undefined,
          assignedToId: assignTo || viewedUserId,
          activityId: selectedActivityId || undefined,
          points: (!selectedActivityId && newPoints) ? parseInt(newPoints, 10) : undefined
        })
      })
      if (res.ok) {
        const task = await res.json()
        setTasks(prev => [task, ...prev])
        setShowModal(false)
        setNewTitle('')
        setNewDesc('')
        setAssignTo('')
        setSelectedActivityId('')
        setNewPoints('')
      }
    } catch { /* ignore */ }
    finally { setSaving(false) }
  }

  // Unique categories derived from activities list
  const uniqueCategories = Array.from(new Set(activities.map(a => a.category.name)))

  function openModal() {
    setNewTitle('')
    setNewDesc('')
    setAssignTo(viewedUserId || '')
    setSelectedActivityId('')
    setSelectedCategory('')
    setShowModal(true)
  }

  if (status === 'loading') {
    return (
      <div style={{ textAlign: 'center', padding: '80px 0', color: '#666' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
        <div style={{ fontSize: '16px', fontWeight: '600' }}>{t(lang, 'loading')}</div>
      </div>
    )
  }

  const viewedMember = members.find(m => m.id === viewedUserId)
  const viewedName = viewedMember?.name || sessionUser?.name || ''

  return (
    <>
      {/* Keyframe styles */}
      <style>{`
        @keyframes starFly {
          0%   { transform: translateY(0) scale(1) rotate(0deg); opacity: 1; }
          60%  { opacity: 1; }
          100% { transform: translateY(-85vh) scale(0.4) rotate(360deg); opacity: 0; }
        }
        @keyframes bonusPop {
          0%   { transform: scale(0.4) translateY(30px); opacity: 0; }
          50%  { transform: scale(1.12) translateY(-8px); opacity: 1; }
          75%  { transform: scale(0.95) translateY(0); }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        @keyframes bonusFade {
          0%   { opacity: 1; }
          70%  { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes progressGlow {
          0%, 100% { box-shadow: 0 0 6px rgba(102,126,234,0.4); }
          50%       { box-shadow: 0 0 16px rgba(102,126,234,0.8); }
        }
      `}</style>

      {/* Bonus overlay */}
      {showBonus && (
        <BonusCelebration stars={stars} lang={lang} />
      )}

      <div style={{
        maxWidth: '800px', margin: '0 auto',
        padding: 'clamp(16px, 4vw, 28px) clamp(12px, 3vw, 20px)',
        paddingBottom: '100px'
      }}>
        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h1 style={{ margin: '0 0 4px', fontSize: 'clamp(22px, 5.5vw, 28px)', fontWeight: '900', color: '#1F2937' }}>
                {t(lang, 'myTasksTitle')}
              </h1>
              <p style={{ margin: 0, color: '#6B7280', fontSize: 'clamp(13px, 3vw, 14px)' }}>
                {t(lang, 'myTasksSubtitle')}
              </p>
            </div>
            <button onClick={openModal} style={{
              padding: '10px 20px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white', border: 'none', borderRadius: '12px',
              fontSize: 'clamp(13px, 3vw, 15px)', fontWeight: '700',
              cursor: 'pointer', boxShadow: '0 4px 14px rgba(102,126,234,0.4)',
              WebkitTapHighlightColor: 'transparent'
            }}>
              {t(lang, 'addTask')}
            </button>
          </div>
        </div>

        {/* Manager member selector */}
        {userIsManager && members.length > 1 && (
          <MemberPicker
            lang={lang}
            setSelectedMemberId={setSelectedMemberId}
            selectedMemberId={selectedMemberId}
            sessionUser={sessionUser}
            members={members}
            userId={userId}
            viewedName={viewedName}
          />
        )}

        {/* Progress bar for manager-assigned tasks */}
        {managerTotal > 0 && (
          <FamilyProgress
            allManagerDone={allManagerDone}
            lang={lang}
            managerDone={managerDone}
            managerTotal={managerTotal}
            progress={progress}
          />
        )}

        {loading && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#9CA3AF', fontSize: '15px' }}>
            ⏳ {t(lang, 'loading')}
          </div>
        )}

        {!loading && (
          <>
            {/* Manager-assigned tasks */}
            <TaskSection
              title={t(lang, 'myTasksManagerSection') as string}
              tasks={managerTasks}
              emptyMsg={t(lang, 'myTasksEmptyManager') as string}
              sessionUserId={userId}
              userIsManager={userIsManager}
              toggling={toggling}
              deleting={deleting}
              onToggle={toggleTask}
              onDelete={deleteTask}
              accentColor="#667eea"
            />

            <div style={{ height: '24px' }} />

            {/* Self-assigned tasks */}
            <TaskSection
              title={t(lang, 'myTasksSelfSection') as string}
              tasks={selfTasks}
              emptyMsg={t(lang, 'myTasksEmptySelf') as string}
              sessionUserId={userId}
              userIsManager={userIsManager}
              toggling={toggling}
              deleting={deleting}
              onToggle={toggleTask}
              onDelete={deleteTask}
              accentColor="#10B981"
            />
          </>
        )}
      </div>

      {/* Add Task Modal */}
      {showModal && (
        <AddTaskModal
          setShowModal={setShowModal}
          lang={lang}
          handleAddTask={handleAddTask}
          userIsManager={userIsManager}
          activities={activities}
          setSelectedCategory={setSelectedCategory}
          setSelectedActivityId={setSelectedActivityId}
          selectedCategory={selectedCategory}
          uniqueCategories={uniqueCategories}
          selectedActivityId={selectedActivityId}
          newTitle={newTitle}
          setNewTitle={setNewTitle}
          newDesc={newDesc}
          setNewDesc={setNewDesc}
          assignTo={assignTo}
          userId={userId}
          newPoints={newPoints}
          setNewPoints={setNewPoints}
          members={members}
          setAssignTo={setAssignTo}
          saving={saving}
        />
      )}
    </>
  )
}
