import { useCallback, useEffect, useRef, useState } from 'react'
import { ClassDetailModal } from './components/ClassDetailModal'
import { CreateClassModal } from './components/CreateClassModal'
import { HelpModal } from './components/HelpModal'
import { Sidebar } from './components/Sidebar'
import { Toast } from './components/ui'
import { Topbar } from './components/Topbar'
import { AdminPage } from './pages/AdminPage'
import { AssignmentsPage } from './pages/AssignmentsPage'
import { AuthPage } from './pages/AuthPage'
import { ClassesPage } from './pages/ClassesPage'
import { Classroom } from './pages/Classroom'
import { Dashboard } from './pages/Dashboard'
import { ExamsPage } from './pages/ExamsPage'
import { LibraryPage } from './pages/LibraryPage'
import { MessagesPage } from './pages/MessagesPage'
import { SchedulePage } from './pages/SchedulePage'
import {
  ApiError,
  createClassRemote,
  createTodo,
  deleteTodo,
  fetchAssignments,
  fetchClasses,
  fetchMaterials,
  fetchMe,
  fetchMyOrganizations,
  fetchThreads,
  fetchTodos,
  fetchWeekSchedule,
  hasStoredSession,
  loadSession,
  logout,
  setTodoDoneRemote,
} from './api/client'
import type {
  Assignment,
  AuthSession,
  ChatThread,
  ClassItem,
  CreateClassInput,
  CreateTodoInput,
  LibraryFile,
  Page,
  ScheduleItem,
  TodoItem,
} from './types'
import './App.css'

const dayLabels = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']

