export type Page =
  | 'dashboard'
  | 'schedule'
  | 'classes'
  | 'assignments'
  | 'library'
  | 'messages'

export type ClassStatus = 'live' | 'upcoming' | 'done'

export type ClassIcon =
  | 'math'
  | 'physics'
  | 'english'
  | 'literature'
  | 'chemistry'
  | 'history'

export interface ClassItem {
  id: string
  title: string
  subject: string
  grade: string
  teacher: string
  schedule: string
  time: string
  students: number
  capacity: number
  progress: number
  todo: number
  status: ClassStatus
  gradient: string
  accent: string
  pattern: number
  icon: ClassIcon
}

export type TodoType = 'grading' | 'attendance' | 'feedback' | 'planning'

export interface TodoItem {
  id: string
  title: string
  className: string
  due: string
  type: TodoType
  done: boolean
  urgent?: boolean
}

export interface ScheduleItem {
  id: string
  title: string
  className: string
  start: string
  end: string
  day: number
  room: string
  color: string
  status?: 'live' | 'upcoming'
}

export type AssignmentStatus = 'grading' | 'open' | 'closed'

export interface Assignment {
  id: string
  title: string
  className: string
  due: string
  submitted: number
  total: number
  status: AssignmentStatus
  type: string
}

export type FileType = 'pdf' | 'doc' | 'video' | 'slide' | 'image'

export interface LibraryFile {
  id: string
  name: string
  type: FileType
  size: string
  modified: string
  owner: string
  color: string
}

export interface ChatThread {
  id: string
  name: string
  preview: string
  time: string
  unread: number
  online?: boolean
  group?: boolean
}

export interface ChatMessage {
  id: string
  author: string
  text: string
  time: string
  mine?: boolean
}

export interface Participant {
  id: string
  name: string
  role: 'teacher' | 'student'
  mic: boolean
  hand?: boolean
  camera?: boolean
}

export interface CreateClassInput {
  title: string
  subject: string
  grade: string
  time: string
}
