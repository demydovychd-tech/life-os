import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'
import VoiceAssistant from '../lib/VoiceAssistant'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: '⌂', end: true },
  { to: '/map', label: 'Mind Map', icon: '✲' },
  { to: '/goals', label: 'Цели', icon: '⚑' },
  { to: '/planning', label: 'Планирование', icon: '☷' },
  { to: '/diagnostics', label: 'Диагностика', icon: '⚙' },
]

export default function Layout() {
  const { signOut, user } = useAuth()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <span className="brand">Life OS</span>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <span className="sidebar-icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user && <span className="user-email">{user.email}</span>}
          <button className="signout" onClick={signOut}>
            Выйти
          </button>
        </div>
      </aside>

      <main className="app-content">
        <Outlet />
      </main>

      <VoiceAssistant />
    </div>
  )
}
