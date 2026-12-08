import { useEffect } from 'react'
import { supabase } from '../lib/supabase'

export type LiveFocusSession = {
  id: string
  title: string
  subject_name: string
  starts_at: string
  duration_minutes: number
}

export default function StudentLiveSessionFocus({ userId, onChange }: {
  userId: string | null
  onChange: (session: LiveFocusSession | null) => void
}) {
  useEffect(() => {
    const client = supabase
    if (!client || !userId) { onChange(null); return }
    let active = true
    const cacheKey = 'studyspace:live-focus:' + userId
    try { const cached = localStorage.getItem(cacheKey); if (cached) onChange(JSON.parse(cached) as LiveFocusSession) } catch {}
    const refresh = async () => {
      const { data: memberships, error: membershipError } = await client
        .from('class_session_members').select('session_id').eq('learner_id', userId)
      if (!active || membershipError) return
      const ids = (memberships || []).map(row => row.session_id).filter(Boolean)
      if (!ids.length) { try { localStorage.removeItem(cacheKey) } catch {}; onChange(null); return }
      const { data, error } = await client.from('class_sessions')
        .select('id,title,subject_name,starts_at,duration_minutes,status')
        .in('id', ids).eq('status', 'live')
        .order('starts_at', { ascending: false }).limit(1)
      if (!active || error) return
      const session = data?.[0]
      const next = session ? {
        id: session.id,
        title: session.title || 'Live tutor session',
        subject_name: session.subject_name || 'Learning session',
        starts_at: session.starts_at,
        duration_minutes: Number(session.duration_minutes) || 0,
      } : null
      try { if (next) localStorage.setItem(cacheKey, JSON.stringify(next)); else localStorage.removeItem(cacheKey) } catch {}
      onChange(next)
    }
    void refresh()
    const channel = client.channel('student-live-focus-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'class_sessions' }, () => { void refresh() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'class_session_members', filter: 'learner_id=eq.' + userId }, () => { void refresh() })
      .subscribe()
    const onReconnect = () => { void refresh() }
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    window.addEventListener('online', onReconnect)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      active = false
      window.removeEventListener('online', onReconnect)
      document.removeEventListener('visibilitychange', onVisible)
      void client.removeChannel(channel)
    }
  }, [userId, onChange])
  return null
}
