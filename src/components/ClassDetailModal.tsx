import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Icon } from './Icon'
import { md3AccentFor, md3GradientFor } from './classGradient'
import {
  ApiError,
  deleteClass,
  enrollStudent,
  fetchClassAttendanceReport,
  fetchClassSessions,
  fetchClassStudents,
  unenrollStudent,
} from '../api/client'
import { classIconLabel } from '../data'
import { useDialogFocus } from '../hooks/useDialogFocus'
import type {
  AuthUser,
  ClassAttendanceReport,
  ClassItem,
  ClassStudent,
  SessionItem,
} from '../types'
import { Avatar, Badge, Progress } from './ui'

type DetailTab = 'overview' | 'sessions' | 'students' | 'report'

const statusText: Record<ClassItem['status'], string> = {
  live: 'Đang diễn ra',
  upcoming: 'Sắp tới',
  done: 'Đã kết thúc',
}

const sessionStatusText: Record<SessionItem['status'], string> = {
  SCHEDULED: 'Đã lên lịch',
  LIVE: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
}

function formatSessionRange(startsAt: string, endsAt: string): string {
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  if (Number.isNaN(start.getTime())) return startsAt
  const datePart = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(start)
  const timeFmt = new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${datePart} • ${timeFmt.format(start)} – ${Number.isNaN(end.getTime()) ? '' : timeFmt.format(end)}`
}

export function ClassDetailModal({
  open,
  item,
  user,
  onClose,
  onEnterSession,
  onOpenMessages,
  onOpenSchedule,
  onReloadData,
  onNotify,
}: {
  open: boolean
  item: ClassItem | null
  user: AuthUser
  onClose: () => void
  onEnterSession: (sessionId: string | number | null, cls: ClassItem) => void
  onOpenMessages: () => void
  onOpenSchedule: () => void
  onReloadData: () => Promise<void>
  onNotify: (message: string) => void
}) {
  const [tab, setTab] = useState<DetailTab>('overview')
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)

  const [students, setStudents] = useState<ClassStudent[]>([])
  const [loadingStudents, setLoadingStudents] = useState(false)
  const [enrollEmail, setEnrollEmail] = useState('')
  const [enrolling, setEnrolling] = useState(false)
  const [removingStudentId, setRemovingStudentId] = useState<number | null>(null)

  const [report, setReport] = useState<ClassAttendanceReport | null>(null)
  const [loadingReport, setLoadingReport] = useState(false)
  const [reportFrom, setReportFrom] = useState('')
  const [reportTo, setReportTo] = useState('')

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deletingClass, setDeletingClass] = useState(false)

  const canManage =
    user.role === 'ADMIN' || user.role === 'TEACHER' || user.role === 'ASSISTANT'
  const canDelete = user.role === 'ADMIN' || user.role === 'TEACHER'

  const loadSessions = useCallback(async (classId: string) => {
    setLoadingSessions(true)
    try {
      const list = await fetchClassSessions(classId)
      setSessions(list)
    } catch {
      setSessions([])
    } finally {
      setLoadingSessions(false)
    }
  }, [])

  const loadStudents = useCallback(async (classId: string) => {
    setLoadingStudents(true)
    try {
      const list = await fetchClassStudents(classId)
      setStudents(list)
    } catch {
      setStudents([])
    } finally {
      setLoadingStudents(false)
    }
  }, [])

  const loadReport = useCallback(async (classId: string, from?: string, to?: string) => {
    setLoadingReport(true)
    try {
      const data = await fetchClassAttendanceReport(
        classId,
        from || undefined,
        to || undefined,
      )
      setReport(data)
    } catch (error) {
      setReport(null)
      onNotify(
        error instanceof ApiError ? error.message : 'Không tải được báo cáo điểm danh.',
      )
    } finally {
      setLoadingReport(false)
    }
  }, [onNotify])

  useEffect(() => {
    if (!open || !item) return
    setTab('overview')
    setConfirmDelete(false)
    setEnrollEmail('')
    setReportFrom('')
    setReportTo('')
    setReport(null)
    void loadSessions(item.id)
    if (canManage) {
      void loadStudents(item.id)
    } else {
      setStudents([])
    }
  }, [open, item, canManage, loadSessions, loadStudents])

  useEffect(() => {
    if (!open || !item || tab !== 'report') return
    void loadReport(item.id, reportFrom, reportTo)
  }, [open, item, tab, reportFrom, reportTo, loadReport])

  const dialogRef = useDialogFocus(open, onClose)

  if (!open || !item) return null

  const liveSession = sessions.find((s) => s.status === 'LIVE') ?? null

  const handleEnroll = async (event: FormEvent) => {
    event.preventDefault()
    if (!enrollEmail.trim() || enrolling) return
    setEnrolling(true)
    try {
      const added = await enrollStudent(item.id, { studentEmail: enrollEmail.trim() })
      setStudents((current) =>
        current.some((s) => s.id === added.id) ? current : [...current, added],
      )
      setEnrollEmail('')
      onNotify(`Đã ghi danh ${added.fullName} vào lớp.`)
      await onReloadData()
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không ghi danh được học sinh.')
    } finally {
      setEnrolling(false)
    }
  }

  const handleUnenroll = async (student: ClassStudent) => {
    if (removingStudentId !== null) return
    setRemovingStudentId(student.id)
    try {
      await unenrollStudent(item.id, student.id)
      setStudents((current) => current.filter((s) => s.id !== student.id))
      onNotify(`Đã rút ${student.fullName} khỏi lớp.`)
      await onReloadData()
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không rút được học sinh khỏi lớp.')
    } finally {
      setRemovingStudentId(null)
    }
  }

  const handleDeleteClass = async () => {
    if (deletingClass) return
    setDeletingClass(true)
    try {
      await deleteClass(item.id)
      onNotify(`Đã xóa lớp “${item.title}”.`)
      onClose()
      await onReloadData()
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không xóa được lớp học.')
    } finally {
      setDeletingClass(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card class-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="class-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className={`class-detail-cover pattern-${item.pattern}`}
          style={{ background: md3GradientFor(`${item.id}-${item.title}`) }}
        >
          <span className="class-detail-mark">{classIconLabel[item.icon]}</span>
          <button
            type="button"
            className="class-detail-close"
            onClick={onClose}
            aria-label="Đóng chi tiết lớp"
          >
            <Icon name="close" size={17}  />
          </button>
          <div className="class-detail-cover-content">
            <Badge tone={item.status} dot={item.status === 'live'}>
              {statusText[item.status]}
            </Badge>
            <h2 id="class-detail-title">{item.title}</h2>
            <p>
              {item.teacher} <span>•</span> {item.grade}
              {item.mode ? ` • ${item.mode.toUpperCase()}` : ''}
            </p>
          </div>
        </div>

        <div className="class-detail-meta">
          <div>
            <span className="detail-meta-icon">
              <Icon name="calendar_month" size={15}  />
            </span>
            <span>
              <small>Lịch học</small>
              <strong>{item.schedule}</strong>
            </span>
          </div>
          <div>
            <span className="detail-meta-icon">
              <Icon name="schedule" size={15}  />
            </span>
            <span>
              <small>Giờ học</small>
              <strong>{item.time}</strong>
            </span>
          </div>
          <div>
            <span className="detail-meta-icon">
              <Icon name="group" size={15}  />
            </span>
            <span>
              <small>Học sinh</small>
              <strong>
                {canManage && !loadingStudents ? students.length : item.students}/{item.capacity}
              </strong>
            </span>
          </div>
          <div>
            <span className="detail-meta-icon">
              <Icon name="menu_book" size={15}  />
            </span>
            <span>
              <small>Tiến độ</small>
              <strong>{item.progress}%</strong>
            </span>
          </div>
        </div>

        <div className="class-detail-body">
          <div
            className="filter-tabs filter-tabs-compact class-detail-tabs"
            role="group"
            aria-label="Chi tiết lớp học"
          >
            <button
              type="button"
              aria-pressed={tab === 'overview'}
              className={tab === 'overview' ? 'is-active' : ''}
              onClick={() => setTab('overview')}
            >
              Tổng quan
            </button>
            <button
              type="button"
              aria-pressed={tab === 'sessions'}
              className={tab === 'sessions' ? 'is-active' : ''}
              onClick={() => setTab('sessions')}
            >
              Buổi học <span>{sessions.length}</span>
            </button>
            {canManage && (
              <button
                type="button"
                aria-pressed={tab === 'students'}
                className={tab === 'students' ? 'is-active' : ''}
                onClick={() => setTab('students')}
              >
                Học sinh <span>{students.length}</span>
              </button>
            )}
            <button
              type="button"
              aria-pressed={tab === 'report'}
              className={tab === 'report' ? 'is-active' : ''}
              onClick={() => setTab('report')}
            >
              <Icon name="bar_chart" size={13}  /> Điểm danh
            </button>
          </div>

          {tab === 'overview' && (
            <div className="detail-overview-grid">
              <div className="detail-card">
                <div className="detail-card-head">
                  <strong>Tiến độ chương trình</strong>
                  <span>{item.progress}%</span>
                </div>
                <Progress value={item.progress} color={md3AccentFor(`${item.id}-${item.title}`)} />
                <p className="detail-card-caption">
                  Môn {item.subject} • {item.grade} • Hình thức:{' '}
                  {(item.mode ?? 'online').toUpperCase()}
                </p>
                <div className="detail-check-list">
                  <span>
                    <Icon name="group" size={14}  /> Sĩ số: {item.students}/{item.capacity} học sinh
                  </span>
                  <span>
                    <Icon name="calendar_month" size={14}  /> {sessions.length} buổi học đã tạo
                  </span>
                  {item.organizationName && (
                    <span>
                      <Icon name="menu_book" size={14}  /> Tổ chức: {item.organizationName}
                    </span>
                  )}
                </div>
              </div>

              <div className="detail-card">
                <div className="detail-card-head">
                  <strong>Trạng thái lớp</strong>
                  <span className="detail-new">{statusText[item.status]}</span>
                </div>
                <div className="detail-activity-list">
                  <div>
                    <span className="activity-dot activity-green" />
                    <span>
                      Giáo viên phụ trách: <strong>{item.teacher}</strong>
                    </span>
                  </div>
                  <div>
                    <span className="activity-dot activity-blue" />
                    <span>
                      Lịch định kỳ: <strong>{item.schedule}</strong> ({item.time})
                    </span>
                  </div>
                  {liveSession ? (
                    <div>
                      <span className="activity-dot activity-green" />
                      <span>
                        Đang có buổi LIVE: <strong>{liveSession.title}</strong>
                      </span>
                    </div>
                  ) : (
                    <div>
                      <span className="activity-dot activity-amber" />
                      <span>Hiện không có buổi học đang LIVE.</span>
                    </div>
                  )}
                </div>

                {canDelete && (
                  <div className="detail-danger-zone">
                    {!confirmDelete ? (
                      <button
                        type="button"
                        className="button button-muted detail-delete-btn"
                        onClick={() => setConfirmDelete(true)}
                      >
                        <Icon name="delete" size={14}  /> Xóa lớp học
                      </button>
                    ) : (
                      <div className="detail-confirm-row">
                        <span>Xác nhận xóa lớp này?</span>
                        <button
                          type="button"
                          className="button button-muted"
                          onClick={() => setConfirmDelete(false)}
                          disabled={deletingClass}
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          className="button button-danger"
                          onClick={handleDeleteClass}
                          disabled={deletingClass}
                        >
                          {deletingClass ? 'Đang xóa...' : 'Xóa ngay'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'sessions' && (
            <div className="detail-lesson-list">
              {loadingSessions && <div className="day-empty">Đang tải danh sách buổi học...</div>}
              {!loadingSessions && sessions.length === 0 && (
                <div className="day-empty">
                  Chưa có buổi học nào cho lớp này. Mở mục Lịch dạy để tạo buổi học mới.
                </div>
              )}
              {sessions.map((session, index) => (
                <div className="detail-lesson-row" key={session.id}>
                  <span
                    className={`detail-lesson-index ${
                      session.status === 'ENDED'
                        ? 'is-done'
                        : session.status === 'LIVE'
                          ? 'is-current'
                          : ''
                    }`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="detail-lesson-copy">
                    <strong>{session.title}</strong>
                    <small>
                      {formatSessionRange(session.startsAt, session.endsAt)} •{' '}
                      {session.room || 'Phòng trực tuyến'} • {sessionStatusText[session.status]}
                    </small>
                  </span>
                  {session.status === 'LIVE' && (
                    <button
                      type="button"
                      className="detail-lesson-open"
                      onClick={() => {
                        onClose()
                        onEnterSession(session.id, item)
                      }}
                    >
                      <Icon name="play_arrow" size={13}  /> Vào lớp
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'students' && canManage && (
            <div className="detail-students-wrap">
              <form className="detail-enroll-form" onSubmit={handleEnroll}>
                <input
                  type="email"
                  value={enrollEmail}
                  onChange={(event) => setEnrollEmail(event.target.value)}
                  placeholder="Nhập email học sinh để ghi danh..."
                  disabled={enrolling}
                  required
                />
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={!enrollEmail.trim() || enrolling}
                >
                  <Icon name="person_add" size={15}  /> {enrolling ? 'Đang thêm...' : 'Ghi danh'}
                </button>
              </form>

              {loadingStudents && <div className="day-empty">Đang tải danh sách học sinh...</div>}
              {!loadingStudents && students.length === 0 && (
                <div className="day-empty">Chưa có học sinh nào ghi danh trong lớp này.</div>
              )}
              {!loadingStudents && students.length > 0 && (
                <div className="detail-student-grid">
                  {students.map((student) => (
                    <div className="detail-student" key={student.id}>
                      <Avatar name={student.fullName} size="sm" />
                      <span className="detail-student-info">
                        <strong>{student.fullName}</strong>
                        <small>{student.email}</small>
                      </span>
                      <button
                        type="button"
                        className="detail-student-remove"
                        aria-label={`Rút ${student.fullName} khỏi lớp`}
                        title="Rút khỏi lớp"
                        disabled={removingStudentId === student.id}
                        onClick={() => handleUnenroll(student)}
                      >
                        <Icon name="person_remove" size={14}  />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'report' && (
            <div className="detail-report-wrap">
              <div className="detail-report-filters">
                <label>
                  <span>Từ ngày</span>
                  <input
                    type="date"
                    value={reportFrom}
                    onChange={(event) => setReportFrom(event.target.value)}
                  />
                </label>
                <label>
                  <span>Đến ngày</span>
                  <input
                    type="date"
                    value={reportTo}
                    onChange={(event) => setReportTo(event.target.value)}
                  />
                </label>
              </div>

              {loadingReport && <div className="day-empty">Đang tải báo cáo điểm danh...</div>}
              {!loadingReport && report && (
                <>
                  <p className="detail-card-caption">
                    Tổng số buổi tính điểm danh: <strong>{report.sessionCount}</strong> ({report.from}{' '}
                    → {report.to})
                  </p>
                  {report.students.length === 0 ? (
                    <div className="day-empty">Chưa có dữ liệu điểm danh trong khoảng thời gian này.</div>
                  ) : (
                    <div className="detail-report-table-wrap">
                      <table className="detail-report-table">
                        <thead>
                          <tr>
                            <th>Học sinh</th>
                            <th>Có mặt</th>
                            <th>Muộn</th>
                            <th>Vắng</th>
                            <th>Có phép</th>
                            <th>Tỉ lệ</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.students.map((row) => (
                            <tr key={row.studentId}>
                              <td>
                                <strong>{row.studentName}</strong>
                              </td>
                              <td>{row.present}</td>
                              <td>{row.late}</td>
                              <td>{row.absent}</td>
                              <td>{row.excused}</td>
                              <td>
                                <strong>{Math.round(row.attendanceRate)}%</strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="class-detail-footer">
          <button type="button" className="button button-muted" onClick={onClose}>
            Đóng
          </button>
          <div>
            <button
              type="button"
              className="button button-muted"
              onClick={() => {
                onClose()
                onOpenMessages()
              }}
            >
              <Icon name="chat_bubble" size={15}  /> Nhắn cho lớp
            </button>
            {liveSession ? (
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  onClose()
                  onEnterSession(liveSession.id, item)
                }}
              >
                <Icon name="play_arrow" size={15}  /> Vào lớp
              </button>
            ) : (
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  onClose()
                  onOpenSchedule()
                }}
              >
                <Icon name="calendar_month" size={15}  /> Mở lịch học
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
