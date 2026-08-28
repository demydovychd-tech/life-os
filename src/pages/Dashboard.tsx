import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import type { Goal } from '../lib/database.types'

export default function Dashboard() {
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('goals')
      .select('*')
      .then(({ data }) => {
        setGoals((data as Goal[]) ?? [])
        setLoading(false)
      })
  }, [])

  const active = goals.filter((g) => g.status === 'active')
  const done = goals.filter((g) => g.status === 'done')
  const avgProgress = active.length
    ? Math.round(active.reduce((sum, g) => sum + g.progress, 0) / active.length)
    : 0

  if (loading) return <div className="loading">Загрузка…</div>

  return (
    <div className="dashboard-page">
      <h2>Обзор</h2>

      <div className="stat-grid">
        <div className="stat-card">
          <span className="stat-value">{active.length}</span>
          <span className="stat-label">Активных целей</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{done.length}</span>
          <span className="stat-label">Завершённых</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{avgProgress}%</span>
          <span className="stat-label">Средний прогресс</span>
        </div>
      </div>

      <div className="dashboard-links">
        <Link to="/goals" className="dashboard-link-card">
          <span className="sidebar-icon">⚑</span>
          <span>Перейти к целям</span>
        </Link>
        <Link to="/map" className="dashboard-link-card">
          <span className="sidebar-icon">✲</span>
          <span>Открыть Mind Map</span>
        </Link>
        <Link to="/planning" className="dashboard-link-card">
          <span className="sidebar-icon">☷</span>
          <span>Планирование</span>
        </Link>
      </div>
    </div>
  )
}