function App() {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession())
  const [booting, setBooting] = useState(() => hasStoredSession())
  const [page, setPage] = useState<Page>(() =>
    session?.user.role === 'ADMIN' ? 'admin' : 'dashboard',
  )
  const [classes, setClasses] = useState<ClassItem[]>([])
  const [tasks, setTasks] = useState<TodoItem[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [files, setFiles] = useState<LibraryFile[]>([])
  const [threads, setThreads] = useState<ChatThread[]>([])
  const [weekSchedule, setWeekSchedule] = useState<ScheduleItem[]>([])
  const [today] = useState(() => new Date())
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [selectedClass, setSelectedClass] = useState<ClassItem | null>(null)
  const [inClass, setInClass] = useState(false)
  const [activeSessionId, setActiveSessionId] = useState<string | number | null>(null)
  const [activeClass, setActiveClass] = useState<ClassItem | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  const notify = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3600)
  }, [])

  const resetWorkspaceState = useCallback(() => {
    setClasses([])
    setTasks([])
    setAssignments([])
    setFiles([])
    setThreads([])
    setWeekSchedule([])
    setSearch('')
    setSelectedClass(null)
    setCreateOpen(false)
    setAccountOpen(false)
    setInClass(false)
    setActiveSessionId(null)
    setActiveClass(null)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [page])

  // Xác thực lại phiên đã lưu khi tải trang; token hết hạn thì quay về trang đăng nhập.
  useEffect(() => {
    if (!booting) return
    let cancelled = false
    ;(async () => {
      try {
        const [user, orgsResult] = await Promise.all([
          fetchMe(),
          fetchMyOrganizations().catch(() => null),
        ])
        if (!cancelled) {
          setSession((current) => ({
            user,
            organizations: orgsResult ?? current?.organizations ?? [],
          }))
          if (user.role === 'ADMIN') {
            setPage('admin')
          }
        }
      } catch {
        if (!cancelled) {
          setSession(null)
          resetWorkspaceState()
        }
      } finally {
        if (!cancelled) setBooting(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [booting, resetWorkspaceState])

  useEffect(() => {
    const onExpired = () => {
      setSession(null)
      resetWorkspaceState()
      setPage('dashboard')
    }
    window.addEventListener('eduroom:session-expired', onExpired)
    return () => window.removeEventListener('eduroom:session-expired', onExpired)
  }, [resetWorkspaceState])

  // Trang quản trị mở cho ADMIN hệ thống và org-ADMIN đang ACTIVE trong ít nhất một tổ chức.
  useEffect(() => {
    if (!session || page !== 'admin') return
    const canManageOrganization = session.organizations.some(
      (org) => org.myRole === 'ADMIN' && (!org.myStatus || org.myStatus === 'ACTIVE'),
    )
    if (session.user.role !== 'ADMIN' && !canManageOrganization) {
      setPage('dashboard')
    }
  }, [page, session])

  const reloadData = useCallback(async () => {
    const [
      classesResult,
      todosResult,
      assignmentsResult,
      filesResult,
      threadsResult,
      scheduleResult,
    ] = await Promise.allSettled([
      fetchClasses(),
      fetchTodos(),
      fetchAssignments(),
      fetchMaterials(),
      fetchThreads(),
      fetchWeekSchedule(),
    ])
    if (classesResult.status === 'fulfilled') setClasses(classesResult.value)
    if (todosResult.status === 'fulfilled') setTasks(todosResult.value)
    if (assignmentsResult.status === 'fulfilled') setAssignments(assignmentsResult.value)
    if (filesResult.status === 'fulfilled') setFiles(filesResult.value)
    if (threadsResult.status === 'fulfilled') setThreads(threadsResult.value)
    if (scheduleResult.status === 'fulfilled') setWeekSchedule(scheduleResult.value)

    const failed = [
      classesResult,
      todosResult,
      assignmentsResult,
      filesResult,
      threadsResult,
      scheduleResult,
    ].find((result) => result.status === 'rejected')
    if (failed && failed.status === 'rejected') {
      const reason = failed.reason
      notify(reason instanceof ApiError ? reason.message : 'Không tải được dữ liệu từ máy chủ.')
    }
  }, [notify])

  const activeUserId = session?.user.id ?? null

  // Tải dữ liệu một lần duy nhất sau khi boot xong và có người dùng đăng nhập.
  useEffect(() => {
    if (booting || activeUserId === null) return
    void reloadData()
  }, [booting, activeUserId, reloadData])

  const toggleTask = (id: string) => {
    const currentTask = tasks.find((task) => task.id === id)
    if (!currentTask) return
    const nextDone = !currentTask.done
    setTasks((current) =>
      current.map((task) => (task.id === id ? { ...task, done: nextDone } : task)),
    )
    setTodoDoneRemote(id, nextDone).catch((error: unknown) => {
      setTasks((current) =>
        current.map((task) => (task.id === id ? { ...task, done: currentTask.done } : task)),
      )
      notify(error instanceof ApiError ? error.message : 'Không đồng bộ được với máy chủ.')
    })
  }

  const handleAddTodo = async (input: CreateTodoInput) => {
    try {
      const created = await createTodo(input)
      setTasks((current) => [created, ...current])
      notify(`Đã thêm việc “${created.title}”.`)
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Không thêm được việc cần làm.')
      throw error
    }
  }

  const handleDeleteTodo = async (id: string) => {
    const previous = tasks
    setTasks((current) => current.filter((task) => task.id !== id))
    try {
      await deleteTodo(id)
    } catch (error) {
      setTasks(previous)
      notify(error instanceof ApiError ? error.message : 'Không xóa được việc cần làm.')
    }
  }

  const createClass = async (input: CreateClassInput) => {
    try {
      const created = await createClassRemote({
        ...input,
        organizationId: input.organizationId ?? session?.organizations[0]?.id,
      })
      setClasses((current) => [created, ...current])
      setCreateOpen(false)
      setPage('classes')
      notify(`Đã tạo lớp “${input.title}”.`)
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Không tạo được lớp học.')
    }
  }

  const markThreadRead = useCallback((threadId: string) => {
    setThreads((current) =>
      current.map((thread) =>
        thread.id === threadId && thread.unread > 0 ? { ...thread, unread: 0 } : thread,
      ),
    )
  }, [])

  const signOut = async () => {
    await logout()
    setSession(null)
    resetWorkspaceState()
    setPage('dashboard')
    notify('Bạn đã đăng xuất khỏi EduRoom.')
  }

  const handleAuthenticated = (nextSession: AuthSession) => {
    setSession(nextSession)
    setPage(nextSession.user.role === 'ADMIN' ? 'admin' : 'dashboard')
  }

  const enterSession = useCallback(
    (sessionId: string | number | null, cls?: ClassItem | null) => {
      setActiveSessionId(sessionId)
      if (cls !== undefined) {
        setActiveClass(cls)
      } else if (sessionId != null) {
        const matchedSchedule = weekSchedule.find((s) => String(s.id) === String(sessionId))
        const matched = matchedSchedule
          ? classes.find(
              (c) =>
                c.title === matchedSchedule.className || c.grade === matchedSchedule.className,
            ) ?? null
          : null
        setActiveClass(matched)
      } else {
        setActiveClass(null)
      }
      setInClass(true)
    },
    [classes, weekSchedule],
  )

  const openClass = (item: ClassItem) => {
    if (item.status === 'live') {
      const liveSchedule = weekSchedule.find(
        (s) =>
          s.status === 'live' &&
          (s.className === item.title || s.className === item.grade),
      )
      enterSession(liveSchedule?.id ?? null, item)
      return
    }
    setSelectedClass(item)
  }

  if (booting) {
    return (
      <div className="app-boot">
        <span className="app-boot-mark">
          <span className="brand-mark">E</span>
        </span>
        <strong>EduRoom</strong>
        <p>Đang khôi phục phiên đăng nhập...</p>
      </div>
    )
  }

  if (!session) {
    return <AuthPage onAuthenticated={handleAuthenticated} />
  }

  if (inClass) {
    return (
      <>
        <Classroom
          user={session.user}
          sessionId={activeSessionId}
          classItem={activeClass}
          onLeave={() => {
            setInClass(false)
            setActiveSessionId(null)
            setActiveClass(null)
            void reloadData()
            notify('Bạn đã rời lớp học. Tiến trình buổi học đã được lưu.')
          }}
          onNotify={notify}
        />
        {toast && <Toast message={toast} onClose={() => setToast(null)} />}
      </>
    )
  }

  const organization = session.organizations[0]
  const todayIndex = (today.getDay() + 6) % 7
  const dd = String(today.getDate()).padStart(2, '0')
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const yyyy = today.getFullYear()
  const todayLabel = `${dayLabels[todayIndex]}, ${dd}/${mm}`
  const todayFullLabel = `${dayLabels[todayIndex]}, ${dd}/${mm}/${yyyy}`
  const nowClock = `${String(today.getHours()).padStart(2, '0')}:${String(today.getMinutes()).padStart(2, '0')}`
  const activeSessions = weekSchedule.filter((item) => item.status !== 'cancelled')
  const weekTotal = activeSessions.length
  const weekCompleted = activeSessions.filter(
    (item) => item.day < todayIndex || (item.day === todayIndex && item.end <= nowClock),
  ).length
  const todayItems = activeSessions.filter((item) => item.day === todayIndex)

  const nextSession =
    activeSessions.find((item) => item.status === 'live') ??
    todayItems.find((item) => item.end > nowClock) ??
    activeSessions.find((item) => item.day > todayIndex) ??
    null

  const matchedNextClass = nextSession
    ? classes.find(
        (c) => c.title === nextSession.className || c.grade === nextSession.className,
      ) ?? null
    : null

  const joinNextSession = () => {
    if (nextSession) {
      enterSession(nextSession.id, matchedNextClass)
    } else {
      const liveClass = classes.find((c) => c.status === 'live') ?? classes[0] ?? null
      enterSession(null, liveClass)
    }
  }

  const roleTheme =
    session.user.role === 'ADMIN'
      ? 'admin'
      : session.user.role === 'STUDENT' || session.user.role === 'PARENT'
        ? 'student'
        : 'teacher'

  const avgProgress =
    classes.length > 0
      ? Math.round(classes.reduce((sum, item) => sum + item.progress, 0) / classes.length)
      : 0

  const messageUnread = threads.reduce((total, thread) => total + thread.unread, 0)
  const assignmentBadgeCount =
    session.user.role === 'STUDENT' || session.user.role === 'PARENT'
      ? assignments.filter((item) => item.status === 'open').length
      : assignments.filter((item) => item.status === 'grading').length

  const canManageOrganization = session.organizations.some(
    (org) => org.myRole === 'ADMIN' && (!org.myStatus || org.myStatus === 'ACTIVE'),
  )

  return (
    <div className="app-shell" data-role={roleTheme}>
      <Sidebar
        page={page}
        open={sidebarOpen}
        user={session.user}
        canManageOrganization={canManageOrganization}
        organizationName={organization?.name ?? 'Không gian cá nhân'}
        classCount={classes.length}
        fileCount={files.length}
        assignmentCount={assignmentBadgeCount}
        messageUnread={messageUnread}
        avgProgress={avgProgress}
        weekCompleted={weekCompleted}
        weekTotal={weekTotal}
        onNavigate={setPage}
        onCreate={() => setCreateOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onNotify={notify}
        onLogout={signOut}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="main-shell">
        <Topbar
          page={page}
          search={search}
          user={session.user}
          nextSession={nextSession}
          unreadCount={messageUnread}
          accountOpen={accountOpen}
          onOpenAccount={() => setAccountOpen(true)}
          onCloseAccount={() => setAccountOpen(false)}
          onSearch={setSearch}
          onMenu={() => setSidebarOpen(true)}
          onNotify={notify}
          onJoinClass={joinNextSession}
          onOpenMessages={() => setPage('messages')}
          onLogout={signOut}
        />

        <main className="page-stage" key={page}>
          {page === 'admin' && (session.user.role === 'ADMIN' || canManageOrganization) && (
            <AdminPage
              user={session.user}
              orgAdminOnly={session.user.role !== 'ADMIN'}
              organizations={session.organizations}
              classes={classes}
              onNotify={notify}
              onOpenClasses={() => setPage('classes')}
              onReloadData={reloadData}
            />
          )}
          {page === 'dashboard' && (
            <Dashboard
              user={session.user}
              organizationName={organization?.name ?? 'Không gian cá nhân'}
              classes={classes}
              assignments={assignments}
              tasks={tasks}
              todaySchedule={todayItems}
              nextSession={nextSession}
              matchedNextClass={matchedNextClass}
              todayLabel={todayLabel}
              todayFullLabel={todayFullLabel}
              weekCompleted={weekCompleted}
              weekTotal={weekTotal}
              search={search}
              onToggleTask={toggleTask}
              onAddTodo={handleAddTodo}
              onDeleteTodo={handleDeleteTodo}
              onOpenClass={openClass}
              onOpenClassDetail={setSelectedClass}
              onCreate={() => setCreateOpen(true)}
              onOpenClasses={() => setPage('classes')}
              onOpenAssignments={() => setPage('assignments')}
              onOpenSchedule={() => setPage('schedule')}
              onOpenAdmin={() => setPage('admin')}
              onOpenAccount={() => setAccountOpen(true)}
              onJoinNextSession={joinNextSession}
              onEnterSession={(sessionId) => enterSession(sessionId)}
            />
          )}
          {page === 'schedule' && (
            <SchedulePage
              user={session.user}
              classes={classes}
              onJoinClass={joinNextSession}
              onEnterSession={(sessionId, cls) => enterSession(sessionId, cls)}
              onReloadData={reloadData}
              onNotify={notify}
            />
          )}
          {page === 'classes' && (
            <ClassesPage
              user={session.user}
              classes={classes}
              search={search}
              onOpenClass={openClass}
              onOpenClassDetail={setSelectedClass}
              onCreate={() => setCreateOpen(true)}
            />
          )}
          {page === 'assignments' && (
            <AssignmentsPage
              user={session.user}
              classes={classes}
              assignments={assignments}
              onReloadData={reloadData}
              onNotify={notify}
            />
          )}
          {page === 'library' && (
            <LibraryPage
              user={session.user}
              classes={classes}
              files={files}
              onReloadData={reloadData}
              onNotify={notify}
            />
          )}
          {page === 'messages' && (
            <MessagesPage
              user={session.user}
              threads={threads}
              onReadThread={markThreadRead}
              onNotify={notify}
            />
          )}
          {page === 'exams' && (
            <ExamsPage
              user={session.user}
              classes={classes}
              onReloadData={reloadData}
              onNotify={notify}
            />
          )}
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
        user={session.user}
        onClose={() => setSelectedClass(null)}
        onEnterSession={(sessionId, cls) => enterSession(sessionId, cls)}
        onOpenMessages={() => setPage('messages')}
        onOpenSchedule={() => setPage('schedule')}
        onReloadData={reloadData}
        onNotify={notify}
      />

      <HelpModal
        open={helpOpen}
        currentRole={session.user.role}
        onClose={() => setHelpOpen(false)}
      />

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  )
}

export default App
