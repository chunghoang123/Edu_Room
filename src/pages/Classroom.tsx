import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  ApiError,
  closePoll,
  createPoll,
  endSession,
  fetchMyConsents,
  fetchSessionState,
  fetchWeekSchedule,
  joinSession,
  leaveSession,
  markStudentAttendance,
  sendSessionMessage,
  startSession,
  submitConsent,
  updateMyAttendance,
  votePoll,
} from '../api/client'
import { Avatar, Badge } from '../components/ui'
import type {
  AttendanceStatus,
  AuthUser,
  ClassItem,
  ConsentItem,
  ScheduleItem,
  SessionParticipant,
  SessionState,
} from '../types'

type BoardTool = 'select' | 'pen' | 'highlight' | 'line' | 'rect' | 'eraser'
type SideTab = 'participants' | 'chat' | 'tasks'

interface NormalizedPoint {
  x: number
  y: number
}

interface Stroke {
  tool: Exclude<BoardTool, 'select'>
  color: string
  width: number
  points: NormalizedPoint[]
}

const ZOOM_LEVELS = [50, 75, 100, 125, 150, 200, 300]
const ZOOM_MIN = 25
const ZOOM_MAX = 400

const BOARD_COLORS = [
  { value: '#0037b0', label: 'Xanh cobalt' },
  { value: '#ba1a1a', label: 'Đỏ' },
  { value: '#15803d', label: 'Xanh lá' },
  { value: '#f59e0b', label: 'Vàng hổ phách' },
  { value: '#1a1b23', label: 'Đen' },
]

const BOARD_TOOLS: { id: BoardTool; label: string; icon: string }[] = [
  { id: 'select', label: 'Chọn / chuyển slide', icon: 'arrow_selector_tool' },
  { id: 'pen', label: 'Bút vẽ', icon: 'edit' },
  { id: 'highlight', label: 'Đánh dấu', icon: 'ink_highlighter' },
  { id: 'line', label: 'Đường thẳng', icon: 'remove' },
  { id: 'rect', label: 'Hình chữ nhật', icon: 'square' },
  { id: 'eraser', label: 'Tẩy', icon: 'ink_eraser' },
]

const ATTENDANCE_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'PRESENT', label: 'Có mặt' },
  { value: 'LATE', label: 'Đi muộn' },
  { value: 'ABSENT', label: 'Vắng' },
  { value: 'EXCUSED', label: 'Có phép' },
]

const SLIDES = [
  {
    kicker: 'BÀI GIẢNG TƯƠNG TÁC • SLIDE 1',
    title: 'Mục tiêu & Trọng tâm buổi học',
    subtitle: 'Tổng hợp kiến thức cốt lõi và ví dụ minh họa trực quan',
    formulaLabel: 'Công thức tổng quát',
    formula: 'y = ax² + bx + c',
    formulaNote: '(a ≠ 0)',
    rows: [
      { label: 'Đỉnh', value: 'I(-b/2a; -Δ/4a)' },
      { label: 'Trục đối xứng', value: 'x = -b/2a' },
    ],
    note: 'Parabol quay bề lõm lên khi a > 0, xuống khi a < 0.',
    sticky: 'Nhớ nhé!',
    stickyText: 'x = -b/2a',
  },
  {
    kicker: 'BÀI GIẢNG TƯƠNG TÁC • SLIDE 2',
    title: 'Dạng đỉnh của parabol',
    subtitle: 'Chuyển đổi để đọc nhanh đỉnh và hướng bề lõm',
    formulaLabel: 'Dạng đỉnh',
    formula: 'y = a(x − h)² + k',
    formulaNote: '',
    rows: [
      { label: 'Đỉnh', value: 'I(h; k)' },
      { label: 'Giá trị tại đỉnh', value: 'k khi x = h' },
    ],
    note: 'Nhìn vào dấu của a: a > 0 parabol hướng lên, a < 0 hướng xuống.',
    sticky: 'Góc nhìn khác',
    stickyText: 'I(h; k)',
  },
  {
    kicker: 'BÀI GIẢNG TƯƠNG TÁC • SLIDE 3',
    title: 'Trục đối xứng',
    subtitle: 'Đường thẳng chia parabol thành hai nhánh đối xứng',
    formulaLabel: 'Trục đối xứng',
    formula: 'x = −b / 2a',
    formulaNote: '',
    rows: [
      { label: 'Đi qua đỉnh', value: 'I(−b/2a; −Δ/4a)' },
      { label: 'Hai điểm đối xứng', value: 'qua trục này' },
    ],
    note: 'Nếu bài toán hỏi điểm đối xứng, hãy lấy trung bình hai hoành độ.',
    sticky: 'Mẹo nhanh',
    stickyText: 'x = −b/2a',
  },
  {
    kicker: 'BÀI GIẢNG TƯƠNG TÁC • SLIDE 4',
    title: 'Ứng dụng thực tế',
    subtitle: 'Quỹ đạo ném xiên và bài toán tối ưu',
    formulaLabel: 'Ví dụ: quả bóng',
    formula: 'h(x) = −0,05x² + x',
    formulaNote: '',
    rows: [
      { label: 'Độ cao lớn nhất', value: 'tại x = 10 m' },
      { label: 'Rơi xuống đất', value: 'tại x = 20 m' },
    ],
    note: 'Xác định đỉnh trước, rồi thay vào hàm số để tìm giá trị lớn nhất.',
    sticky: 'Ứng dụng',
    stickyText: 'max tại đỉnh',
  },
]

const AVATAR_TONES = [
  'student-avatar-green',
  'student-avatar-blue',
  'student-avatar-orange',
  'student-avatar-purple',
]

function isParticipantStaff(role: string): boolean {
  const normalized = role.toLowerCase()
  return normalized === 'admin' || normalized === 'teacher' || normalized === 'assistant'
}

function normalizeAttendanceStatus(raw: string): AttendanceStatus {
  const upper = raw.toUpperCase()
  if (upper === 'PRESENT' || upper === 'LATE' || upper === 'ABSENT' || upper === 'EXCUSED') {
    return upper
  }
  return 'PRESENT'
}

function attendanceStatusLabel(raw: string): string {
  switch (normalizeAttendanceStatus(raw)) {
    case 'PRESENT':
      return 'Có mặt'
    case 'LATE':
      return 'Đi muộn'
    case 'ABSENT':
      return 'Vắng'
    case 'EXCUSED':
      return 'Có phép'
  }
}

function formatTimer(total: number): string {
  const safe = Math.max(0, Math.floor(total))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':')
}

function initialsOf(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(-2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || '?'
  )
}

function shortNameOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 2) return name
  return parts.slice(-2).join(' ')
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  width: number,
  height: number,
) {
  if (stroke.points.length === 0) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (stroke.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.strokeStyle = 'rgba(0,0,0,1)'
    ctx.lineWidth = stroke.width
  } else if (stroke.tool === 'highlight') {
    ctx.globalAlpha = 0.32
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = stroke.width
  } else {
    ctx.globalAlpha = 1
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = stroke.width
  }

  if (stroke.tool === 'line') {
    const start = stroke.points[0]
    const end = stroke.points[stroke.points.length - 1]
    ctx.beginPath()
    ctx.moveTo(start.x * width, start.y * height)
    ctx.lineTo(end.x * width, end.y * height)
    ctx.stroke()
  } else if (stroke.tool === 'rect') {
    const start = stroke.points[0]
    const end = stroke.points[stroke.points.length - 1]
    const x = Math.min(start.x, end.x) * width
    const y = Math.min(start.y, end.y) * height
    const w = Math.abs(end.x - start.x) * width
    const h = Math.abs(end.y - start.y) * height
    ctx.strokeRect(x, y, w, h)
  } else {
    ctx.beginPath()
    const first = stroke.points[0]
    ctx.moveTo(first.x * width, first.y * height)
    if (stroke.points.length === 1) {
      ctx.lineTo(first.x * width + 0.5, first.y * height + 0.5)
    } else {
      for (let i = 1; i < stroke.points.length; i += 1) {
        ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height)
      }
    }
    ctx.stroke()
  }

  ctx.restore()
}

