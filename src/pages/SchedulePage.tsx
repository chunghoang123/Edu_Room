import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import {
  ApiError,
  cancelSession,
  createSession,
  endSession,
  fetchSessionAttendances,
  fetchWeekSchedule,
  markStudentAttendance,
  startSession,
} from '../api/client'
import { weekDays } from '../data'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { Avatar, Badge } from '../components/ui'
import type {
  AttendanceStatus,
  AuthUser,
  ClassItem,
  ScheduleItem,
  SessionParticipant,
} from '../types'

function mondayFor(offset: number): Date {
  const today = new Date()
  const day = today.getDay()
  const diff = day === 0 ? -6 : 1 - day
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + diff + offset * 7)
}

function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function formatRange(monday: Date): string {
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  const formatter = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' })
  return `${formatter.format(monday)} – ${formatter.format(sunday)}/${sunday.getFullYear()}`
}

function minutesBetween(start: string, end: string): number {
  const [startHour, startMinute] = start.split(':').map(Number)
  const [endHour, endMinute] = end.split(':').map(Number)
  const minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute)
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0
}

const ATTENDANCE_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'PRESENT', label: 'Có mặt' },
  { value: 'LATE', label: 'Đi muộn' },
  { value: 'ABSENT', label: 'Vắng mặt' },
  { value: 'EXCUSED', label: 'Có phép' },
]

