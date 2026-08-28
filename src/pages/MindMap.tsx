import { useCallback, useEffect, useState } from 'react'
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Node,
} from 'reactflow'
import 'reactflow/dist/style.css'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/AuthContext'
import type { Goal, MapNode } from '../lib/database.types'

const PALETTE = ['#8b7cf6', '#6ee7c8', '#f6b26b', '#f47c7c', '#5b9cf6', '#8b95ab']

function toFlowNode(n: MapNode): Node {
  return {
    id: n.id,
    position: { x: n.pos_x, y: n.pos_y },
    data: { label: n.label },
    type: n.parent_id ? undefined : 'input',
    style: {
      background: n.color,
      color: '#0b0f1a',
      fontWeight: 600,
      border: 'none',
      borderRadius: 10,
    },
  }
}

export default function MindMap() {
  const { user } = useAuth()
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])
  const [rawNodes, setRawNodes] = useState<MapNode[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [newLabel, setNewLabel] = useState('')
  const [addingNode, setAddingNode] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    const [{ data: nodeData, error: nodesError }, { data: goalData, error: goalsError }] = await Promise.all([
      supabase.from('map_nodes').select('*'),
      supabase.from('goals').select('*'),
    ])
    if (nodesError || goalsError) {
      console.error('MindMap load failed:', nodesError, goalsError)
      setError((nodesError ?? goalsError)!.message)
    }
    const list = (nodeData as MapNode[]) ?? []
    setRawNodes(list)
    setGoals((goalData as Goal[]) ?? [])
    setNodes(list.map(toFlowNode))
    setEdges(
      list
        .filter((n) => n.parent_id)
        .map((n) => ({ id: `${n.parent_id}-${n.id}`, source: n.parent_id!, target: n.id }))
    )
  }

  useEffect(() => {
    load()
  }, [])

  const onConnect = useCallback(
    async (connection: Connection) => {
      setEdges((eds) => addEdge(connection, eds))
      if (connection.source && connection.target) {
        await supabase
          .from('map_nodes')
          .update({ parent_id: connection.source })
          .eq('id', connection.target)
        setRawNodes((rs) =>
          rs.map((r) => (r.id === connection.target ? { ...r, parent_id: connection.source } : r))
        )
      }
    },
    [setEdges]
  )

  async function submitNewNode(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const label = newLabel.trim()
    if (!label) return
    if (!user) {
      setError('Сессия не активна — перезайди в приложение.')
      return
    }
    const { data, error: insertError } = await supabase
      .from('map_nodes')
      .insert({ label, user_id: user.id, pos_x: 100 + Math.random() * 400, pos_y: 100 + Math.random() * 300 })
      .select()
      .single()
    if (insertError) {
      console.error('addNode failed:', insertError)
      setError(insertError.message)
      return
    }
    const n = data as MapNode
    setRawNodes((rs) => [...rs, n])
    setNodes((ns) => [...ns, toFlowNode(n)])
    setNewLabel('')
    setAddingNode(false)
  }

  async function onNodeDragStop(_: unknown, node: Node) {
    const { error: updateError } = await supabase
      .from('map_nodes')
      .update({ pos_x: node.position.x, pos_y: node.position.y })
      .eq('id', node.id)
    if (updateError) {
      console.error('drag save failed:', updateError)
      setError(updateError.message)
    }
  }

  async function setColor(nodeId: string, color: string) {
    const { error: updateError } = await supabase.from('map_nodes').update({ color }).eq('id', nodeId)
    if (updateError) {
      console.error('setColor failed:', updateError)
      setError(updateError.message)
      return
    }
    setRawNodes((rs) => rs.map((r) => (r.id === nodeId ? { ...r, color } : r)))
    setNodes((ns) => ns.map((n) => (n.id === nodeId ? toFlowNode({ ...rawNodes.find((r) => r.id === nodeId)!, color }) : n)))
  }

  async function setGoalLink(nodeId: string, goalId: string | null) {
    const { error: updateError } = await supabase.from('map_nodes').update({ goal_id: goalId }).eq('id', nodeId)
    if (updateError) {
      console.error('setGoalLink failed:', updateError)
      setError(updateError.message)
      return
    }
    setRawNodes((rs) => rs.map((r) => (r.id === nodeId ? { ...r, goal_id: goalId } : r)))
  }

  const selectedNode = rawNodes.find((n) => n.id === selectedId) ?? null
  const linkedGoal = selectedNode?.goal_id ? goals.find((g) => g.id === selectedNode.goal_id) ?? null : null

  return (
    <div className="mindmap-page">
      <div className="mindmap-toolbar">
        {addingNode ? (
          <form onSubmit={submitNewNode} className="goal-form">
            <input
              autoFocus
              placeholder="Название узла…"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
            <button type="submit">Добавить</button>
            <button
              type="button"
              className="status-toggle"
              onClick={() => {
                setAddingNode(false)
                setNewLabel('')
              }}
            >
              Отмена
            </button>
          </form>
        ) : (
          <button onClick={() => setAddingNode(true)}>+ Добавить узел</button>
        )}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="mindmap-body">
        <div className="mindmap-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDragStop={onNodeDragStop}
            onNodeClick={(_, node) => setSelectedId(node.id)}
            onPaneClick={() => setSelectedId(null)}
            fitView
          >
            <Background color="#2a3348" gap={16} />
            <Controls />
            <MiniMap
              style={{ background: '#151d2e' }}
              maskColor="rgba(11, 15, 26, 0.7)"
              nodeColor={(n) => (n.style?.background as string) ?? '#8b7cf6'}
            />
          </ReactFlow>
        </div>

        {selectedNode && (
          <div className="node-panel">
            <div className="node-panel-title">{selectedNode.label}</div>

            <div className="node-panel-label">Цвет</div>
            <div className="color-swatches">
              {PALETTE.map((c) => (
                <button
                  key={c}
                  className={`swatch ${selectedNode.color === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setColor(selectedNode.id, c)}
                />
              ))}
            </div>

            <div className="node-panel-label">Связанная цель</div>
            <select
              value={selectedNode.goal_id ?? ''}
              onChange={(e) => setGoalLink(selectedNode.id, e.target.value || null)}
            >
              <option value="">Без цели</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>

            {linkedGoal && (
              <div className="node-goal-progress">
                <div className="progress-bar">
                  <div className="progress-bar-fill" style={{ width: `${linkedGoal.progress}%` }} />
                </div>
                <span>{linkedGoal.progress}%</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
