import { useCallback, useEffect, useRef, useState } from 'react'
import { ClassDetailModal } from './components/ClassDetailModal'
import { CreateClassModal } from './components/CreateClassModal'
import { Sidebar } from './components/Sidebar'
import { Toast } from './components/ui'
import { Topbar } from './components/Topbar'
import {
  initialAssignments,
  initialClasses,
  initialTodos,
  libraryFiles,
} from './data'
import { AssignmentsPage } from './pages/AssignmentsPage'
import { ClassesPage } from './pages/ClassesPage'
import { Classroom } from './pages/Classroom'
import { Dashboard } from './pages/Dashboard'
import { LibraryPage } from './pages/LibraryPage'
import { MessagesPage } from './pages/MessagesPage'
import { SchedulePage } from './pages/SchedulePage'
import {
  createClassRemote,
  fetchClasses,
  fetchTodos,
  isBackendReachable,
  setTodoDoneRemote,
} from './api/client'
import type { ClassItem, CreateClassInput, Page } from './types'
import './App.css'

const subjectVisuals: Record<string, { gradient: string; accent: string; icon: ClassItem['icon'] }> = {
  'Toán học': {
    gradient: 'linear-gradient(135deg, #0b5e50 0%, #0e8a72 48%, #b8e86a 100%)',
    accent: '#0e7c66',
    icon: 'math',
  },
  'Vật lý': {
    gradient: 'linear-gradient(135deg, #25324a 0%, #4b6a9b 55%, #b4c5ff 100%)',
    accent: '#4c7dff',
    icon: 'physics',
  },
  'Tiếng Anh': {
    gradient: 'linear-gradient(135deg, #4c1d95 0%, #c026d3 55%, #f9a8d4 100%)',
    accent: '#c026d3',
    icon: 'english',
  },
  'Ngữ văn': {
    gradient: 'linear-gradient(135deg, #7c2d12 0%, #d97706 52%, #fde68a 100%)',
    accent: '#d97706',
    icon: 'literature',
  },
  'Hóa học': {
    gradient: 'linear-gradient(135deg, #064e3b 0%, #0d9488 55%, #99f6e4 100%)',
    accent: '#0d9488',
    icon: 'chemistry',
  },
  'Lịch sử': {
    gradient: 'linear-gradient(135deg, #172554 0%, #2563eb 55%, #bfdbfe 100%)',
    accent: '#2563eb',
    icon: 'history',
  },
}

function App() {
  const [page, setPage] = useState<Page>('dashboard')
  const [classes, setClasses] = useState<ClassItem[]>(initialClasses)
  const [tasks, setTasks] = useState(initialTodos)
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedClass, setSelectedClass] = useState<ClassItem | null>(null)
  const [inClass, setInClass] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3600)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [page])

  // Ưu tiên dữ liệu thật từ backend; backend chưa chạy thì giữ dữ liệu mẫu bên dưới.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [remoteClasses, remoteTodos] = await Promise.all([fetchClasses(), fetchTodos()])
        if (cancelled) return
        if (remoteClasses.length > 0) setClasses(remoteClasses)
        if (remoteTodos.length > 0) setTasks(remoteTodos)
      } catch {
        // Backend chưa sẵn sàng: giao diện tiếp tục dùng mock data như trước.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const toggleTask = (id: string) => {
    const currentTask = tasks.find((task) => task.id === id)
    if (!currentTask) return
    const nextDone = !currentTask.done
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, done: nextDone } : task)),
    )
    if (isBackendReachable()) {
      setTodoDoneRemote(id, nextDone).catch(() => {
        setTasks((current) =>
          current.map((task) => (task.id === id ? { ...task, done: currentTask.done } : task)),
        )
        notify('Không đồng bộ được với máy chủ, đã hoàn tác thay đổi.')
      })
    }
  }

  const createClass = async (input: CreateClassInput) => {
    if (isBackendReachable()) {
      try {
        const created = await createClassRemote(input)
        setClasses((current) => [created, ...current])
        setCreateOpen(false)
        setPage('classes')
        notify(`Đã tạo lớp “${input.title}”.`)
        return
      } catch {
        notify('Không lưu được lớp lên máy chủ, đã tạo cục bộ trên trình duyệt.')
      }
    }
    const visual = subjectVisuals[input.subject] ?? subjectVisuals['Toán học']
    const newClass: ClassItem = {
      id: `class-${Date.now()}`,
      title: input.title,
      subject: input.subject,
      grade: input.grade,
      teacher: 'Thầy Hoàng Chung',
      schedule: 'Thứ 2, 4, 6',
      time: input.time,
      students: 0,
      capacity: 30,
      progress: 0,
      todo: 0,
      status: 'upcoming',
      gradient: visual.gradient,
      accent: visual.accent,
      pattern: (classes.length % 6) + 1,
      icon: visual.icon,
    }
    setClasses((current) => [newClass, ...current])
    setCreateOpen(false)
    setPage('classes')
    notify(`Đã tạo lớp “${input.title}”.`)
  }

  const openClass = (item: ClassItem) => {
    if (item.status === 'live') {
      setInClass(true)
      return
    }
    setSelectedClass(item)
  }

  if (inClass) {
    return (
      <>
        <Classroom
          onLeave={() => {
            setInClass(false)
            notify('Bạn đã rời lớp học. Tiến trình buổi học đã được lưu.')
          }}
          onNotify={notify}
        />
        {toast && <Toast message={toast} onClose={() => setToast(null)} />}
      </>
    )
  }

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        open={sidebarOpen}
        classCount={classes.length}
        assignmentCount={initialAssignments.filter((item) => item.status === 'grading').length}
        messageUnread={3}
        onNavigate={setPage}
        onCreate={() => setCreateOpen(true)}
        onNotify={notify}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="main-shell">
        <Topbar
          page={page}
          search={search}
          onSearch={setSearch}
          onMenu={() => setSidebarOpen(true)}
          onNotify={notify}
          onJoinClass={() => setInClass(true)}
        />

        <main className="page-stage" key={page}>
          {page === 'dashboard' && (
            <Dashboard
              classes={classes}
              tasks={tasks}
              search={search}
              onToggleTask={toggleTask}
              onOpenClass={openClass}
              onCreate={() => setCreateOpen(true)}
              onOpenClasses={() => setPage('classes')}
              onOpenAssignments={() => setPage('assignments')}
              onJoinClass={() => setInClass(true)}
              onNotify={notify}
            />
          )}
          {page === 'schedule' && (
            <SchedulePage
              onJoinClass={() => setInClass(true)}
              onNotify={notify}
            />
          )}
          {page === 'classes' && (
            <ClassesPage
              classes={classes}
              search={search}
              onOpenClass={openClass}
              onCreate={() => setCreateOpen(true)}
              onNotify={notify}
            />
          )}
          {page === 'assignments' && (
            <AssignmentsPage assignments={initialAssignments} onNotify={notify} />
          )}
          {page === 'library' && (
            <LibraryPage files={libraryFiles} onNotify={notify} />
          )}
          {page === 'messages' && <MessagesPage onNotify={notify} />}
        </main>
      </div>

      <CreateClassModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={createClass}
      />

      <ClassDetailModal
        open={Boolean(selectedClass)}
        item={selectedClass}
        onClose={() => setSelectedClass(null)}
        onJoin={(item) => {
          setSelectedClass(null)
          setInClass(true)
          notify(`Đang vào lớp “${item.title}”.`)
        }}
        onNotify={notify}
      />

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  )
}

export default App