export function SchedulePage({
  user,
  classes,
  onEnterSession,
  onReloadData,
  onNotify,
}: {
  user: AuthUser
  classes: ClassItem[]
  onJoinClass?: () => void
  onEnterSession: (sessionId: string | number, cls?: ClassItem | null) => void
  onReloadData: () => Promise<void>
  onNotify: (message: string) => void
}) {
  const isAdmin = user.role === 'ADMIN'
  const isStudent = user.role === 'STUDENT'
  const canManage = user.role === 'ADMIN' || user.role === 'TEACHER'
  const canMarkAttendance =
    user.role === 'ADMIN' || user.role === 'TEACHER' || user.role === 'ASSISTANT'

  const [weekOffset, setWeekOffset] = useState(0)
  const [items, setItems] = useState<ScheduleItem[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [todayIso] = useState(() => toIsoDate(new Date()))

  // Modal tạo buổi học
  const [createOpen, setCreateOpen] = useState(false)
  const [classId, setClassId] = useState('')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayIso)
  const [startTime, setStartTime] = useState('08:30')
  const [endTime, setEndTime] = useState('10:00')
  const [room, setRoom] = useState('Phòng trực tuyến 01')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Modal chi tiết buổi học
  const [selectedSession, setSelectedSession] = useState<ScheduleItem | null>(null)
  const [detailTab, setDetailTab] = useState<'info' | 'attendance'>('info')
  const [recording, setRecording] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // Điểm danh trong modal chi tiết
  const [attendances, setAttendances] = useState<SessionParticipant[]>([])
  const [attendanceLoading, setAttendanceLoading] = useState(false)
  const [markingUserId, setMarkingUserId] = useState<string | null>(null)

  const createDialogRef = useDialogFocus(createOpen, () => setCreateOpen(false))
  const detailDialogRef = useDialogFocus(Boolean(selectedSession), () => setSelectedSession(null))

  const changeWeek = (next: number) => {
    if (next === weekOffset) return
    setLoading(true)
    setWeekOffset(next)
  }

  const monday = useMemo(() => mondayFor(weekOffset), [weekOffset])
  const range = useMemo(() => formatRange(monday), [monday])
  const dayDates = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index)
        return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(d)
      }),
    [monday],
  )

  useEffect(() => {
    let cancelled = false
    fetchWeekSchedule(toIsoDate(monday))
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setItems([])
        onNotify(error instanceof ApiError ? error.message : 'Không tải được lịch dạy từ máy chủ.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [monday, reloadKey, onNotify])

  const selectedSessionId = selectedSession?.id ?? null

  useEffect(() => {
    if (!selectedSessionId || detailTab !== 'attendance' || !canMarkAttendance) return
    let cancelled = false
    fetchSessionAttendances(selectedSessionId)
      .then((list) => {
        if (!cancelled) setAttendances(list)
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setAttendances([])
          onNotify(error instanceof ApiError ? error.message : 'Không tải được danh sách điểm danh.')
        }
      })
      .finally(() => {
        if (!cancelled) setAttendanceLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedSessionId, detailTab, canMarkAttendance, onNotify])

  const openCreateModal = () => {
    setClassId(classes[0]?.id ?? '')
    setTitle('')
    setDate(todayIso)
    setStartTime('08:30')
    setEndTime('10:00')
    setRoom('Phòng trực tuyến 01')
    setCreateError(null)
    setCreateOpen(true)
  }

  const openSessionDetail = (item: ScheduleItem) => {
    setSelectedSession(item)
    setDetailTab('info')
    setRecording(false)
    setActionError(null)
    setAttendances([])
  }

  const refreshSchedule = () => {
    setLoading(true)
    setReloadKey((k) => k + 1)
    void onReloadData()
  }

  const handleCreateSession = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!classId) {
      setCreateError('Vui lòng chọn lớp học.')
      return
    }
    if (minutesBetween(startTime, endTime) <= 0) {
      setCreateError('Giờ kết thúc phải sau giờ bắt đầu.')
      return
    }
    setCreating(true)
    setCreateError(null)
    try {
      await createSession({
        classId: Number(classId),
        title: title.trim() || undefined,
        startsAt: `${date}T${startTime}:00`,
        endsAt: `${date}T${endTime}:00`,
        room: room.trim() || undefined,
      })
      setCreateOpen(false)
      refreshSchedule()
      onNotify('Đã tạo buổi học mới thành công.')
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409 || error.code === 'SCHEDULE_CONFLICT') {
          setCreateError(`Trùng lịch: ${error.message}`)
        } else {
          setCreateError(error.message)
        }
      } else {
        setCreateError('Không thể tạo buổi học. Vui lòng thử lại.')
      }
    } finally {
      setCreating(false)
    }
  }

  const handleStartSession = async () => {
    if (!selectedSession || actionBusy) return
    setActionBusy(true)
    setActionError(null)
    try {
      await startSession(selectedSession.id, recording)
      setSelectedSession({ ...selectedSession, status: 'live' })
      refreshSchedule()
      onNotify(`Buổi học “${selectedSession.title}” đã bắt đầu.`)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'CONSENT_REQUIRED') {
          setActionError(`Thiếu đồng thuận ghi hình (BR-10): ${error.message}`)
        } else {
          setActionError(error.message)
        }
      } else {
        setActionError('Không thể bắt đầu buổi học.')
      }
    } finally {
      setActionBusy(false)
    }
  }

  const handleEndSession = async () => {
    if (!selectedSession || actionBusy) return
    setActionBusy(true)
    setActionError(null)
    try {
      await endSession(selectedSession.id)
      setSelectedSession({ ...selectedSession, status: null })
      refreshSchedule()
      onNotify(`Đã kết thúc buổi học “${selectedSession.title}”.`)
    } catch (error) {
      setActionError(error instanceof ApiError ? error.message : 'Không thể kết thúc buổi học.')
    } finally {
      setActionBusy(false)
    }
  }

  const handleCancelSession = async () => {
    if (!selectedSession || actionBusy) return
    setActionBusy(true)
    setActionError(null)
    try {
      await cancelSession(selectedSession.id)
      setSelectedSession({ ...selectedSession, status: 'cancelled' })
      refreshSchedule()
      onNotify(`Đã hủy buổi học “${selectedSession.title}”.`)
    } catch (error) {
      setActionError(error instanceof ApiError ? error.message : 'Không thể hủy buổi học.')
    } finally {
      setActionBusy(false)
    }
  }

  const handleEnterClassroom = () => {
    if (!selectedSession) return
    const matchedClass = classes.find((c) => c.title === selectedSession.className) ?? null
    const id = selectedSession.id
    setSelectedSession(null)
    onEnterSession(id, matchedClass)
  }

  const handleMarkAttendance = async (participant: SessionParticipant, status: AttendanceStatus) => {
    if (!selectedSession) return
    const userId = Number(participant.id)
    if (!Number.isFinite(userId)) return
    setMarkingUserId(participant.id)
    try {
      await markStudentAttendance(selectedSession.id, userId, status)
      setAttendances((prev) =>
        prev.map((p) => (p.id === participant.id ? { ...p, attendanceStatus: status } : p)),
      )
      onNotify(`Đã cập nhật điểm danh cho ${participant.name}.`)
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không thể cập nhật điểm danh.')
    } finally {
      setMarkingUserId(null)
    }
  }

  const liveCount = items.filter((item) => item.status === 'live').length
  const cancelledCount = items.filter((item) => item.status === 'cancelled').length
  const totalMinutes = items.reduce((total, item) => total + minutesBetween(item.start, item.end), 0)
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10

  const featuredStudentSession = useMemo(() => {
    const live = items.find((item) => item.status === 'live')
    if (live) return live
    return items.find((item) => item.status !== 'cancelled') ?? null
  }, [items])

  const enterDirectSession = (session: ScheduleItem) => {
    const matchedClass = classes.find((c) => c.title === session.className) ?? null
    onEnterSession(session.id, matchedClass)
  }

  return (
    <div className="page schedule-page">
      <div className="page-heading">
        <div>
          <div className="role-eyebrow-row">
            <span className="eyebrow">
              {isAdmin
                ? 'Quản trị đào tạo'
                : isStudent
                  ? 'Góc học tập'
                  : 'Kế hoạch giảng dạy'}
            </span>
            {isAdmin && <span className="admin-role-badge">Điều hành toàn trường</span>}
          </div>
          <h1>
            {isAdmin
              ? 'Lịch học toàn trường'
              : isStudent
                ? 'Thời khóa biểu của tôi'
                : 'Lịch giảng dạy'}
          </h1>
          <p>
            {isAdmin
              ? 'Giám sát toàn bộ lịch dạy và phòng học của các lớp trong tổ chức.'
              : isStudent
                ? 'Theo dõi lịch học trong tuần và vào lớp trực tuyến chỉ với một chạm.'
                : 'Quản lý lịch giảng dạy trong tuần, bắt đầu buổi học và điểm danh học sinh.'}
          </p>
        </div>
        {canManage && (
          <div className="heading-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={openCreateModal}
              disabled={classes.length === 0}
            >
              <Icon name="add" size={17}  /> Tạo buổi học
            </button>
          </div>
        )}
      </div>

      {isStudent && featuredStudentSession && (
        <section
          className={`student-schedule-banner panel ${
            featuredStudentSession.status === 'live' ? 'is-live' : ''
          }`}
        >
          <div className="student-schedule-banner-copy">
            <div className="modal-badge-row">
              {featuredStudentSession.status === 'live' ? (
                <Badge tone="live" dot>
                  Đang diễn ra ngay lúc này
                </Badge>
              ) : (
                <Badge tone="upcoming">Buổi học tiếp theo</Badge>
              )}
              <span className="modal-class-pill">{featuredStudentSession.className}</span>
            </div>
            <h2>{featuredStudentSession.title}</h2>
            <p>
              <span>
                <Icon name="calendar_month" size={13}  /> {weekDays[featuredStudentSession.day] ?? ''} (
                {dayDates[featuredStudentSession.day] ?? ''})
              </span>
              <span>
                <Icon name="schedule" size={13}  /> {featuredStudentSession.start} – {featuredStudentSession.end}
              </span>
              <span>
                <Icon name="location_on" size={13}  /> {featuredStudentSession.room}
              </span>
            </p>
          </div>
          <div className="student-schedule-banner-action">
            {featuredStudentSession.status === 'live' ? (
              <button
                type="button"
                className="button button-primary"
                onClick={() => enterDirectSession(featuredStudentSession)}
              >
                <Icon name="play_arrow" size={15}  /> Vào lớp ngay
              </button>
            ) : (
              <button
                type="button"
                className="button button-muted"
                onClick={() => openSessionDetail(featuredStudentSession)}
              >
                Xem chi tiết
              </button>
            )}
          </div>
        </section>
      )}

      <div className="schedule-summary">
        <article>
          <span className="summary-icon summary-green">
            <Icon name="calendar_month" size={18}  />
          </span>
          <div>
            <strong>{items.length}</strong>
            <span>buổi học tuần này</span>
          </div>
        </article>
        <article>
          <span className="summary-icon summary-blue">
            <Icon name="schedule" size={18}  />
          </span>
          <div>
            <strong>{totalHours}h</strong>
            <span>tổng thời lượng</span>
          </div>
        </article>
        <article>
          <span className="summary-icon summary-coral">
            <Icon name="videocam" size={18}  />
          </span>
          <div>
            <strong>{liveCount}</strong>
            <span>buổi đang diễn ra</span>
          </div>
        </article>
        <article>
          <span className="summary-icon summary-amber">
            <Icon name="arrow_outward" size={18}  />
          </span>
          <div>
            <strong>{cancelledCount}</strong>
            <span>buổi đã hủy</span>
          </div>
        </article>
      </div>

      <section className="schedule-board panel">
        <div className="schedule-toolbar">
          <div className="week-nav">
            <button type="button" aria-label="Tuần trước" onClick={() => changeWeek(weekOffset - 1)}>
              <Icon name="chevron_left" size={17}  />
            </button>
            <div>
              <span>Tuần {weekOffset === 0 ? 'này' : weekOffset > 0 ? `+${weekOffset}` : weekOffset}</span>
              <strong>{range}</strong>
            </div>
            <button type="button" aria-label="Tuần sau" onClick={() => changeWeek(weekOffset + 1)}>
              <Icon name="chevron_right" size={17}  />
            </button>
          </div>
          <div className="schedule-toolbar-right">
            <span className="legend">
              <i className="legend-dot legend-live" /> Đang diễn ra
            </span>
            <span className="legend">
              <i className="legend-dot legend-cancelled" /> Đã hủy
            </span>
            <button
              type="button"
              className="button button-small button-muted"
              onClick={() => changeWeek(0)}
            >
              Hôm nay
            </button>
          </div>
        </div>

        <div className="week-board">
          {weekDays.map((day, index) => {
            const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index)
            const isToday = toIsoDate(d) === todayIso
            const dayItems = items.filter((item) => item.day === index)
            return (
              <div className={`day-column ${isToday ? 'is-today' : ''}`} key={day}>
                <div className="day-head">
                  <span>{day}</span>
                  <strong>{dayDates[index]}</strong>
                  {isToday && <em>Hôm nay</em>}
                </div>

                <div className="day-events">
                  {loading && <div className="day-empty">Đang tải...</div>}
                  {!loading && dayItems.length === 0 && <div className="day-empty">Chưa có lịch</div>}
                  {dayItems.map((item) => (
                    <button
                      type="button"
                      className={`schedule-event ${item.status === 'live' ? 'is-live' : ''} ${
                        item.status === 'cancelled' ? 'is-cancelled' : ''
                      }`}
                      key={item.id}
                      style={{ borderLeftColor: item.color }}
                      onClick={() => openSessionDetail(item)}
                    >
                      <span className="event-time">
                        {item.start} – {item.end}
                        {item.status === 'live' && (
                          <Badge tone="live" dot>
                            LIVE
                          </Badge>
                        )}
                        {item.status === 'cancelled' && <Badge tone="closed">Đã hủy</Badge>}
                      </span>
                      <strong>{item.title}</strong>
                      <span className="event-meta">{item.className}</span>
                      <span className="event-room">
                        <Icon name="location_on" size={12}  /> {item.room}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Modal tạo buổi học */}
      {createOpen && (
        <div className="modal-overlay" onClick={() => setCreateOpen(false)} role="presentation">
          <div
            ref={createDialogRef}
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-session-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="modal-kicker">
                  <Icon name="calendar_month" size={13}  /> Lập lịch buổi học
                </span>
                <h2 id="create-session-title">Tạo buổi học mới</h2>
                <p>Hệ thống sẽ tự động kiểm tra trùng lịch giáo viên và phòng học.</p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setCreateOpen(false)}
                aria-label="Đóng"
              >
                <Icon name="close" size={18}  />
              </button>
            </div>

            <form onSubmit={(event) => void handleCreateSession(event)}>
              {createError && (
                <div className="inline-alert inline-alert-error" role="alert">
                  <Icon name="warning" size={16}  />
                  <span>{createError}</span>
                </div>
              )}

              <label className="form-field">
                <span>Lớp học</span>
                <select value={classId} onChange={(e) => setClassId(e.target.value)} required>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.title} ({cls.grade})
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Tiêu đề buổi học</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Chương II – Hàm số bậc hai"
                  autoFocus
                />
              </label>

              <div className="form-row">
                <label className="form-field">
                  <span>Ngày học</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Phòng học</span>
                  <input
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Phòng trực tuyến 01"
                  />
                </label>
              </div>

              <div className="form-row">
                <label className="form-field">
                  <span>Giờ bắt đầu</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Giờ kết thúc</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="button button-muted"
                  onClick={() => setCreateOpen(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="button button-primary" disabled={creating}>
                  <Icon name="add" size={16}  /> {creating ? 'Đang tạo...' : 'Tạo buổi học'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal chi tiết buổi học & điểm danh */}
      {selectedSession && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedSession(null)}
          role="presentation"
        >
          <div
            ref={detailDialogRef}
            className="modal-card modal-card-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="modal-badge-row">
                  {selectedSession.status === 'live' ? (
                    <Badge tone="live" dot>
                      Đang diễn ra
                    </Badge>
                  ) : selectedSession.status === 'cancelled' ? (
                    <Badge tone="closed">Đã hủy</Badge>
                  ) : (
                    <Badge tone="upcoming">Đã lên lịch</Badge>
                  )}
                  <span className="modal-class-pill">{selectedSession.className}</span>
                </div>
                <h2 id="session-detail-title">{selectedSession.title}</h2>
                <p>
                  {weekDays[selectedSession.day] ?? ''} ({dayDates[selectedSession.day] ?? ''}) •{' '}
                  {selectedSession.start} – {selectedSession.end} • {selectedSession.room}
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setSelectedSession(null)}
                aria-label="Đóng"
              >
                <Icon name="close" size={18}  />
              </button>
            </div>

            {canMarkAttendance && (
              <div
                className="filter-tabs filter-tabs-compact modal-tabs"
                role="group"
                aria-label="Mục chi tiết buổi học"
              >
                <button
                  type="button"
                  className={detailTab === 'info' ? 'is-active' : ''}
                  aria-pressed={detailTab === 'info'}
                  onClick={() => setDetailTab('info')}
                >
                  Thông tin &amp; Điều khiển
                </button>
                <button
                  type="button"
                  className={detailTab === 'attendance' ? 'is-active' : ''}
                  aria-pressed={detailTab === 'attendance'}
                  onClick={() => {
                    if (detailTab !== 'attendance') {
                      setAttendanceLoading(true)
                      setDetailTab('attendance')
                    }
                  }}
                >
                  <Icon name="group" size={14}  /> Điểm danh
                </button>
              </div>
            )}

            {detailTab === 'info' && (
              <div className="modal-section-stack">
                {actionError && (
                  <div className="inline-alert inline-alert-error" role="alert">
                    <Icon name="warning" size={16}  />
                    <span>{actionError}</span>
                  </div>
                )}

                <div className="info-grid">
                  <div className="info-tile">
                    <span>Lớp học</span>
                    <strong>{selectedSession.className}</strong>
                  </div>
                  <div className="info-tile">
                    <span>Khung giờ</span>
                    <strong>
                      {selectedSession.start} – {selectedSession.end}
                    </strong>
                  </div>
                  <div className="info-tile">
                    <span>Phòng học</span>
                    <strong>{selectedSession.room}</strong>
                  </div>
                  <div className="info-tile">
                    <span>Trạng thái</span>
                    <strong>
                      {selectedSession.status === 'live'
                        ? 'Đang diễn ra (LIVE)'
                        : selectedSession.status === 'cancelled'
                          ? 'Đã hủy'
                          : 'Chờ bắt đầu'}
                    </strong>
                  </div>
                </div>

                {canManage &&
                  selectedSession.status !== 'live' &&
                  selectedSession.status !== 'cancelled' && (
                    <label className="consent-check">
                      <input
                        type="checkbox"
                        checked={recording}
                        onChange={(e) => setRecording(e.target.checked)}
                      />
                      <span>
                        <strong>Bật ghi hình buổi học</strong>
                        <small>
                          Yêu cầu tất cả người tham gia đã đồng thuận ghi hình theo quy định BR-10.
                        </small>
                      </span>
                    </label>
                  )}

                {!canManage && selectedSession.status !== 'live' && (
                  <div className="modal-note">
                    <span>Thông báo</span>
                    {selectedSession.status === 'cancelled'
                      ? 'Buổi học này đã bị hủy.'
                      : 'Buổi học chưa bắt đầu. Nút vào lớp sẽ mở khi giáo viên bắt đầu buổi học.'}
                  </div>
                )}

                <div className="modal-actions modal-actions-spread">
                  <button
                    type="button"
                    className="button button-muted"
                    onClick={() => setSelectedSession(null)}
                  >
                    Đóng
                  </button>

                  <div className="modal-action-group">
                    {canManage &&
                      selectedSession.status !== 'live' &&
                      selectedSession.status !== 'cancelled' && (
                        <>
                          <button
                            type="button"
                            className="button button-danger-soft"
                            disabled={actionBusy}
                            onClick={() => void handleCancelSession()}
                          >
                            <Icon name="cancel" size={15}  /> Hủy buổi
                          </button>
                          <button
                            type="button"
                            className="button button-primary"
                            disabled={actionBusy}
                            onClick={() => void handleStartSession()}
                          >
                            <Icon name="play_arrow" size={15}  />{' '}
                            {actionBusy ? 'Đang xử lý...' : 'Bắt đầu buổi học'}
                          </button>
                        </>
                      )}

                    {selectedSession.status === 'live' && (
                      <>
                        {canManage && (
                          <button
                            type="button"
                            className="button button-danger-soft"
                            disabled={actionBusy}
                            onClick={() => void handleEndSession()}
                          >
                            <Icon name="square" size={14}  /> Kết thúc
                          </button>
                        )}
                        <button
                          type="button"
                          className="button button-primary"
                          onClick={handleEnterClassroom}
                        >
                          <Icon name="videocam" size={15}  /> Vào lớp trực tuyến
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'attendance' && canMarkAttendance && (
              <div className="modal-section-stack">
                {attendanceLoading ? (
                  <div className="empty-state empty-state-compact">
                    <p>Đang tải danh sách điểm danh...</p>
                  </div>
                ) : attendances.length === 0 ? (
                  <div className="empty-state empty-state-compact">
                    <h3>Chưa có dữ liệu điểm danh</h3>
                    <p>Danh sách sẽ hiển thị khi học sinh tham gia buổi học hoặc được ghi nhận.</p>
                  </div>
                ) : (
                  <div className="attendance-list">
                    {attendances.map((participant) => (
                      <div className="attendance-row" key={participant.id}>
                        <div className="attendance-person">
                          <Avatar name={participant.name} size="sm" />
                          <div>
                            <strong>{participant.name}</strong>
                            <small>
                              {participant.role === 'teacher' ? 'Giáo viên' : 'Học sinh'} •{' '}
                              {participant.durationMinutes} phút
                            </small>
                          </div>
                        </div>
                        <select
                          className="attendance-select"
                          aria-label={`Điểm danh ${participant.name}`}
                          value={
                            ATTENDANCE_OPTIONS.some((opt) => opt.value === participant.attendanceStatus)
                              ? participant.attendanceStatus
                              : 'PRESENT'
                          }
                          disabled={markingUserId === participant.id}
                          onChange={(e) =>
                            void handleMarkAttendance(
                              participant,
                              e.target.value as AttendanceStatus,
                            )
                          }
                        >
                          {ATTENDANCE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="button button-muted"
                    onClick={() => setSelectedSession(null)}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
