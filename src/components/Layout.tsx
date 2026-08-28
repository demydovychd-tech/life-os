import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/AuthContext'

export default function Layout() {
  const { signOut, user } = useAuth()

  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="brand">Life OS</span>
        <button className="signout" onClick={signOut}>
          Выйти
        </button>
      </header>

      <main className="app-content">
        <Outlet />
      </main>

      <nav className="app-nav">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
          Цели
        </NavLink>
        <NavLink to="/map" className={({ isActive }) => (isActive ? 'active' : '')}>
          Mind Map
        </NavLink>
      </nav>
      {user && <span className="user-email">{user.email}</span>}
    </div>
  )
}