export function Classroom({
  user,
  sessionId,
  classItem,
  onLeave,
  onNotify,
}: {
  user: AuthUser
  sessionId: string | number | null
  classItem: ClassItem | null
  onLeave: () => void
  onNotify: (message: string) => void
}) {
  const isStaff = user.role === 'ADMIN' || user.role === 'TEACHER' || user.role === 'ASSISTANT'
  const isStudent = user.role === 'STUDENT'

  const [activeSessionId, setActiveSessionId] = useState<string | number | null>(sessionId)
  const [discovering, setDiscovering] = useState(sessionId == null)
  const [availableSchedule, setAvailableSchedule] = useState<ScheduleItem[]>([])
  const [sessionState, setSessionState] = useState<SessionState | null>(null)
  const [loadingState, setLoadingState] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [joined, setJoined] = useState(false)

  const [elapsed, setElapsed] = useState(0)
  const [micOn, setMicOn] = useState(isStaff)
  const [cameraOn, setCameraOn] = useState(isStaff)
  const [handRaised, setHandRaised] = useState(false)
  const [sharing, setSharing] = useState(false)

  const [sideTab, setSideTab] = useState<SideTab>(() => (isStudent ? 'tasks' : 'participants'))
  const [sideOpen, setSideOpen] = useState(() => window.innerWidth > 840)
  const [draft, setDraft] = useState('')
  const [sendingMessage, setSendingMessage] = useState(false)

  // Polls state
  const [pollFormOpen, setPollFormOpen] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptionInputs, setPollOptionInputs] = useState(['', '', ''])
  const [pollBusy, setPollBusy] = useState(false)

  // Teacher end-session confirm & attendance marking
  const [confirmEndOpen, setConfirmEndOpen] = useState(false)
  const [endingSession, setEndingSession] = useState(false)
  const [markingUserId, setMarkingUserId] = useState<number | null>(null)

  // Student BR-10 recording consent
  const [recordingConsent, setRecordingConsent] = useState<boolean | null>(null)
  const [consentBusy, setConsentBusy] = useState(false)

  // Slide & whiteboard state
  const [slideIndex, setSlideIndex] = useState(0)
  const [slideMenuOpen, setSlideMenuOpen] = useState(false)
  const [presenting, setPresenting] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [tool, setTool] = useState<BoardTool>('pen')
  const [brushColor, setBrushColor] = useState(BOARD_COLORS[0].value)
  const [strokesBySlide, setStrokesBySlide] = useState<Record<number, Stroke[]>>({})
  const [redoBySlide, setRedoBySlide] = useState<Record<number, Stroke[]>>({})
  const [draftStroke, setDraftStroke] = useState<Stroke | null>(null)
  const [zoom, setZoom] = useState(100)
  const [pan, setPan] = useState({ x: 0, y: 0 })

  const classroomRef = useRef<HTMLDivElement>(null)
  const boardWrapRef = useRef<HTMLDivElement>(null)
  const boardCanvasRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const chatListRef = useRef<HTMLDivElement>(null)
  const joinedSessionRef = useRef<string | number | null>(null)
  const leftExplicitlyRef = useRef(false)
  const drawingPointerIdRef = useRef<number | null>(null)
  const panDragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)

  const slide = SLIDES[slideIndex]
  const currentStrokes = useMemo(
    () => strokesBySlide[slideIndex] ?? [],
    [strokesBySlide, slideIndex],
  )
  const currentRedo = useMemo(() => redoBySlide[slideIndex] ?? [], [redoBySlide, slideIndex])

  // Sync prop changes
  useEffect(() => {
    if (sessionId != null) {
      setActiveSessionId(sessionId)
      setDiscovering(false)
    }
  }, [sessionId])

  // If no sessionId passed, discover a LIVE session from week schedule
  useEffect(() => {
    if (activeSessionId != null) return
    let cancelled = false
    setDiscovering(true)
    fetchWeekSchedule()
      .then((items) => {
        if (cancelled) return
        setAvailableSchedule(items)
        const live = items.find((item) => item.status === 'live')
        if (live) {
          setActiveSessionId(live.id)
        }
      })
      .catch(() => {
        if (!cancelled) setAvailableSchedule([])
      })
      .finally(() => {
        if (!cancelled) setDiscovering(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeSessionId])

  const loadSessionState = useCallback(async (targetId: string | number, silent = false) => {
    if (!silent) {
      setLoadingState(true)
      setLoadError(null)
    }
    try {
      const state = await fetchSessionState(targetId)
      setSessionState(state)
      const me = state.participants.find((person) => Number(person.id) === user.id)
      if (me && !silent) {
        setMicOn(me.mic)
        setCameraOn(me.camera)
        setHandRaised(me.hand)
      }
      return state
    } catch (err) {
      if (!silent) {
        setLoadError(errorMessage(err, 'Không tải được trạng thái buổi học.'))
      }
      return null
    } finally {
      if (!silent) setLoadingState(false)
    }
  }, [user.id])

  // Initial load + join LIVE session + 4s polling + leave on unmount
  useEffect(() => {
    if (activeSessionId == null) return
    let cancelled = false
    leftExplicitlyRef.current = false
    setJoined(false)

    const boot = async () => {
      const state = await loadSessionState(activeSessionId, false)
      if (cancelled || !state) return

      if (state.session.status === 'LIVE') {
        try {
          const attendance = await joinSession(activeSessionId)
          if (cancelled) return
          joinedSessionRef.current = activeSessionId
          setJoined(true)
          setMicOn(attendance.mic)
          setCameraOn(attendance.camera)
          setHandRaised(attendance.hand)
          await loadSessionState(activeSessionId, true)
        } catch (err) {
          if (!cancelled) {
            onNotify(errorMessage(err, 'Không thể tham gia buổi học lúc này.'))
          }
        }
      }
    }

    void boot()

    const poller = window.setInterval(() => {
      if (!cancelled) {
        void loadSessionState(activeSessionId, true)
      }
    }, 4000)

    return () => {
      cancelled = true
      window.clearInterval(poller)
      if (joinedSessionRef.current === activeSessionId && !leftExplicitlyRef.current) {
        const leavingId = activeSessionId
        joinedSessionRef.current = null
        void leaveSession(leavingId).catch(() => undefined)
      }
    }
  }, [activeSessionId, loadSessionState, onNotify])

  // Load BR-10 consent for students
  useEffect(() => {
    if (!isStudent || activeSessionId == null) return
    let cancelled = false
    fetchMyConsents()
      .then((consents: ConsentItem[]) => {
        if (cancelled) return
        const numericSessionId = Number(activeSessionId)
        const forSession = consents.find(
          (item) => item.purpose === 'RECORDING' && item.sessionId === numericSessionId,
        )
        const globalConsent = consents.find(
          (item) => item.purpose === 'RECORDING' && item.sessionId == null,
        )
        const matched = forSession ?? globalConsent
        setRecordingConsent(matched ? matched.granted : false)
      })
      .catch(() => {
        if (!cancelled) setRecordingConsent(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeSessionId, isStudent])

  // Elapsed timer based on session.startsAt
  useEffect(() => {
    const session = sessionState?.session
    if (!session) {
      setElapsed(0)
      return
    }
    const computeSeconds = () => {
      const startMs = new Date(session.startsAt).getTime()
      if (Number.isNaN(startMs)) return 0
      const endMs =
        session.status === 'LIVE' ? Date.now() : new Date(session.endsAt).getTime() || Date.now()
      return Math.max(0, Math.floor((endMs - startMs) / 1000))
    }
    setElapsed(computeSeconds())
    if (session.status !== 'LIVE') return
    const timer = window.setInterval(() => setElapsed(computeSeconds()), 1000)
    return () => window.clearInterval(timer)
  }, [sessionState?.session])

  // Auto-scroll chat to bottom
  const messageCount = sessionState?.messages.length ?? 0
  useEffect(() => {
    if (sideTab !== 'chat') return
    const list = chatListRef.current
    if (list) {
      list.scrollTop = list.scrollHeight
    }
  }, [messageCount, sideTab])

  // Fullscreen & Escape presentation mode
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!presenting) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPresenting(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [presenting])

  // Redraw whiteboard canvas whenever strokes, draftStroke, or canvas size changes.
  // Kích thước backing theo layout size (clientWidth/Height, không bị transform zoom nhân lên)
  // để độ dày nét là board-space nhất quán ở mọi mức zoom; backing được cap để không phình theo zoom.
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const layoutWidth = canvas.clientWidth
    const layoutHeight = canvas.clientHeight
    if (layoutWidth === 0 || layoutHeight === 0) return

    const dpr = window.devicePixelRatio || 1
    const backingScale = Math.min(dpr, 4096 / layoutWidth, 4096 / layoutHeight)
    const targetWidth = Math.round(layoutWidth * backingScale)
    const targetHeight = Math.round(layoutHeight * backingScale)
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth
      canvas.height = targetHeight
    }

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(backingScale, 0, 0, backingScale, 0, 0)
    ctx.clearRect(0, 0, layoutWidth, layoutHeight)

    for (const stroke of currentStrokes) {
      renderStroke(ctx, stroke, layoutWidth, layoutHeight)
    }
    if (draftStroke) {
      renderStroke(ctx, draftStroke, layoutWidth, layoutHeight)
    }
  }, [currentStrokes, draftStroke])

  useEffect(() => {
    redrawCanvas()
  }, [redrawCanvas])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => redrawCanvas())
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [redrawCanvas])

  const getNormalizedPoint = (event: ReactPointerEvent<HTMLCanvasElement>): NormalizedPoint => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = rect.width > 0 ? Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) : 0
    const y =
      rect.height > 0 ? Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)) : 0
    return { x, y }
  }

  const clampPan = useCallback(
    (nextPan: { x: number; y: number }, nextZoom: number, currentPan: { x: number; y: number } = { x: 0, y: 0 }) => {
      const wrap = boardWrapRef.current
      const board = boardCanvasRef.current
      if (!wrap || !board || nextZoom <= 100) return { x: 0, y: 0 }
      const scale = nextZoom / 100
      const maxX = Math.max(48, (board.offsetWidth * scale - wrap.clientWidth) / 2 + 48)
      const maxY = Math.max(48, (board.offsetHeight * scale - wrap.clientHeight) / 2 + 48)
      // Tâm layout của bảng lệch khỏi tâm wrap (padding trên/dưới không đối xứng):
      // suy khoảng pan hợp lệ từ tâm thực của bảng thay vì giả định hai tâm trùng nhau.
      const boardRect = board.getBoundingClientRect()
      const wrapRect = wrap.getBoundingClientRect()
      const layoutCenterRelX =
        boardRect.left + boardRect.width / 2 - currentPan.x - (wrapRect.left + wrapRect.width / 2)
      const layoutCenterRelY =
        boardRect.top + boardRect.height / 2 - currentPan.y - (wrapRect.top + wrapRect.height / 2)
      return {
        x: Math.min(-layoutCenterRelX + maxX, Math.max(-layoutCenterRelX - maxX, nextPan.x)),
        y: Math.min(-layoutCenterRelY + maxY, Math.max(-layoutCenterRelY - maxY, nextPan.y)),
      }
    },
    [],
  )

  const applyZoom = useCallback(
    (requested: number, cursor?: { x: number; y: number }) => {
      const nextZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(requested)))
      setZoom(nextZoom)
      setPan((prevPan) => {
        if (nextZoom <= 100) return { x: 0, y: 0 }
        if (!cursor) return clampPan(prevPan, nextZoom, prevPan)
        const ratio = nextZoom / zoom
        // cursor là độ lệch từ tâm hiện tại của bảng; giữ điểm dưới con trỏ cố định:
        // pan mới = pan cũ + cursor × (1 − ratio).
        return clampPan(
          {
            x: prevPan.x + cursor.x * (1 - ratio),
            y: prevPan.y + cursor.y * (1 - ratio),
          },
          nextZoom,
          prevPan,
        )
      })
    },
    [clampPan, zoom],
  )

  const stepZoom = useCallback(
    (direction: 1 | -1) => {
      const next =
        direction > 0
          ? (ZOOM_LEVELS.find((level) => level > zoom) ?? ZOOM_LEVELS[ZOOM_LEVELS.length - 1])
          : ([...ZOOM_LEVELS].reverse().find((level) => level < zoom) ?? ZOOM_LEVELS[0])
      applyZoom(next)
    },
    [applyZoom, zoom],
  )

  const resetZoom = useCallback(() => {
    applyZoom(100)
  }, [applyZoom])

  // Ctrl+chuột lăn để zoom tại con trỏ (đăng ký non-passive để chặn zoom mặc định của trình duyệt).
  // Lắng nghe ở window để không phụ thuộc thời điểm .board-wrap mount (phòng vào qua sessionId=null
  // mount bảng muộn); chỉ xử lý khi con trỏ nằm trong vùng bảng.
  useEffect(() => {
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      const wrap = boardWrapRef.current
      const board = boardCanvasRef.current
      if (!wrap || !board || !wrap.contains(event.target as Node)) return
      event.preventDefault()
      const rect = board.getBoundingClientRect()
      const cursor = {
        x: event.clientX - (rect.left + rect.width / 2),
        y: event.clientY - (rect.top + rect.height / 2),
      }
      applyZoom(zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1), cursor)
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [applyZoom, zoom])

  const canPanBoard = zoom > 100 && (!isStaff || tool === 'select')

  const handleBoardPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!canPanBoard) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    panDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: pan.x,
      originY: pan.y,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handleBoardPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = panDragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    setPan(
      clampPan(
        { x: drag.originX + (event.clientX - drag.startX), y: drag.originY + (event.clientY - drag.startY) },
        zoom,
        pan,
      ),
    )
  }

  const finishBoardPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (panDragRef.current?.pointerId !== event.pointerId) return
    panDragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handleCanvasPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (tool === 'select') return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingPointerIdRef.current = event.pointerId
    const point = getNormalizedPoint(event)
    const strokeWidth = tool === 'highlight' ? 18 : tool === 'eraser' ? 22 : 3
    setDraftStroke({
      tool,
      color: brushColor,
      width: strokeWidth,
      points: [point],
    })
  }

  const handleCanvasPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (drawingPointerIdRef.current !== event.pointerId) return
    const point = getNormalizedPoint(event)
    setDraftStroke((current) => {
      if (!current) return null
      if (current.tool === 'line' || current.tool === 'rect') {
        return { ...current, points: [current.points[0], point] }
      }
      return { ...current, points: [...current.points, point] }
    })
  }

  const finishStroke = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (drawingPointerIdRef.current !== event.pointerId) return
    drawingPointerIdRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDraftStroke((current) => {
      if (!current) return null
      setStrokesBySlide((prev) => ({
        ...prev,
        [slideIndex]: [...(prev[slideIndex] ?? []), current],
      }))
      setRedoBySlide((prev) => ({ ...prev, [slideIndex]: [] }))
      return null
    })
  }

  const handleUndo = () => {
    if (currentStrokes.length === 0) return
    const popped = currentStrokes[currentStrokes.length - 1]
    setStrokesBySlide((prev) => ({
      ...prev,
      [slideIndex]: currentStrokes.slice(0, -1),
    }))
    setRedoBySlide((prev) => ({
      ...prev,
      [slideIndex]: [...(prev[slideIndex] ?? []), popped],
    }))
  }

  const handleRedo = () => {
    if (currentRedo.length === 0) return
    const restored = currentRedo[currentRedo.length - 1]
    setRedoBySlide((prev) => ({
      ...prev,
      [slideIndex]: currentRedo.slice(0, -1),
    }))
    setStrokesBySlide((prev) => ({
      ...prev,
      [slideIndex]: [...(prev[slideIndex] ?? []), restored],
    }))
  }

  const handleClearBoard = () => {
    if (currentStrokes.length === 0) return
    setStrokesBySlide((prev) => ({ ...prev, [slideIndex]: [] }))
    setRedoBySlide((prev) => ({ ...prev, [slideIndex]: [] }))
    onNotify('Đã xóa toàn bộ nét vẽ trên slide hiện tại.')
  }

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await classroomRef.current?.requestFullscreen()
      }
    } catch {
      onNotify('Không thể mở toàn màn hình trong môi trường này.')
    }
  }

  const handleLeave = async () => {
    leftExplicitlyRef.current = true
    if (activeSessionId != null && joinedSessionRef.current === activeSessionId) {
      joinedSessionRef.current = null
      try {
        await leaveSession(activeSessionId)
      } catch {
        // Vẫn cho rời lớp kể cả khi buổi học đã kết thúc trước đó.
      }
    }
    onLeave()
  }

  const syncAttendanceToggle = async (patch: {
    mic?: boolean
    camera?: boolean
    hand?: boolean
  }) => {
    if (activeSessionId == null || sessionState?.session.status !== 'LIVE') {
      onNotify('Buổi học chưa diễn ra hoặc đã kết thúc.')
      return
    }
    if (patch.mic !== undefined) setMicOn(patch.mic)
    if (patch.camera !== undefined) setCameraOn(patch.camera)
    if (patch.hand !== undefined) setHandRaised(patch.hand)

    try {
      const updated = await updateMyAttendance(activeSessionId, patch)
      setMicOn(updated.mic)
      setCameraOn(updated.camera)
      setHandRaised(updated.hand)
      if (patch.hand !== undefined) {
        onNotify(updated.hand ? 'Bạn đã giơ tay.' : 'Đã hạ tay.')
      }
      void loadSessionState(activeSessionId, true)
    } catch (err) {
      if (patch.mic !== undefined) setMicOn(!patch.mic)
      if (patch.camera !== undefined) setCameraOn(!patch.camera)
      if (patch.hand !== undefined) setHandRaised(!patch.hand)
      onNotify(errorMessage(err, 'Không cập nhật được trạng thái thiết bị.'))
    }
  }

  const handleSendMessage = async () => {
    const text = draft.trim()
    if (!text || activeSessionId == null || sendingMessage) return
    setSendingMessage(true)
    try {
      const sent = await sendSessionMessage(activeSessionId, text)
      setSessionState((current) => {
        if (!current) return current
        const exists = current.messages.some((item) => item.id === sent.id)
        return exists ? current : { ...current, messages: [...current.messages, sent] }
      })
      setDraft('')
    } catch (err) {
      onNotify(errorMessage(err, 'Không gửi được tin nhắn trong lớp.'))
    } finally {
      setSendingMessage(false)
    }
  }

  const handleVotePoll = async (pollId: number, optionId: number) => {
    if (pollBusy) return
    setPollBusy(true)
    try {
      const updatedPoll = await votePoll(pollId, optionId)
      setSessionState((current) => (current ? { ...current, poll: updatedPoll } : current))
    } catch (err) {
      onNotify(errorMessage(err, 'Không ghi nhận được lựa chọn khảo sát.'))
    } finally {
      setPollBusy(false)
    }
  }

  const handleClosePoll = async (pollId: number) => {
    if (pollBusy) return
    setPollBusy(true)
    try {
      const closed = await closePoll(pollId)
      setSessionState((current) => (current ? { ...current, poll: closed } : current))
      onNotify('Đã đóng khảo sát.')
    } catch (err) {
      onNotify(errorMessage(err, 'Không đóng được khảo sát.'))
    } finally {
      setPollBusy(false)
    }
  }

  const handleCreatePoll = async (event: FormEvent) => {
    event.preventDefault()
    if (activeSessionId == null || pollBusy) return
    const cleanQuestion = pollQuestion.trim()
    const cleanOptions = pollOptionInputs.map((item) => item.trim()).filter(Boolean)
    if (!cleanQuestion || cleanOptions.length < 2) {
      onNotify('Cần nhập câu hỏi và ít nhất 2 phương án trả lời.')
      return
    }
    setPollBusy(true)
    try {
      const created = await createPoll(activeSessionId, {
        question: cleanQuestion,
        options: cleanOptions,
      })
      setSessionState((current) => (current ? { ...current, poll: created } : current))
      setPollFormOpen(false)
      setPollQuestion('')
      setPollOptionInputs(['', '', ''])
      onNotify('Đã mở khảo sát mới cho lớp học.')
    } catch (err) {
      onNotify(errorMessage(err, 'Không tạo được khảo sát.'))
    } finally {
      setPollBusy(false)
    }
  }

  const handleMarkAttendance = async (person: SessionParticipant, status: AttendanceStatus) => {
    if (activeSessionId == null) return
    const numericUserId = Number(person.id)
    if (!Number.isFinite(numericUserId)) return
    setMarkingUserId(numericUserId)
    try {
      await markStudentAttendance(activeSessionId, numericUserId, status)
      onNotify(`Đã cập nhật điểm danh ${person.name}: ${attendanceStatusLabel(status)}.`)
      await loadSessionState(activeSessionId, true)
    } catch (err) {
      onNotify(errorMessage(err, 'Không cập nhật được trạng thái điểm danh.'))
    } finally {
      setMarkingUserId(null)
    }
  }

  const handleEndSession = async () => {
    if (activeSessionId == null || endingSession) return
    setEndingSession(true)
    try {
      await endSession(activeSessionId)
      joinedSessionRef.current = null
      leftExplicitlyRef.current = true
      setConfirmEndOpen(false)
      onNotify('Đã kết thúc buổi học và tổng hợp điểm danh.')
      await loadSessionState(activeSessionId, true)
    } catch (err) {
      onNotify(errorMessage(err, 'Không kết thúc được buổi học.'))
    } finally {
      setEndingSession(false)
    }
  }

  const handleToggleConsent = async () => {
    if (activeSessionId == null || consentBusy) return
    const nextGranted = !recordingConsent
    setConsentBusy(true)
    try {
      const saved = await submitConsent({
        sessionId: Number(activeSessionId),
        purpose: 'RECORDING',
        granted: nextGranted,
      })
      setRecordingConsent(saved.granted)
      onNotify(
        saved.granted
          ? 'Bạn đã đồng ý cho phép ghi hình buổi học này (BR-10).'
          : 'Bạn đã từ chối đồng thuận ghi hình buổi học này (BR-10).',
      )
    } catch (err) {
      onNotify(errorMessage(err, 'Không lưu được đồng thuận ghi hình.'))
    } finally {
      setConsentBusy(false)
    }
  }

  const handleStartFromEmpty = async (scheduleItem: ScheduleItem) => {
    try {
      await startSession(scheduleItem.id, false)
      onNotify(`Đã bắt đầu buổi học “${scheduleItem.title}”.`)
      setActiveSessionId(scheduleItem.id)
    } catch (err) {
      onNotify(errorMessage(err, 'Không bắt đầu được buổi học.'))
    }
  }

  const participants = useMemo(() => sessionState?.participants ?? [], [sessionState?.participants])
  const staffParticipants = useMemo(
    () => participants.filter((person) => isParticipantStaff(person.role)),
    [participants],
  )
  const studentParticipants = useMemo(
    () => participants.filter((person) => !isParticipantStaff(person.role)),
    [participants],
  )

  const session = sessionState?.session ?? null
  const isLive = session?.status === 'LIVE'
  const activePoll = sessionState?.poll ?? null
  const messages = sessionState?.messages ?? []
  const capacity = classItem?.capacity ?? null
  const visibleStripStudents = studentParticipants.slice(0, 4)
  const extraStripCount = Math.max(0, studentParticipants.length - visibleStripStudents.length)

  const primaryTeacher = staffParticipants[0] ?? null
  const teacherTileName = isStaff
    ? user.fullName
    : primaryTeacher?.name ?? classItem?.teacher ?? 'Giáo viên'
  const teacherTileCameraOn = isStaff ? cameraOn : primaryTeacher?.camera ?? false
  const teacherTileMicOn = isStaff ? micOn : primaryTeacher?.mic ?? false

  // Empty / session selection state when no sessionId & no LIVE session discovered
  if (activeSessionId == null) {
    return (
      <div className="classroom classroom-empty-shell" ref={classroomRef}>
        <header className="classroom-top">
          <div className="classroom-top-left">
            <button
              type="button"
              className="classroom-back"
              onClick={onLeave}
              aria-label="Quay lại"
            >
              <Icon name="arrow_back" size={19}  />
            </button>
            <div className="classroom-title">
              <div className="classroom-title-row">
                <strong>Phòng học trực tuyến</strong>
                <Badge tone="neutral">Chờ buổi học</Badge>
              </div>
              <span>{classItem ? `${classItem.title} • ${classItem.teacher}` : 'Chọn buổi học để tham gia'}</span>
            </div>
          </div>
        </header>

        <main className="classroom-empty-main">
          <div className="classroom-empty-card">
            <span className="classroom-empty-icon">
              <Icon name="videocam" size={26}  />
            </span>
            <h2>
              {discovering
                ? 'Đang tìm buổi học đang diễn ra...'
                : 'Hiện chưa có buổi học nào đang diễn ra'}
            </h2>
            <p>
              {discovering
                ? 'Hệ thống đang kiểm tra lịch dạy tuần này.'
                : 'Chọn một buổi học từ lịch tuần bên dưới hoặc quay lại trang Lịch dạy để bắt đầu buổi học mới.'}
            </p>

            {!discovering && availableSchedule.length > 0 && (
              <div className="classroom-session-picker">
                {availableSchedule
                  .filter((item) => item.status !== 'cancelled')
                  .slice(0, 5)
                  .map((item) => (
                    <div className="classroom-session-row" key={item.id}>
                      <div>
                        <strong>{item.title}</strong>
                        <small>
                          {item.className} • {item.start}–{item.end} • {item.room}
                        </small>
                      </div>
                      {item.status === 'live' ? (
                        <button
                          type="button"
                          className="classroom-session-enter"
                          onClick={() => setActiveSessionId(item.id)}
                        >
                          Vào lớp
                        </button>
                      ) : isStaff ? (
                        <button
                          type="button"
                          className="classroom-session-enter"
                          onClick={() => void handleStartFromEmpty(item)}
                        >
                          Bắt đầu &amp; vào lớp
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="classroom-session-secondary"
                          onClick={() => setActiveSessionId(item.id)}
                        >
                          Xem phòng
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}

            <button type="button" className="classroom-empty-back" onClick={onLeave}>
              <Icon name="arrow_back" size={16}  /> Quay lại trang chính
            </button>
          </div>
        </main>
      </div>
    )
  }

  return (
    <div
      className={`classroom ${isStaff ? 'is-staff' : 'is-student'} ${presenting ? 'is-presenting' : ''}`}
      ref={classroomRef}
    >
      <header className="classroom-top">
        <div className="classroom-top-left">
          <button
            type="button"
            className="classroom-back"
            onClick={() => void handleLeave()}
            aria-label="Rời lớp học"
          >
            <Icon name="arrow_back" size={19}  />
          </button>
          <div className="classroom-title">
            <div className="classroom-title-row">
              <strong>{session?.title || classItem?.title || `Buổi học #${activeSessionId}`}</strong>
              <span className={`classroom-role-badge ${isStaff ? 'is-staff' : 'is-student'}`}>
                {isStaff ? 'Điều khiển lớp học' : 'Chế độ Học sinh'}
              </span>
              <Badge
                tone={
                  session?.status === 'LIVE'
                    ? 'live'
                    : session?.status === 'ENDED'
                      ? 'done'
                      : session?.status === 'CANCELLED'
                        ? 'closed'
                        : 'upcoming'
                }
                dot
              >
                {session?.status === 'LIVE'
                  ? 'Đang học'
                  : session?.status === 'ENDED'
                    ? 'Đã kết thúc'
                    : session?.status === 'CANCELLED'
                      ? 'Đã hủy'
                      : 'Sắp diễn ra'}
              </Badge>
            </div>
            <span>
              {classItem ? `${classItem.title} • ${classItem.teacher}` : `Phòng: ${session?.room || 'Trực tuyến'}`}
              {session?.room && classItem ? ` • ${session.room}` : ''}
            </span>
          </div>
        </div>

        <div className="classroom-top-meta">
          <span className="class-timer">{formatTimer(elapsed)}</span>
          <span className="class-network">
            <Icon name="wifi" size={14}  /> {joined ? 'Đã kết nối' : isLive ? 'Đang kết nối' : 'Chế độ xem'}
          </span>
          {session?.recording && (
            <span
              className="recording-pill is-recording"
              title="Buổi học đang được ghi hình"
            >
              <Icon name="album" size={13}  /> Đang ghi hình
            </span>
          )}
          {isStudent && (
            <button
              type="button"
              className={`consent-pill ${recordingConsent ? 'is-granted' : ''}`}
              onClick={() => void handleToggleConsent()}
              disabled={consentBusy}
              title="Đồng thuận ghi hình buổi học (BR-10)"
            >
              <Icon name="verified_user" size={13}  />
              {recordingConsent ? 'Đã đồng ý ghi hình' : 'Đồng ý ghi hình'}
            </button>
          )}
          <button
            type="button"
            className="class-people-pill"
            onClick={() => {
              setSideTab('participants')
              setSideOpen(true)
            }}
          >
            <Icon name="group" size={14}  />{' '}
            {capacity != null
              ? `${studentParticipants.length}/${capacity}`
              : `${participants.length}`}
          </button>
          <button
            type="button"
            className="class-top-icon"
            aria-label={isFullscreen ? 'Thu nhỏ toàn màn hình' : 'Toàn màn hình'}
            aria-pressed={isFullscreen}
            onClick={() => void toggleFullscreen()}
          >
            {isFullscreen ? <Icon name="fullscreen_exit" size={17}  /> : <Icon name="fullscreen" size={17}  />}
          </button>
          <button
            type="button"
            className="class-top-icon"
            aria-label={sideOpen ? 'Ẩn bảng bên' : 'Hiện bảng bên'}
            onClick={() => setSideOpen((value) => !value)}
          >
            <Icon name="dock_to_right" size={17}  />
          </button>
        </div>
      </header>

      {loadError && (
        <div className="classroom-error-banner" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={() => void loadSessionState(activeSessionId, false)}>
            Thử lại
          </button>
        </div>
      )}

      <div className="classroom-body">
        {isStaff && (
          <aside className="tool-rail" aria-label="Công cụ bảng trắng">
            <span className="tool-rail-label">Bảng</span>
            {BOARD_TOOLS.map((item) => (
              <button
                type="button"
                key={item.id}
                className={`class-tool ${tool === item.id ? 'is-active' : ''}`}
                onClick={() => setTool(item.id)}
                aria-label={item.label}
                aria-pressed={tool === item.id}
                title={item.label}
              >
                <Icon name={item.icon} size={18} />
              </button>
            ))}
            <span className="tool-divider" />
            <div className="board-color-picker" role="group" aria-label="Màu bút vẽ">
              {BOARD_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  className={`board-color-swatch ${brushColor === color.value ? 'is-active' : ''}`}
                  style={{ backgroundColor: color.value }}
                  onClick={() => {
                    setBrushColor(color.value)
                    if (tool === 'select' || tool === 'eraser') setTool('pen')
                  }}
                  aria-label={`Màu ${color.label}`}
                  aria-pressed={brushColor === color.value}
                  title={color.label}
                />
              ))}
            </div>
            <span className="tool-divider" />
            <button
              type="button"
              className="class-tool"
              onClick={handleUndo}
              disabled={currentStrokes.length === 0}
              aria-label="Hoàn tác"
              title="Hoàn tác"
            >
              <Icon name="undo" size={18}  />
            </button>
            <button
              type="button"
              className="class-tool"
              onClick={handleRedo}
              disabled={currentRedo.length === 0}
              aria-label="Làm lại"
              title="Làm lại"
            >
              <Icon name="redo" size={18}  />
            </button>
            <button
              type="button"
              className="class-tool"
              onClick={handleClearBoard}
              disabled={currentStrokes.length === 0}
              aria-label="Xóa bảng"
              title="Xóa nét vẽ trên slide này"
            >
              <Icon name="delete" size={17}  />
            </button>
          </aside>
        )}

        <main className="stage">
          <div className="stage-toolbar">
            <div className="stage-lesson">
              <span className="stage-lesson-mark">∑</span>
              <span>
                <small>{classItem?.subject ?? 'Bảng trắng tương tác'}</small>
                <strong>{slide.title}</strong>
              </span>
            </div>
            <div className="stage-toolbar-right">
              <div className="board-zoom-controls" aria-label="Thu phóng bảng trắng">
                <button
                  type="button"
                  className="stage-small-button board-zoom-button"
                  onClick={() => stepZoom(-1)}
                  disabled={zoom <= 50}
                  aria-label="Thu nhỏ bảng trắng"
                  title="Thu nhỏ bảng trắng"
                >
                  <Icon name="zoom_out" size={15}  />
                </button>
                <button
                  type="button"
                  className="stage-small-button board-zoom-label"
                  onClick={resetZoom}
                  aria-label="Đặt lại mức zoom 100%"
                  title="Đặt lại mức zoom 100%"
                >
                  {Math.round(zoom)}%
                </button>
                <button
                  type="button"
                  className="stage-small-button board-zoom-button"
                  onClick={() => stepZoom(1)}
                  disabled={zoom >= 300}
                  aria-label="Phóng to bảng trắng"
                  title="Phóng to bảng trắng"
                >
                  <Icon name="zoom_in" size={15}  />
                </button>
              </div>
              <span className="stage-page">
                Trang {slideIndex + 1} / {SLIDES.length}
              </span>
              <div className="slide-menu-wrap" onMouseLeave={() => setSlideMenuOpen(false)}>
                <button
                  type="button"
                  className="stage-small-button"
                  aria-haspopup="menu"
                  aria-expanded={slideMenuOpen}
                  onClick={() => setSlideMenuOpen((value) => !value)}
                >
                  <Icon name="grid_view" size={15}  /> Slide
                </button>
                {slideMenuOpen && (
                  <div className="slide-menu" role="menu" aria-label="Danh sách slide">
                    {SLIDES.map((item, index) => (
                      <button
                        key={item.title}
                        type="button"
                        role="menuitem"
                        className={index === slideIndex ? 'is-active' : ''}
                        onClick={() => {
                          setSlideIndex(index)
                          setSlideMenuOpen(false)
                        }}
                      >
                        <span className="slide-menu-index">{index + 1}</span>
                        <span>{item.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                className={`stage-small-button ${presenting ? 'is-active' : ''}`}
                aria-pressed={presenting}
                onClick={() => setPresenting((value) => !value)}
              >
                <Icon name="play_arrow" size={14}  /> Trình chiếu
              </button>
            </div>
          </div>

          <div className="board-wrap" ref={boardWrapRef}>
            <div
              ref={boardCanvasRef}
              className={`board-canvas tool-${isStaff ? tool : 'select'}`}
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})` }}
              tabIndex={0}
              role="region"
              aria-label={`Slide ${slideIndex + 1} trên ${SLIDES.length}: ${slide.title}. Dùng phím mũi tên trái hoặc phải để chuyển slide. Phím cộng/trừ để phóng/thu bảng trắng, phím 0 để đặt lại 100%.`}
              onPointerDown={handleBoardPointerDown}
              onPointerMove={handleBoardPointerMove}
              onPointerUp={finishBoardPan}
              onPointerCancel={finishBoardPan}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  setSlideIndex((value) => Math.min(value + 1, SLIDES.length - 1))
                }
                if (event.key === 'ArrowLeft') {
                  event.preventDefault()
                  setSlideIndex((value) => Math.max(value - 1, 0))
                }
                if (event.key === '+' || event.key === '=') {
                  event.preventDefault()
                  stepZoom(1)
                }
                if (event.key === '-') {
                  event.preventDefault()
                  stepZoom(-1)
                }
                if (event.key === '0') {
                  event.preventDefault()
                  resetZoom()
                }
              }}
            >
              <div className="board-grid" />
              <div className="board-slide">
                <div className="slide-header">
                  <span className="slide-kicker">{slide.kicker}</span>
                  <h2>{slide.title}</h2>
                  <p>{slide.subtitle}</p>
                </div>

                <div className="slide-content">
                  <div className="slide-formula">
                    <span>{slide.formulaLabel}</span>
                    <strong>
                      {slide.formula} {slide.formulaNote && <em>{slide.formulaNote}</em>}
                    </strong>
                    {slide.rows.map((row) => (
                      <div className="formula-row" key={row.label}>
                        <span>{row.label}</span>
                        <b>{row.value}</b>
                      </div>
                    ))}
                  </div>

                  <div className="slide-graph">
                    <svg viewBox="0 0 330 260" role="img" aria-label="Đồ thị parabol minh họa">
                      <defs>
                        <linearGradient id="boardGraphFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0e7c66" stopOpacity=".22" />
                          <stop offset="100%" stopColor="#0e7c66" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <g stroke="#d8dfd7" strokeWidth="1">
                        <path d="M30 30 V230 M30 230 H300" />
                        <path d="M30 70 H300 M30 110 H300 M30 150 H300 M30 190 H300" />
                        <path d="M94 30 V230 M158 30 V230 M222 30 V230 M286 30 V230" />
                      </g>
                      <path
                        d="M52 218 C96 218 92 64 158 64 C224 64 220 218 286 218"
                        fill="none"
                        stroke="#0e7c66"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                      <path
                        d="M52 218 C96 218 92 64 158 64 C224 64 220 218 286 218 L286 230 L52 230 Z"
                        fill="url(#boardGraphFill)"
                      />
                      <path
                        d="M158 46 V230"
                        stroke="#f26b5b"
                        strokeWidth="2"
                        strokeDasharray="5 5"
                      />
                      <circle cx="158" cy="64" r="6" fill="#0e7c66" />
                      <circle
                        cx="158"
                        cy="64"
                        r="13"
                        fill="none"
                        stroke="#0e7c66"
                        strokeOpacity=".25"
                      />
                      <text x="172" y="56" fill="#0e7c66" fontSize="14" fontWeight="700">
                        I
                      </text>
                      <text x="168" y="238" fill="#8b978f" fontSize="11">
                        x
                      </text>
                      <text x="18" y="42" fill="#8b978f" fontSize="11">
                        y
                      </text>
                      <text x="42" y="224" fill="#8b978f" fontSize="10">
                        O
                      </text>
                    </svg>
                  </div>
                </div>

                <div className="slide-note">
                  <span className="note-pin" />
                  <strong>Ghi chú bài giảng</strong>
                  <p>{slide.note}</p>
                </div>

                <div className="slide-footer">
                  <span>EduRoom • Bảng trắng tương tác</span>
                  <span>
                    Trang {slideIndex + 1} / {SLIDES.length}
                  </span>
                </div>
              </div>

              <div className="board-sticky">
                <span>{slide.sticky}</span>
                <strong>{slide.stickyText}</strong>
              </div>

              <canvas
                ref={canvasRef}
                className={`board-draw-layer ${!isStaff || tool === 'select' ? 'is-passthrough' : ''}`}
                onPointerDown={isStaff ? handleCanvasPointerDown : undefined}
                onPointerMove={isStaff ? handleCanvasPointerMove : undefined}
                onPointerUp={isStaff ? finishStroke : undefined}
                onPointerCancel={isStaff ? finishStroke : undefined}
                aria-label="Lớp vẽ bảng trắng tương tác"
              />
            </div>

            <div className="stage-video-tile">
              <div className={`teacher-video ${teacherTileCameraOn ? 'is-on' : ''}`}>
                {teacherTileCameraOn ? (
                  <div className="video-placeholder">
                    <span className="video-avatar">{initialsOf(teacherTileName)}</span>
                    <span className="video-name">{teacherTileName}</span>
                  </div>
                ) : (
                  <div className="video-off">
                    <Avatar name={teacherTileName} size="lg" />
                    <span>Camera đang tắt</span>
                  </div>
                )}
                <span className="video-mic">
                  {teacherTileMicOn ? <Icon name="mic" size={13}  /> : <Icon name="mic_off" size={13}  />}
                </span>
              </div>
            </div>

            <div className="stage-students">
              <span className="stage-students-label">
                Học sinh đang tham gia ({studentParticipants.length})
              </span>
              <div className="student-strip">
                {visibleStripStudents.length === 0 ? (
                  <div className="student-tile">
                    <span>Chưa có học sinh vào phòng</span>
                  </div>
                ) : (
                  visibleStripStudents.map((student, index) => (
                    <div className="student-tile" key={student.id}>
                      <span
                        className={`student-avatar ${AVATAR_TONES[index % AVATAR_TONES.length]}`}
                      >
                        {initialsOf(student.name)}
                      </span>
                      <span>{shortNameOf(student.name)}</span>
                      {student.hand && <Icon name="back_hand" size={13} className="hand-raised"  />}
                    </div>
                  ))
                )}
                {extraStripCount > 0 && (
                  <button
                    type="button"
                    className="student-more"
                    onClick={() => {
                      setSideTab('participants')
                      setSideOpen(true)
                    }}
                  >
                    +{extraStripCount}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="class-controls">
            <div className="controls-left">
              <button
                type="button"
                className={`control-button ${micOn ? 'is-on' : 'is-off'}`}
                onClick={() => void syncAttendanceToggle({ mic: !micOn })}
                disabled={!isLive}
                aria-label={micOn ? 'Tắt micro' : 'Bật micro'}
                title={micOn ? 'Tắt micro' : 'Bật micro'}
              >
                {micOn ? <Icon name="mic" size={19}  /> : <Icon name="mic_off" size={19}  />}
              </button>
              <button
                type="button"
                className={`control-button ${cameraOn ? 'is-on' : 'is-off'}`}
                onClick={() => void syncAttendanceToggle({ camera: !cameraOn })}
                disabled={!isLive}
                aria-label={cameraOn ? 'Tắt camera' : 'Bật camera'}
                title={cameraOn ? 'Tắt camera' : 'Bật camera'}
              >
                {cameraOn ? <Icon name="videocam" size={19}  /> : <Icon name="videocam_off" size={19}  />}
              </button>
              {isStaff && (
                <button
                  type="button"
                  className={`control-button ${sharing ? 'is-active' : ''}`}
                  onClick={() => {
                    const next = !sharing
                    setSharing(next)
                    onNotify(
                      next
                        ? 'Đang bật chế độ trình chiếu bảng trắng cho lớp.'
                        : 'Đã dừng chia sẻ màn hình.',
                    )
                  }}
                  aria-label="Chia sẻ màn hình"
                  title="Chia sẻ màn hình"
                >
                  <Icon name="present_to_all" size={19}  />
                </button>
              )}
            </div>

            <div className="controls-center">
              <button
                type="button"
                className={`control-button ${!isStaff ? 'control-pill-button student-hand-cta' : ''} ${handRaised ? 'is-active hand-active' : ''}`}
                onClick={() => void syncAttendanceToggle({ hand: !handRaised })}
                disabled={!isLive}
                aria-label={handRaised ? 'Hạ tay' : 'Giơ tay'}
                title={handRaised ? 'Hạ tay' : 'Giơ tay'}
              >
                <Icon name="back_hand" size={18}  />
                {!isStaff && <span>{handRaised ? 'Đang giơ tay' : 'Giơ tay'}</span>}
              </button>
              <button
                type="button"
                className={`control-button ${!isStaff ? 'control-pill-button' : ''} ${sideOpen && sideTab === 'tasks' ? 'is-active' : ''}`}
                onClick={() => {
                  setSideTab('tasks')
                  setSideOpen(true)
                }}
                aria-label="Khảo sát lớp học"
                title="Khảo sát lớp học"
              >
                <Icon name="bar_chart" size={18}  />
                {!isStaff && <span>Khảo sát</span>}
              </button>
              <button
                type="button"
                className={`control-button ${!isStaff ? 'control-pill-button' : ''} ${sideOpen && sideTab === 'chat' ? 'is-active' : ''}`}
                onClick={() => {
                  setSideTab('chat')
                  setSideOpen(true)
                }}
                aria-label={isStaff ? 'Trò chuyện lớp học' : 'Hỏi đáp trong lớp'}
                title={isStaff ? 'Trò chuyện lớp học' : 'Hỏi đáp trong lớp'}
              >
                <Icon name="chat_bubble" size={18}  />
                {!isStaff && <span>Hỏi đáp</span>}
              </button>
              {isStudent && (
                <button
                  type="button"
                  className={`control-button control-pill-button student-consent-cta ${recordingConsent ? 'is-granted' : ''}`}
                  onClick={() => void handleToggleConsent()}
                  disabled={consentBusy}
                  title="Đồng thuận ghi hình buổi học (BR-10)"
                >
                  <Icon name="verified_user" size={17}  />
                  <span>{recordingConsent ? 'BR-10: Đã đồng ý' : 'BR-10: Ghi hình'}</span>
                </button>
              )}
              {isStaff && (
                <button
                  type="button"
                  className={`control-button ${sideOpen && sideTab === 'participants' ? 'is-active' : ''}`}
                  onClick={() => {
                    setSideTab('participants')
                    setSideOpen(true)
                  }}
                  aria-label="Danh sách thành viên"
                  title="Danh sách thành viên"
                >
                  <Icon name="group" size={19}  />
                </button>
              )}
            </div>

            <div className="controls-right">
              {isStaff && isLive && (
                <button
                  type="button"
                  className="end-session-button"
                  onClick={() => setConfirmEndOpen(true)}
                  disabled={endingSession}
                >
                  <Icon name="stop_circle" size={17}  /> Kết thúc buổi
                </button>
              )}
              <button type="button" className="leave-button" onClick={() => void handleLeave()}>
                <Icon name="call_end" size={18}  /> Rời lớp
              </button>
            </div>
          </div>
        </main>

        {sideOpen && (
          <aside className="class-side">
            <div className="class-side-head">
              <div className="side-tabs" role="group" aria-label="Bảng lớp học">
                <button
                  type="button"
                  aria-pressed={sideTab === 'participants'}
                  className={sideTab === 'participants' ? 'is-active' : ''}
                  onClick={() => setSideTab('participants')}
                >
                  <Icon name="group" size={15}  /> Thành viên
                </button>
                <button
                  type="button"
                  aria-pressed={sideTab === 'chat'}
                  className={sideTab === 'chat' ? 'is-active' : ''}
                  onClick={() => setSideTab('chat')}
                >
                  <Icon name="chat_bubble" size={15}  /> {isStaff ? 'Chat' : 'Hỏi đáp'}
                  {messages.length > 0 && <span className="side-badge">{messages.length}</span>}
                </button>
                <button
                  type="button"
                  aria-pressed={sideTab === 'tasks'}
                  className={sideTab === 'tasks' ? 'is-active' : ''}
                  onClick={() => setSideTab('tasks')}
                >
                  <Icon name="assignment_turned_in" size={15}  /> Bình chọn
                </button>
              </div>
              <button
                type="button"
                className="side-close"
                onClick={() => setSideOpen(false)}
                aria-label="Đóng bảng bên"
              >
                <Icon name="close" size={16}  />
              </button>
            </div>

            {sideTab === 'participants' && (
              <div className="side-body">
                {loadingState && participants.length === 0 ? (
                  <p className="side-empty-note">Đang tải danh sách thành viên...</p>
                ) : (
                  <>
                    <div className="side-section-head">
                      <span>Giáo viên &amp; trợ giảng</span>
                      <Badge tone="soft">{staffParticipants.length}</Badge>
                    </div>
                    <div className="participant-list">
                      {staffParticipants.length === 0 ? (
                        <p className="side-empty-note">Chưa có giáo viên trong phòng.</p>
                      ) : (
                        staffParticipants.map((person) => (
                          <div className="participant" key={person.id}>
                            <Avatar name={person.name} size="sm" />
                            <span className="participant-copy">
                              <strong>
                                {person.name}
                                {Number(person.id) === user.id ? ' (Bạn)' : ''}
                              </strong>
                              <small>
                                {String(person.role).toLowerCase() === 'assistant'
                                  ? 'Trợ giảng'
                                  : 'Giáo viên'}
                              </small>
                            </span>
                            <span className={`participant-mic ${person.mic ? 'is-on' : ''}`}>
                              {person.mic ? <Icon name="mic" size={13}  /> : <Icon name="mic_off" size={13}  />}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="side-section-head participant-head">
                      <span>Học sinh</span>
                      <span className="side-count">
                        {capacity != null
                          ? `${studentParticipants.length}/${capacity}`
                          : studentParticipants.length}
                      </span>
                    </div>
                    <div className="participant-list">
                      {studentParticipants.length === 0 ? (
                        <p className="side-empty-note">Chưa có học sinh tham gia buổi học này.</p>
                      ) : (
                        studentParticipants.map((person) => {
                          const normalizedStatus = normalizeAttendanceStatus(person.attendanceStatus)
                          const isMarking = markingUserId === Number(person.id)
                          return (
                            <div className="participant participant-student" key={person.id}>
                              <Avatar name={person.name} size="sm" />
                              <span className="participant-copy">
                                <strong>
                                  {person.name}
                                  {Number(person.id) === user.id ? ' (Bạn)' : ''}
                                </strong>
                                <small>
                                  {person.hand
                                    ? 'Đang giơ tay • '
                                    : ''}
                                  {attendanceStatusLabel(normalizedStatus)}
                                  {person.durationMinutes > 0
                                    ? ` • ${person.durationMinutes}p`
                                    : ''}
                                </small>
                              </span>
                              {person.hand && (
                                <span className="participant-hand" title="Đang giơ tay">
                                  <Icon name="back_hand" size={13}  />
                                </span>
                              )}
                              {isStaff ? (
                                <select
                                  className="participant-attendance-select"
                                  aria-label={`Điểm danh ${person.name}`}
                                  value={normalizedStatus}
                                  disabled={isMarking}
                                  onChange={(event) =>
                                    void handleMarkAttendance(
                                      person,
                                      event.target.value as AttendanceStatus,
                                    )
                                  }
                                >
                                  {ATTENDANCE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className={`participant-mic ${person.mic ? 'is-on' : ''}`}>
                                  {person.mic ? <Icon name="mic" size={13}  /> : <Icon name="mic_off" size={13}  />}
                                </span>
                              )}
                            </div>
                          )
                        })
                      )}
                    </div>
                  </>
                )}

                {isStudent && (
                  <div className="side-consent-box">
                    <div className="side-consent-head">
                      <Icon name="verified_user" size={15}  />
                      <strong>Đồng thuận ghi hình (BR-10)</strong>
                    </div>
                    <p>
                      Trạng thái:{' '}
                      <b>{recordingConsent ? 'Đã đồng ý ghi hình' : 'Chưa đồng ý ghi hình'}</b>
                    </p>
                    <button
                      type="button"
                      className="side-action-button"
                      onClick={() => void handleToggleConsent()}
                      disabled={consentBusy}
                    >
                      {consentBusy
                        ? 'Đang lưu...'
                        : recordingConsent
                          ? 'Rút lại đồng thuận ghi hình'
                          : 'Đồng ý ghi hình buổi học này'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {sideTab === 'chat' && (
              <div className="side-body side-chat">
                <div className="side-section-head">
                  <span>Trò chuyện lớp học</span>
                  <span className="side-count">{messages.length} tin nhắn</span>
                </div>
                <div className="class-chat-list" ref={chatListRef}>
                  {messages.length === 0 ? (
                    <p className="side-empty-note">
                      Chưa có tin nhắn nào trong buổi học này. Hãy bắt đầu cuộc trò chuyện!
                    </p>
                  ) : (
                    messages.map((message) => (
                      <div
                        className={`class-chat-message ${message.mine ? 'is-mine' : ''}`}
                        key={message.id}
                      >
                        {!message.mine && <Avatar name={message.author} size="xs" />}
                        <div>
                          <span className="class-chat-author">
                            {message.mine ? 'Bạn' : message.author} <small>{message.time}</small>
                          </span>
                          <p>{message.text}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="class-chat-compose">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        void handleSendMessage()
                      }
                    }}
                    placeholder="Nhắn cho lớp..."
                    aria-label="Nhắn cho lớp"
                    disabled={sendingMessage}
                  />
                  <button
                    type="button"
                    className="class-chat-send"
                    onClick={() => void handleSendMessage()}
                    disabled={!draft.trim() || sendingMessage}
                    aria-label="Gửi tin nhắn"
                  >
                    <Icon name="send" size={15}  />
                  </button>
                </div>
              </div>
            )}

            {sideTab === 'tasks' && (
              <div className="side-body">
                <div className="side-section-head">
                  <span>Khảo sát nhanh</span>
                  {activePoll && (
                    <Badge tone={activePoll.status === 'OPEN' ? 'live' : 'closed'} dot>
                      {activePoll.status === 'OPEN' ? 'Đang mở' : 'Đã đóng'}
                    </Badge>
                  )}
                </div>

                {activePoll ? (
                  <div className="poll-card">
                    <div className="poll-head">
                      <span className="poll-icon">
                        <Icon name="bar_chart" size={16}  />
                      </span>
                      <div>
                        <strong>Câu hỏi khảo sát</strong>
                        <small>{activePoll.question}</small>
                      </div>
                    </div>
                    <div className="poll-options">
                      {activePoll.options.map((option) => {
                        const percent =
                          activePoll.totalVotes > 0
                            ? Math.round((option.votes / activePoll.totalVotes) * 100)
                            : 0
                        return (
                          <button
                            type="button"
                            key={option.id}
                            className={`poll-option ${option.selectedByMe ? 'is-selected' : ''}`}
                            disabled={activePoll.status !== 'OPEN' || pollBusy}
                            onClick={() => void handleVotePoll(activePoll.id, option.id)}
                          >
                            <span className="poll-letter">{option.letter}</span>
                            <span className="poll-text">{option.text}</span>
                            <span className="poll-votes">
                              {option.votes} ({percent}%)
                            </span>
                            <span className="poll-bar" style={{ width: `${percent}%` }} />
                            {option.selectedByMe && <Icon name="check" size={14} className="poll-check"  />}
                          </button>
                        )
                      })}
                    </div>
                    <div className="poll-footer">
                      <span>
                        {activePoll.answeredCount}/{activePoll.totalStudents || studentParticipants.length}{' '}
                        học sinh đã trả lời
                      </span>
                      {isStaff && activePoll.status === 'OPEN' && (
                        <button
                          type="button"
                          onClick={() => void handleClosePoll(activePoll.id)}
                          disabled={pollBusy}
                        >
                          Đóng khảo sát
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="side-empty-note">Chưa có khảo sát nào được mở trong buổi học này.</p>
                )}

                {isStaff && (
                  <>
                    {!pollFormOpen ? (
                      <button
                        type="button"
                        className="side-action-button"
                        onClick={() => setPollFormOpen(true)}
                      >
                        <Icon name="add" size={15}  /> Tạo khảo sát mới
                      </button>
                    ) : (
                      <form className="poll-create-form" onSubmit={(event) => void handleCreatePoll(event)}>
                        <div className="poll-create-head">
                          <strong>Tạo khảo sát mới</strong>
                          <button
                            type="button"
                            onClick={() => setPollFormOpen(false)}
                            aria-label="Đóng biểu mẫu khảo sát"
                          >
                            <Icon name="close" size={14}  />
                          </button>
                        </div>
                        <input
                          value={pollQuestion}
                          onChange={(event) => setPollQuestion(event.target.value)}
                          placeholder="Nhập câu hỏi khảo sát..."
                          aria-label="Câu hỏi khảo sát"
                        />
                        <div className="poll-create-options">
                          {pollOptionInputs.map((opt, idx) => (
                            <div className="poll-create-option-row" key={idx}>
                              <input
                                value={opt}
                                onChange={(event) => {
                                  const next = [...pollOptionInputs]
                                  next[idx] = event.target.value
                                  setPollOptionInputs(next)
                                }}
                                placeholder={`Phương án ${String.fromCharCode(65 + idx)}`}
                                aria-label={`Phương án ${String.fromCharCode(65 + idx)}`}
                              />
                              {pollOptionInputs.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPollOptionInputs((curr) => curr.filter((_, i) => i !== idx))
                                  }
                                  aria-label="Xóa phương án"
                                >
                                  <Icon name="close" size={13}  />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                        {pollOptionInputs.length < 6 && (
                          <button
                            type="button"
                            className="poll-add-option"
                            onClick={() => setPollOptionInputs((curr) => [...curr, ''])}
                          >
                            <Icon name="add" size={13}  /> Thêm phương án
                          </button>
                        )}
                        <div className="poll-create-actions">
                          <button
                            type="button"
                            className="poll-cancel-btn"
                            onClick={() => setPollFormOpen(false)}
                            disabled={pollBusy}
                          >
                            Hủy
                          </button>
                          <button type="submit" className="poll-submit-btn" disabled={pollBusy}>
                            {pollBusy ? 'Đang tạo...' : 'Mở khảo sát'}
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}

                <div className="side-note">
                  <Icon name="verified_user" size={15}  />
                  <span>
                    {session?.recording
                      ? 'Buổi học đang được ghi hình theo chính sách đồng thuận BR-10.'
                      : 'Buổi học hiện không bật ghi hình.'}
                  </span>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {handRaised && (
        <div className="raised-hand-toast">
          <Icon name="back_hand" size={15}  /> Bạn đã giơ tay
        </div>
      )}

      {confirmEndOpen && (
        <div className="classroom-modal-overlay" onClick={() => setConfirmEndOpen(false)}>
          <div
            className="classroom-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="classroom-end-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="classroom-end-title">Kết thúc buổi học?</h3>
            <p>
              Toàn bộ thời lượng tham gia của học sinh sẽ được chốt vào bảng điểm danh và buổi học
              chuyển sang trạng thái <strong>Đã kết thúc</strong>.
            </p>
            <div className="classroom-modal-actions">
              <button
                type="button"
                className="classroom-modal-cancel"
                onClick={() => setConfirmEndOpen(false)}
                disabled={endingSession}
              >
                Hủy
              </button>
              <button
                type="button"
                className="classroom-modal-danger"
                onClick={() => void handleEndSession()}
                disabled={endingSession}
              >
                {endingSession ? 'Đang kết thúc...' : 'Xác nhận kết thúc'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
