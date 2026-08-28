import { useState } from 'react'
import { supabase } from '../lib/supabase'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

export default function Diagnostics() {
  const [log, setLog] = useState<string[]>([])

  function push(line: string) {
    setLog((l) => [...l, `${new Date().toLocaleTimeString()}  ${line}`])
  }

  async function testConfig() {
    push(`VITE_SUPABASE_URL = ${SUPABASE_URL || '(пусто!)'}`)
    push(`VITE_SUPABASE_ANON_KEY = ${SUPABASE_ANON_KEY ? SUPABASE_ANON_KEY.slice(0, 12) + '…' : '(пусто!)'}`)
  }

  async function testConnection() {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/`, {
        headers: { apikey: SUPABASE_ANON_KEY },
      })
      push(`REST ping: HTTP ${res.status} ${res.statusText}`)
    } catch (e) {
      push(`REST ping FAILED: ${String(e)}`)
    }
  }

  async function testSession() {
    const { data, error } = await supabase.auth.getSession()
    if (error) {
      push(`getSession error: ${JSON.stringify(error)}`)
      return
    }
    const s = data.session
    if (!s) {
      push('Сессия отсутствует (не залогинен)')
      return
    }
    push(`user: ${s.user.email} (${s.user.id})`)
    push(`token expires_at: ${new Date(s.expires_at! * 1000).toLocaleString()}`)
  }

  async function testInsert() {
    const { data: sessionData } = await supabase.auth.getSession()
    const userId = sessionData.session?.user.id
    if (!userId) {
      push('Нет userId в сессии — insert не выполнялся')
      return
    }
    const title = `Диагностика ${new Date().toLocaleTimeString()}`
    const { data, error } = await supabase.from('goals').insert({ title, user_id: userId }).select()
    if (error) {
      push(`INSERT FAILED: ${JSON.stringify(error, null, 2)}`)
    } else {
      push(`INSERT OK: ${JSON.stringify(data)}`)
    }
  }

  async function testVoiceFunction() {
    const { data, error } = await supabase.functions.invoke('voice-command', {
      body: { text: 'тест диагностики' },
    })
    if (error) {
      push(`voice-command FAILED: ${JSON.stringify(error, null, 2)}`)
    } else {
      push(`voice-command OK: ${JSON.stringify(data)}`)
    }
  }

  return (
    <div className="dashboard-page">
      <h2>Диагностика</h2>
      <p className="subtitle">
        Нажимай кнопки по очереди сверху вниз, потом сделай скриншот всего лога — это покажет
        точную причину любой проблемы.
      </p>

      <div className="dashboard-links">
        <button onClick={testConfig}>1. Показать конфигурацию</button>
        <button onClick={testConnection}>2. Проверить подключение к Supabase</button>
        <button onClick={testSession}>3. Проверить сессию входа</button>
        <button onClick={testInsert}>4. Тестовая запись цели в БД</button>
        <button onClick={testVoiceFunction}>5. Тестовый вызов голосовой функции</button>
      </div>

      <pre className="diagnostics-log">{log.join('\n') || 'Лог пуст — нажми кнопки выше.'}</pre>
    </div>
  )
}
