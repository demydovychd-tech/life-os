import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import type { Goal } from '../lib/database.types'

export default function Goals() {
  const { user } = useAuth()
  const [goals, setGoals] = useState<Goal[]>([])
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function loadGoals() {
    const { data } = await supabase
      .from('goals')
      .select('*')
      .order('created_at', { ascending: false })
    setGoals((data as Goal[]) ?? [])
    setLoading(false)
  }

  useEffect(() => {
    loadGoals()
    const handler = () => loadGoals()
    window.addEventListener('life-os:data-changed', handler)
    return () => window.removeEventListener('life-os:data-changed', handler)
  }, [])

  async function addGoal(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!title.trim()) return
    if (!user) {
      setError('Сессия не активна — перезайди в приложение.')
      return
    }
    const { error: insertError } = await supabase
      .from('goals')
      .insert({ title: title.trim(), user_id: user.id })
    if (insertError) {
      console.error('addGoal failed:', insertError)
      setError(insertError.message)
      return
    }
    setTitle('')
    loadGoals()
  }

  async function updateProgress(goal: Goal, progress: number) {
    await supabase.from('goals').update({ progress }).eq('id', goal.id)
    setGoals((gs) => gs.map((g) => (g.id === goal.id ? { ...g, progress } : g)))
  }

  async function toggleStatus(goal: Goal) {
    const status = goal.status === 'done' ? 'active' : 'done'
    await supabase.from('goals').update({ status }).eq('id', goal.id)
    setGoals((gs) => gs.map((g) => (g.id === goal.id ? { ...g, status } : g)))
  }

  if (loading) return <div className="loading">Загрузка…</div>

  return (
    <div className="dashboard">
      <h2>Цели</h2>
      <form onSubmit={addGoal} className="goal-form">
        <input
          placeholder="Новая цель…"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit">Добавить</button>
      </form>
      {error && <p className="error">{error}</p>}

      <div className="goal-list">
        {goals.length === 0 && <p className="empty">Пока нет целей. Добавь первую.</p>}
        {goals.map((goal) => (
          <div key={goal.id} className={`goal-card ${goal.status}`}>
            <div className="goal-card-header">
              <span className="goal-title">{goal.title}</span>
              <button className="status-toggle" onClick={() => toggleStatus(goal)}>
                {goal.status === 'done' ? '✓ Готово' : 'Отметить готовым'}
              </button>
            </div>
            <div className="progress-row">
              <input
                type="range"
                min={0}
                max={100}
                value={goal.progress}
                onChange={(e) => updateProgress(goal, Number(e.target.value))}
              />
              <span>{goal.progress}%</span>
            </div>
            <div className="progress-bar">
              <div className="progress-bar-fill" style={{ width: `${goal.progress}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
