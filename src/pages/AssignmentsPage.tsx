import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import {
  ApiError,
  createAssignment,
  fetchSubmissions,
  gradeSubmission,
  publishAssignmentGrades,
  submitAssignment,
} from '../api/client'
import { useDialogFocus } from '../hooks/useDialogFocus'
import { Badge, Progress } from '../components/ui'
import type {
  Assignment,
  AssignmentStatus,
  AssignmentSubmission,
  AuthUser,
  ClassItem,
} from '../types'

type Filter = 'all' | AssignmentStatus
type StudentFilter = 'all' | 'todo' | 'graded' | 'closed'

const statusMeta: Record<AssignmentStatus, { label: string; tone: 'grading' | 'open' | 'closed' }> = {
  grading: { label: 'Cần chấm', tone: 'grading' },
  open: { label: 'Đang mở', tone: 'open' },
  closed: { label: 'Đã đóng', tone: 'closed' },
}

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'grading', label: 'Cần chấm' },
  { key: 'open', label: 'Đang mở' },
  { key: 'closed', label: 'Đã đóng' },
]

const studentFilters: { key: StudentFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'todo', label: 'Cần nộp' },
  { key: 'graded', label: 'Đã có điểm' },
  { key: 'closed', label: 'Đã đóng' },
]

const assignmentTypes = ['Bài tập về nhà', 'Bài kiểm tra 15 phút', 'Bài thực hành', 'Tiểu luận']

