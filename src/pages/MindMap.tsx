import { useCallback, useEffect } from 'react'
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
import type { MapNode } from '../lib/database.types'

function toFlowNode(n: MapNode): Node {
  return {
    id: n.id,
    position: { x: n.pos_x, y: n.pos_y },
    data: { label: n.label },
    type: n.parent_id ? undefined : 'input',
  }
}

export default function MindMap() {
  const { user } = useAuth()
  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])

  async function load() {
    const { data } = await supabase.from('map_nodes').select('*')
    const list = (data as MapNode[]) ?? []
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
      }
    },
    [setEdges]
  )

  async function addNode() {
    if (!user) return
    const label = window.prompt('Название узла:')
    if (!label) return
    const { data, error } = await supabase
      .from('map_nodes')
      .insert({ label, user_id: user.id, pos_x: 100 + Math.random() * 400, pos_y: 100 + Math.random() * 300 })
      .select()
      .single()
    if (!error && data) {
      const n = data as MapNode
      setNodes((ns) => [...ns, toFlowNode(n)])
    }
  }

  async function onNodeDragStop(_: unknown, node: Node) {
    await supabase
      .from('map_nodes')
      .update({ pos_x: node.position.x, pos_y: node.position.y })
      .eq('id', node.id)
  }

  return (
    <div className="mindmap-page">
      <div className="mindmap-toolbar">
        <button onClick={addNode}>+ Добавить узел</button>
      </div>
      <div className="mindmap-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeDragStop={onNodeDragStop}
          fitView
        >
          <Background />
          <Controls />
          <MiniMap />
        </ReactFlow>
      </div>
    </div>
  )
}
