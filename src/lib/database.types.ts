export type GoalStatus = 'active' | 'done' | 'archived'

export interface Goal {
  id: string
  user_id: string
  title: string
  description: string | null
  status: GoalStatus
  progress: number
  target_date: string | null
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  user_id: string
  goal_id: string | null
  title: string
  done: boolean
  due_date: string | null
  created_at: string
}

export interface MapNode {
  id: string
  user_id: string
  goal_id: string | null
  label: string
  color: string
  pos_x: number
  pos_y: number
  parent_id: string | null
  created_at: string
}
