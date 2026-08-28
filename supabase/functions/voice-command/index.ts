// Supabase Edge Function: parses a spoken/typed command into a structured
// app action using OpenAI function calling. The OpenAI key stays server-side.
import { createClient } from 'jsr:@supabase/supabase-js@2'

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY')!
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
}

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'create_goal',
      description: 'Create a new goal for the user.',
      parameters: {
        type: 'object',
        properties: { title: { type: 'string' } },
        required: ['title'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_goal_progress',
      description: "Update an existing goal's progress percentage, matched by title.",
      parameters: {
        type: 'object',
        properties: {
          goal_title: { type: 'string', description: 'Title (or close match) of the goal to update.' },
          progress: { type: 'number', description: '0-100' },
        },
        required: ['goal_title', 'progress'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'complete_goal',
      description: 'Mark an existing goal as done, matched by title.',
      parameters: {
        type: 'object',
        properties: { goal_title: { type: 'string' } },
        required: ['goal_title'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'create_map_node',
      description: 'Create a new node on the mind map.',
      parameters: {
        type: 'object',
        properties: { label: { type: 'string' } },
        required: ['label'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'navigate',
      description: 'Switch the app to a different section.',
      parameters: {
        type: 'object',
        properties: {
          route: { type: 'string', enum: ['dashboard', 'map', 'goals', 'planning'] },
        },
        required: ['route'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'answer',
      description: 'Answer the user in natural language when no app action is needed (e.g. they asked a question about their goals).',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string' } },
        required: ['text'],
      },
    },
  },
]

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })

  const authHeader = req.headers.get('Authorization') ?? ''
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const { text } = await req.json()
  if (!text || typeof text !== 'string') {
    return new Response(JSON.stringify({ error: 'Missing text' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const { data: goals } = await supabase.from('goals').select('title, progress, status')
  const goalsSummary = (goals ?? [])
    .map((g) => `- ${g.title} (${g.status}, ${g.progress}%)`)
    .join('\n')

  const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `Ты — голосовой ассистент приложения Life OS (цели, прогресс, mind map). Пользователь говорит команду на русском. Выбери ОДИН подходящий инструмент и вызови его. Если это не команда, а вопрос или неясная фраза — используй answer. Текущие цели пользователя:\n${goalsSummary || '(целей пока нет)'}`,
        },
        { role: 'user', content: text },
      ],
      tools: TOOLS,
      tool_choice: 'required',
    }),
  })

  if (!openaiRes.ok) {
    const errText = await openaiRes.text()
    return new Response(JSON.stringify({ error: 'OpenAI request failed', detail: errText }), {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  const completion = await openaiRes.json()
  const toolCall = completion.choices?.[0]?.message?.tool_calls?.[0]
  if (!toolCall) {
    return new Response(JSON.stringify({ error: 'No tool call returned' }), {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  let action
  try {
    action = { type: toolCall.function.name, args: JSON.parse(toolCall.function.arguments) }
  } catch {
    return new Response(JSON.stringify({ error: 'Malformed tool arguments' }), {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({ action }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
})
