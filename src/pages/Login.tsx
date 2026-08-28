import { useState } from 'react'
import { useAuth } from '../lib/AuthContext'

export default function Login() {
  const { signInWithOtp } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const { error } = await signInWithOtp(email)
    if (error) setError(error)
    else setSent(true)
  }

  return (
    <div className="auth-screen">
      <h1>Life OS</h1>
      <p className="subtitle">Операционная система твоей жизни</p>
      {sent ? (
        <p>Проверь почту — мы отправили ссылку для входа на {email}.</p>
      ) : (
        <form onSubmit={handleSubmit} className="auth-form">
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit">Войти по ссылке</button>
          {error && <p className="error">{error}</p>}
        </form>
      )}
    </div>
  )
}
