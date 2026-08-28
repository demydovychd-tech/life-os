import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './supabase'

type SpeechRecognitionLike = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  onresult: ((e: { results: { [i: number]: { [j: number]: { transcript: string } } }; length: number }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error?: string }) => void) | null
  onstart: (() => void) | null
}

function getSpeechRecognition(): SpeechRecognitionLike | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  return Ctor ? new Ctor() : null
}

const ROUTES: Record<string, string> = {
  dashboard: '/',
  map: '/map',
  goals: '/goals',
  planning: '/planning',
}

export default function VoiceAssistant() {
  const navigate = useNavigate()
  const [listening, setListening] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  async function runAction(action: { type: string; args: Record<string, unknown> }) {
    const { data: sessionData } = await supabase.auth.getSession()
    const userId = sessionData.session?.user.id
    if (!userId) {
      setStatus('Сессия не активна — перезайди в приложение')
      return
    }

    switch (action.type) {
      case 'create_goal': {
        const { error } = await supabase
          .from('goals')
          .insert({ title: action.args.title, user_id: userId })
        if (error) {
          console.error('create_goal failed:', error)
          setStatus(`Ошибка: ${error.message}`)
          break
        }
        setStatus(`Создал цель «${action.args.title}»`)
        window.dispatchEvent(new CustomEvent('life-os:data-changed'))
        break
      }
      case 'set_goal_progress': {
        const { data: matches } = await supabase
          .from('goals')
          .select('id, title')
          .ilike('title', `%${action.args.goal_title}%`)
          .limit(1)
        if (matches?.[0]) {
          await supabase.from('goals').update({ progress: action.args.progress }).eq('id', matches[0].id)
          setStatus(`Обновил прогресс «${matches[0].title}» до ${action.args.progress}%`)
          window.dispatchEvent(new CustomEvent('life-os:data-changed'))
        } else {
          setStatus(`Не нашёл цель «${action.args.goal_title}»`)
        }
        break
      }
      case 'complete_goal': {
        const { data: matches } = await supabase
          .from('goals')
          .select('id, title')
          .ilike('title', `%${action.args.goal_title}%`)
          .limit(1)
        if (matches?.[0]) {
          await supabase.from('goals').update({ status: 'done' }).eq('id', matches[0].id)
          setStatus(`Отметил «${matches[0].title}» как выполненную`)
          window.dispatchEvent(new CustomEvent('life-os:data-changed'))
        } else {
          setStatus(`Не нашёл цель «${action.args.goal_title}»`)
        }
        break
      }
      case 'create_map_node': {
        const { error } = await supabase.from('map_nodes').insert({
          label: action.args.label,
          user_id: userId,
          pos_x: 100 + Math.random() * 400,
          pos_y: 100 + Math.random() * 300,
        })
        if (error) {
          console.error('create_map_node failed:', error)
          setStatus(`Ошибка: ${error.message}`)
          break
        }
        setStatus(`Добавил узел «${action.args.label}» на карту`)
        window.dispatchEvent(new CustomEvent('life-os:data-changed'))
        navigate('/map')
        break
      }
      case 'navigate': {
        const route = ROUTES[action.args.route as string]
        if (route) navigate(route)
        setStatus(null)
        break
      }
      case 'answer': {
        setStatus(String(action.args.text))
        break
      }
      default:
        setStatus('Не понял команду')
    }
  }

  async function handleTranscript(text: string) {
    setStatus('Обрабатываю…')
    const { data, error } = await supabase.functions.invoke('voice-command', { body: { text } })
    if (error || !data?.action) {
      console.error('voice-command failed:', error, data)
      setStatus(`Не удалось обработать команду: ${error?.message ?? data?.error ?? 'неизвестная ошибка'}`)
      return
    }
    await runAction(data.action)
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    const recognition = getSpeechRecognition()
    if (!recognition) {
      setStatus('Голосовой ввод не поддерживается в этом браузере')
      return
    }
    recognition.lang = 'ru-RU'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onstart = () => {
      setListening(true)
      setStatus('Слушаю…')
    }
    recognition.onresult = (e) => {
      const transcript = e.results[e.length - 1]?.[0]?.transcript
      if (transcript) {
        setStatus(`Услышал: «${transcript}»`)
        handleTranscript(transcript)
      } else {
        setStatus('Не разобрал речь, попробуй ещё раз')
      }
    }
    recognition.onend = () => setListening(false)
    recognition.onerror = (e) => {
      console.error('SpeechRecognition error:', e)
      setListening(false)
      const reason =
        e.error === 'not-allowed' || e.error === 'permission-denied'
          ? 'Нет доступа к микрофону — разреши его в настройках браузера'
          : `Ошибка распознавания речи: ${e.error ?? 'неизвестно'}`
      setStatus(reason)
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch (err) {
      console.error('recognition.start() failed:', err)
      setStatus('Не удалось запустить микрофон')
    }
  }

  return (
    <div className="voice-assistant">
      <button
        className={`voice-mic ${listening ? 'listening' : ''}`}
        onClick={toggleListening}
        title="Голосовая команда"
      >
        🎙
      </button>
      {status && <div className="voice-status">{status}</div>}
    </div>
  )
}