function defaultDueLocal(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const yyyy = tomorrow.getFullYear()
  const mm = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const dd = String(tomorrow.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}T23:59`
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function AssignmentsPage({
  user,
  classes,
  assignments,
  onReloadData,
  onNotify,
}: {
  user: AuthUser
  classes: ClassItem[]
  assignments: Assignment[]
  onReloadData: () => Promise<void>
  onNotify: (message: string) => void
}) {
  const canManage = user.role === 'ADMIN' || user.role === 'TEACHER'
  const isStudent = user.role === 'STUDENT'

  const [filter, setFilter] = useState<Filter>('all')
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all')
  const [search, setSearch] = useState('')
  const [now] = useState(() => Date.now())

  // Modal tạo bài tập
  const [createOpen, setCreateOpen] = useState(false)
  const [classId, setClassId] = useState('')
  const [title, setTitle] = useState('')
  const [type, setType] = useState(assignmentTypes[0])
  const [description, setDescription] = useState('')
  const [dueAt, setDueAt] = useState(defaultDueLocal)
  const [maxScore, setMaxScore] = useState('10')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  // Modal chi tiết / chấm bài / nộp bài
  const [selected, setSelected] = useState<Assignment | null>(null)
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([])
  const [subLoading, setSubLoading] = useState(false)
  const [subError, setSubError] = useState<string | null>(null)

  // Trạng thái chấm bài của giáo viên (map theo submissionId)
  const [gradeDrafts, setGradeDrafts] = useState<
    Record<number, { score: string; feedback: string }>
  >({})
  const [savingSubId, setSavingSubId] = useState<number | null>(null)
  const [publishing, setPublishing] = useState(false)

  // Trạng thái nộp bài của học sinh
  const [studentContent, setStudentContent] = useState('')
  const [submittingWork, setSubmittingWork] = useState(false)

  const createDialogRef = useDialogFocus(createOpen, () => setCreateOpen(false))
  const detailDialogRef = useDialogFocus(Boolean(selected), () => setSelected(null))

  const selectedId = selected?.id ?? null

  const openAssignmentDetail = (item: Assignment) => {
    setSubLoading(true)
    setSubError(null)
    setSubmissions([])
    setSelected(item)
  }

  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    fetchSubmissions(selectedId)
      .then((list) => {
        if (cancelled) return
        setSubmissions(list)
        const drafts: Record<number, { score: string; feedback: string }> = {}
        for (const sub of list) {
          drafts[sub.id] = {
            score: sub.score != null ? String(sub.score) : '',
            feedback: sub.feedback ?? '',
          }
        }
        setGradeDrafts(drafts)
        if (isStudent) {
          const mine = list.find((s) => s.studentId === user.id) ?? list[0]
          setStudentContent(mine?.content ?? '')
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setSubmissions([])
        setSubError(error instanceof ApiError ? error.message : 'Không tải được danh sách bài nộp.')
      })
      .finally(() => {
        if (!cancelled) setSubLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedId, isStudent, user.id])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return assignments.filter((item) => {
      const matchesFilter = isStudent
        ? studentFilter === 'all' ||
          (studentFilter === 'todo' && item.status !== 'closed' && !item.gradesPublished) ||
          (studentFilter === 'graded' && Boolean(item.gradesPublished)) ||
          (studentFilter === 'closed' && item.status === 'closed')
        : filter === 'all' || item.status === filter
      const matchesSearch =
        !term || [item.title, item.className, item.type].join(' ').toLowerCase().includes(term)
      return matchesFilter && matchesSearch
    })
  }, [assignments, filter, studentFilter, isStudent, search])

  const gradingCount = assignments.filter((item) => item.status === 'grading').length
  const submitted = assignments.reduce((total, item) => total + item.submitted, 0)
  const total = assignments.reduce((sum, item) => sum + item.total, 0)
  const submittedRate = total > 0 ? Math.round((submitted / total) * 100) : 0
  const upcoming = assignments.filter((item) => {
    if (!item.dueAt || item.status === 'closed') return false
    const remaining = new Date(item.dueAt).getTime() - now
    return remaining >= 0 && remaining <= 7 * 24 * 60 * 60 * 1000
  }).length
  const studentTodoCount = assignments.filter(
    (item) => item.status !== 'closed' && !item.gradesPublished,
  ).length
  const studentCompletedCount = assignments.filter(
    (item) => Boolean(item.gradesPublished) || item.status === 'closed',
  ).length

  const openCreateModal = () => {
    setClassId(classes[0]?.id ?? '')
    setTitle('')
    setType(assignmentTypes[0])
    setDescription('')
    setDueAt(defaultDueLocal())
    setMaxScore('10')
    setCreateError(null)
    setCreateOpen(true)
  }

  const handleCreateAssignment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!classId || !title.trim() || !dueAt) {
      setCreateError('Vui lòng nhập đầy đủ lớp học, tiêu đề và hạn nộp.')
      return
    }
    const parsedMax = Number(maxScore)
    if (!Number.isFinite(parsedMax) || parsedMax <= 0) {
      setCreateError('Điểm tối đa phải lớn hơn 0.')
      return
    }
    setCreating(true)
    setCreateError(null)
    try {
      await createAssignment({
        classId: Number(classId),
        title: title.trim(),
        type,
        description: description.trim() || undefined,
        dueAt: dueAt.length === 16 ? `${dueAt}:00` : dueAt,
        maxScore: parsedMax,
      })
      setCreateOpen(false)
      await onReloadData()
      onNotify('Đã tạo bài tập mới.')
    } catch (error) {
      setCreateError(error instanceof ApiError ? error.message : 'Không thể tạo bài tập.')
    } finally {
      setCreating(false)
    }
  }

  const handleSaveGrade = async (sub: AssignmentSubmission) => {
    if (!selected) return
    const draft = gradeDrafts[sub.id]
    const parsed = Number(draft?.score)
    const max = selected.maxScore ?? 10
    if (!draft?.score.trim() || !Number.isFinite(parsed) || parsed < 0 || parsed > max) {
      onNotify(`Điểm phải nằm trong khoảng 0 đến ${max}.`)
      return
    }
    setSavingSubId(sub.id)
    try {
      const updated = await gradeSubmission(sub.id, parsed, draft.feedback.trim())
      setSubmissions((prev) => prev.map((item) => (item.id === sub.id ? updated : item)))
      void onReloadData()
      onNotify(`Đã lưu điểm cho ${sub.studentName}.`)
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không thể lưu điểm.')
    } finally {
      setSavingSubId(null)
    }
  }

  const handleTogglePublish = async () => {
    if (!selected || publishing) return
    const nextPublished = !selected.gradesPublished
    setPublishing(true)
    try {
      const updated = await publishAssignmentGrades(selected.id, nextPublished)
      setSelected(updated)
      setSubmissions((prev) => prev.map((sub) => ({ ...sub, published: nextPublished })))
      void onReloadData()
      onNotify(nextPublished ? 'Đã công bố điểm cho học sinh.' : 'Đã ẩn điểm bài tập.')
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không thể cập nhật trạng thái công bố điểm.')
    } finally {
      setPublishing(false)
    }
  }

  const handleStudentSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selected || !studentContent.trim() || submittingWork) return
    setSubmittingWork(true)
    setSubError(null)
    try {
      const saved = await submitAssignment(selected.id, studentContent.trim())
      setSubmissions((prev) => {
        const exists = prev.some((s) => s.id === saved.id)
        return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev]
      })
      void onReloadData()
      onNotify('Đã nộp bài thành công.')
    } catch (error) {
      setSubError(error instanceof ApiError ? error.message : 'Không thể nộp bài.')
    } finally {
      setSubmittingWork(false)
    }
  }

  const mySubmission = isStudent
    ? submissions.find((s) => s.studentId === user.id) ?? submissions[0] ?? null
    : null

  return (
    <div className="page assignments-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {isStudent ? 'Góc học tập' : 'Đánh giá & phản hồi'}
          </span>
          <h1>{isStudent ? 'Bài tập của tôi' : 'Bài tập'}</h1>
          <p>
            {canManage
              ? 'Quản lý bài tập, chấm điểm và công bố kết quả cho học sinh.'
              : 'Theo dõi hạn nộp, gửi bài làm và xem điểm khi giáo viên công bố.'}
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
              <Icon name="add" size={17}  /> Tạo bài tập
            </button>
          </div>
        )}
      </div>

      {isStudent ? (
        <div className="assignment-summary">
          <article className="assignment-stat stat-coral">
            <span>
              <Icon name="assignment_turned_in" size={18}  />
            </span>
            <div>
              <strong>{studentTodoCount}</strong>
              <small>bài cần nộp</small>
            </div>
          </article>
          <article className="assignment-stat stat-green">
            <span>
              <Icon name="check_circle" size={18}  />
            </span>
            <div>
              <strong>{studentCompletedCount}</strong>
              <small>đã hoàn thành / có điểm</small>
            </div>
          </article>
          <article className="assignment-stat stat-amber">
            <span>
              <Icon name="timer" size={18}  />
            </span>
            <div>
              <strong>{upcoming}</strong>
              <small>sắp hết hạn</small>
            </div>
          </article>
          <article className="assignment-stat stat-blue">
            <span>
              <Icon name="arrow_outward" size={18}  />
            </span>
            <div>
              <strong>{assignments.length}</strong>
              <small>tổng bài tập</small>
            </div>
          </article>
        </div>
      ) : (
        <div className="assignment-summary">
          <article className="assignment-stat stat-coral">
            <span>
              <Icon name="assignment_turned_in" size={18}  />
            </span>
            <div>
              <strong>{gradingCount}</strong>
              <small>bài cần chấm</small>
            </div>
          </article>
          <article className="assignment-stat stat-green">
            <span>
              <Icon name="check_circle" size={18}  />
            </span>
            <div>
              <strong>
                {submitted}/{total}
              </strong>
              <small>bài đã nộp</small>
            </div>
          </article>
          <article className="assignment-stat stat-amber">
            <span>
              <Icon name="timer" size={18}  />
            </span>
            <div>
              <strong>{upcoming}</strong>
              <small>sắp đến hạn</small>
            </div>
          </article>
          <article className="assignment-stat stat-blue">
            <span>
              <Icon name="arrow_outward" size={18}  />
            </span>
            <div>
              <strong>{submittedRate}%</strong>
              <small>tỉ lệ đã nộp</small>
            </div>
          </article>
        </div>
      )}

      {isStudent ? (
        <section className="homework-section">
          <div className="library-toolbar">
            <div className="filter-tabs filter-tabs-compact" role="group" aria-label="Lọc bài tập">
              {studentFilters.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  aria-pressed={studentFilter === item.key}
                  className={studentFilter === item.key ? 'is-active' : ''}
                  onClick={() => setStudentFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <label className="inline-search">
              <Icon name="search" size={15}  />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm bài tập của tôi..."
                aria-label="Tìm bài tập"
              />
            </label>
          </div>

          <div className="homework-grid">
            {visible.map((item) => {
              const isGraded = Boolean(item.gradesPublished)
              const isClosed = item.status === 'closed'
              const isUrgent = !isClosed && item.due.includes('Hôm nay')
              const studentBadge = isGraded
                ? { label: 'Đã có điểm', tone: 'open' as const }
                : isClosed
                  ? { label: 'Đã đóng', tone: 'closed' as const }
                  : item.status === 'grading'
                    ? { label: 'Đã nộp / Đang chấm', tone: 'upcoming' as const }
                    : { label: 'Chờ nộp', tone: 'grading' as const }

              return (
                <article
                  className={`homework-card ${isUrgent ? 'is-urgent' : ''}`}
                  key={item.id}
                  onClick={() => openAssignmentDetail(item)}
                >
                  <div className="homework-card-top">
                    <span className="table-class">{item.className}</span>
                    <Badge tone={studentBadge.tone} dot>
                      {studentBadge.label}
                    </Badge>
                  </div>

                  <div className="homework-card-body">
                    <span className="homework-type">
                      {item.type} • Thang {item.maxScore ?? 10}
                    </span>
                    <h3>{item.title}</h3>
                  </div>

                  <div className={`homework-due ${isUrgent ? 'due-urgent' : ''}`}>
                    <Icon name="schedule" size={14}  />
                    <span>Hạn nộp: {item.due}</span>
                  </div>

                  <div className="homework-card-footer">
                    <button
                      type="button"
                      className={`button button-small ${
                        isGraded || !isClosed ? 'button-primary' : 'button-muted'
                      }`}
                      onClick={(event) => {
                        event.stopPropagation()
                        openAssignmentDetail(item)
                      }}
                    >
                      {isGraded ? (
                        <>
                          <Icon name="visibility" size={14}  /> Xem điểm &amp; nhận xét
                        </>
                      ) : isClosed ? (
                        'Xem chi tiết'
                      ) : (
                        <>
                          <Icon name="send" size={14}  /> Nộp bài ngay
                        </>
                      )}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>

          {visible.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">
                <Icon name="assignment_turned_in" size={22}  />
              </div>
              <h3>Không có bài tập nào</h3>
              <p>Thử đổi bộ lọc hoặc từ khóa tìm kiếm để xem các bài tập khác.</p>
            </div>
          )}
        </section>
      ) : (
        <section className="panel assignment-panel">
          <div className="assignment-toolbar">
            <div className="filter-tabs filter-tabs-compact" role="group" aria-label="Lọc bài tập">
              {filters.map((item) => (
                <button
                  type="button"
                  key={item.key}
                  aria-pressed={filter === item.key}
                  className={filter === item.key ? 'is-active' : ''}
                  onClick={() => setFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <label className="inline-search">
              <Icon name="search" size={15}  />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Tìm bài tập..."
                aria-label="Tìm bài tập"
              />
            </label>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bài tập</th>
                  <th>Lớp</th>
                  <th>Hạn nộp</th>
                  <th>Tiến độ</th>
                  <th>Trạng thái</th>
                  <th aria-label="Hành động" />
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => {
                  const meta = statusMeta[item.status]
                  return (
                    <tr
                      key={item.id}
                      className="clickable-row"
                      onClick={() => openAssignmentDetail(item)}
                    >
                      <td>
                        <div className="assignment-name">
                          <span className={`assignment-icon assignment-icon-${item.status}`}>
                            <Icon name="assignment_turned_in" size={16}  />
                          </span>
                          <span>
                            <strong>{item.title}</strong>
                            <small>
                              {item.type}
                              {item.maxScore ? ` • Thang ${item.maxScore}` : ''}
                              {item.gradesPublished ? ' • Đã công bố điểm' : ''}
                            </small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="table-class">{item.className}</span>
                      </td>
                      <td>
                        <span className={item.due.includes('Hôm nay') ? 'due-urgent' : ''}>
                          <Icon name="schedule" size={13}  /> {item.due}
                        </span>
                      </td>
                      <td>
                        <div className="table-progress">
                          <Progress
                            value={item.total > 0 ? (item.submitted / item.total) * 100 : 0}
                            color={item.status === 'grading' ? 'var(--error)' : 'var(--primary)'}
                          />
                          <span>
                            {item.submitted}/{item.total}
                          </span>
                          {Boolean(item.lateCount) && (
                            <small className="late-count">{item.lateCount} muộn</small>
                          )}
                        </div>
                      </td>
                      <td>
                        <Badge tone={meta.tone} dot>
                          {meta.label}
                        </Badge>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="table-action"
                            onClick={(event) => {
                              event.stopPropagation()
                              openAssignmentDetail(item)
                            }}
                          >
                            {canManage
                              ? item.status === 'grading'
                                ? 'Chấm bài'
                                : 'Chi tiết'
                              : 'Xem'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {visible.length === 0 && (
            <div className="empty-state empty-state-inline">
              <h3>Không tìm thấy bài tập</h3>
              <p>Thử đổi bộ lọc hoặc từ khóa tìm kiếm.</p>
            </div>
          )}
        </section>
      )}

      {/* Modal tạo bài tập */}
      {createOpen && (
        <div className="modal-overlay" onClick={() => setCreateOpen(false)} role="presentation">
          <div
            ref={createDialogRef}
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-assignment-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="modal-kicker">
                  <Icon name="assignment_turned_in" size={13}  /> Giao bài tập mới
                </span>
                <h2 id="create-assignment-title">Tạo bài tập</h2>
                <p>Bài tập sẽ xuất hiện ngay với tất cả học sinh thuộc lớp được chọn.</p>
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

            <form onSubmit={(event) => void handleCreateAssignment(event)}>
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
                <span>Tiêu đề bài tập</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Bài tập chương II – Parabol"
                  autoFocus
                  required
                />
              </label>

              <div className="form-row">
                <label className="form-field">
                  <span>Loại bài</span>
                  <select value={type} onChange={(e) => setType(e.target.value)}>
                    {assignmentTypes.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  <span>Điểm tối đa</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.5"
                    value={maxScore}
                    onChange={(e) => setMaxScore(e.target.value)}
                    required
                  />
                </label>
              </div>

              <label className="form-field">
                <span>Hạn nộp</span>
                <input
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  required
                />
              </label>

              <label className="form-field">
                <span>Mô tả / yêu cầu bài làm</span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Nhập hướng dẫn hoặc yêu cầu chi tiết cho học sinh..."
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="button button-muted"
                  onClick={() => setCreateOpen(false)}
                >
                  Hủy
                </button>
                <button type="submit" className="button button-primary" disabled={creating}>
                  <Icon name="add" size={16}  /> {creating ? 'Đang tạo...' : 'Tạo bài tập'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal chi tiết / chấm bài / nộp bài */}
      {selected && (
        <div className="modal-overlay" onClick={() => setSelected(null)} role="presentation">
          <div
            ref={detailDialogRef}
            className="modal-card modal-card-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="assignment-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <div className="modal-badge-row">
                  <Badge tone={statusMeta[selected.status].tone} dot>
                    {statusMeta[selected.status].label}
                  </Badge>
                  <span className="modal-class-pill">{selected.className}</span>
                  {selected.gradesPublished && <Badge tone="open">Đã công bố điểm</Badge>}
                </div>
                <h2 id="assignment-detail-title">{selected.title}</h2>
                <p>
                  {selected.type} • Hạn nộp: {selected.due} • Thang điểm: {selected.maxScore ?? 10}
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setSelected(null)}
                aria-label="Đóng"
              >
                <Icon name="close" size={18}  />
              </button>
            </div>

            {subError && (
              <div className="inline-alert inline-alert-error" role="alert">
                <Icon name="warning" size={16}  />
                <span>{subError}</span>
              </div>
            )}

            {canManage ? (
              <div className="modal-section-stack">
                <div className="grading-header-bar">
                  <span>
                    Đã nộp: <strong>{submissions.length}</strong> bài (
                    {submissions.filter((s) => s.graded).length} đã chấm)
                  </span>
                  <button
                    type="button"
                    className={`button button-small ${
                      selected.gradesPublished ? 'button-muted' : 'button-primary'
                    }`}
                    disabled={publishing}
                    onClick={() => void handleTogglePublish()}
                  >
                    {selected.gradesPublished ? (
                      <>
                        <Icon name="visibility_off" size={14}  /> Ẩn điểm
                      </>
                    ) : (
                      <>
                        <Icon name="visibility" size={14}  /> Công bố điểm
                      </>
                    )}
                  </button>
                </div>

                {subLoading ? (
                  <div className="empty-state empty-state-compact">
                    <p>Đang tải danh sách bài nộp...</p>
                  </div>
                ) : submissions.length === 0 ? (
                  <div className="empty-state empty-state-compact">
                    <h3>Chưa có bài nộp</h3>
                    <p>Học sinh sẽ xuất hiện tại đây sau khi nộp bài.</p>
                  </div>
                ) : (
                  <div className="submission-list">
                    {submissions.map((sub) => {
                      const draft = gradeDrafts[sub.id] ?? {
                        score: sub.score != null ? String(sub.score) : '',
                        feedback: sub.feedback ?? '',
                      }
                      const max = selected.maxScore ?? 10
                      return (
                        <article className="submission-card" key={sub.id}>
                          <div className="submission-card-head">
                            <div>
                              <strong>{sub.studentName}</strong>
                              <small>Nộp lúc {formatDateTime(sub.submittedAt)}</small>
                            </div>
                            <div className="submission-badges">
                              {sub.late && <Badge tone="urgent">Nộp muộn</Badge>}
                              {sub.graded ? (
                                <Badge tone="open">Đã chấm</Badge>
                              ) : (
                                <Badge tone="grading">Chờ chấm</Badge>
                              )}
                            </div>
                          </div>

                          <div className="submission-content">{sub.content}</div>

                          <div className="grading-row">
                            <label className="grading-score-field">
                              <span>Điểm (0–{max})</span>
                              <input
                                type="number"
                                min={0}
                                max={max}
                                step="0.5"
                                value={draft.score}
                                onChange={(e) =>
                                  setGradeDrafts((prev) => ({
                                    ...prev,
                                    [sub.id]: { ...draft, score: e.target.value },
                                  }))
                                }
                              />
                            </label>
                            <label className="grading-feedback-field">
                              <span>Nhận xét</span>
                              <input
                                type="text"
                                value={draft.feedback}
                                placeholder="Nhập phản hồi cho học sinh..."
                                onChange={(e) =>
                                  setGradeDrafts((prev) => ({
                                    ...prev,
                                    [sub.id]: { ...draft, feedback: e.target.value },
                                  }))
                                }
                              />
                            </label>
                            <button
                              type="button"
                              className="button button-small button-primary"
                              disabled={savingSubId === sub.id}
                              onClick={() => void handleSaveGrade(sub)}
                            >
                              <Icon name="save" size={14}  />{' '}
                              {savingSubId === sub.id ? 'Đang lưu...' : 'Lưu điểm'}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="button button-muted"
                    onClick={() => setSelected(null)}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : isStudent ? (
              <div className="modal-section-stack">
                {subLoading ? (
                  <div className="empty-state empty-state-compact">
                    <p>Đang tải thông tin bài nộp...</p>
                  </div>
                ) : (
                  <>
                    {mySubmission && (
                      <div className="student-grade-box">
                        {mySubmission.published &&
                        mySubmission.graded &&
                        mySubmission.score != null ? (
                          <>
                            <div className="student-grade-score">
                              <span>Điểm của bạn</span>
                              <strong>
                                {mySubmission.score} / {selected.maxScore ?? 10}
                              </strong>
                            </div>
                            <p className="student-grade-feedback">
                              <strong>Nhận xét:</strong>{' '}
                              {mySubmission.feedback || 'Giáo viên chưa để lại nhận xét.'}
                            </p>
                          </>
                        ) : (
                          <div className="student-grade-pending">
                            <Icon name="check_circle" size={16}  />
                            <span>
                              Đã nộp lúc {formatDateTime(mySubmission.submittedAt)}
                              {mySubmission.late ? ' (Nộp muộn)' : ''} — Chờ giáo viên công bố điểm.
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <form onSubmit={(event) => void handleStudentSubmit(event)}>
                      <label className="form-field">
                        <span>Nội dung bài làm</span>
                        <textarea
                          rows={6}
                          value={studentContent}
                          onChange={(e) => setStudentContent(e.target.value)}
                          placeholder="Nhập câu trả lời hoặc dán liên kết bài làm của bạn..."
                          disabled={selected.status === 'closed'}
                          required
                        />
                      </label>

                      <div className="modal-actions">
                        <button
                          type="button"
                          className="button button-muted"
                          onClick={() => setSelected(null)}
                        >
                          Đóng
                        </button>
                        <button
                          type="submit"
                          className="button button-primary"
                          disabled={
                            selected.status === 'closed' ||
                            !studentContent.trim() ||
                            submittingWork
                          }
                        >
                          <Icon name="send" size={15}  />{' '}
                          {submittingWork
                            ? 'Đang nộp...'
                            : mySubmission
                              ? 'Nộp lại bài'
                              : 'Nộp bài'}
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            ) : (
              <div className="modal-section-stack">
                <div className="modal-note">
                  <span>Thông tin</span>
                  Bài tập thuộc lớp {selected.className}, đã có {selected.submitted}/{selected.total}{' '}
                  học sinh nộp bài.
                </div>
                <div className="modal-actions">
                  <button
                    type="button"
                    className="button button-muted"
                    onClick={() => setSelected(null)}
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
