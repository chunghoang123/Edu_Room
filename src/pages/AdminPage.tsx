import { useCallback, useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import type { FormEvent } from 'react'
import { Avatar, Badge, Progress } from '../components/ui'
import { useDialogFocus } from '../hooks/useDialogFocus'
import {
  ApiError,
  createOrganizationCourse,
  createOrganizationMember,
  exportAuditLogsCsv,
  fetchAuditLogs,
  fetchClassAttendanceReport,
  fetchOrgConsents,
  fetchMyOrganizations,
  fetchOrganizationCourses,
  fetchOrganizationMembers,
  submitConsent,
  updateOrganizationCourse,
  updateOrganizationMemberStatus,
  updateOrganizationSettings,
} from '../api/client'
import type {
  AdminCourse,
  AdminMember,
  AdminMemberRole,
  AdminMemberStatus,
  AuditLogItem,
  AuthUser,
  ClassAttendanceReport,
  ConsentItem,
  ClassItem,
  CreateCourseInput,
  CreateMemberInput,
  OrganizationItem,
} from '../types'

type AdminTab = 'overview' | 'members' | 'courses' | 'settings' | 'consents' | 'audit'
type MemberFilter = 'all' | AdminMemberStatus
type CourseFilter = 'all' | AdminCourse['status']

const PAGE_SIZE = 8

const memberRoles: { value: Exclude<AdminMemberRole, 'ADMIN'>; label: string }[] = [
  { value: 'TEACHER', label: 'Giáo viên' },
  { value: 'ASSISTANT', label: 'Trợ giảng' },
  { value: 'STUDENT', label: 'Học sinh' },
  { value: 'PARENT', label: 'Phụ huynh' },
]

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function roleLabel(role: string): string {
  switch (role) {
    case 'ADMIN':
      return 'Quản trị viên'
    case 'TEACHER':
      return 'Giáo viên'
    case 'ASSISTANT':
      return 'Trợ giảng'
    case 'STUDENT':
      return 'Học sinh'
    case 'PARENT':
      return 'Phụ huynh'
    default:
      return role
  }
}

function memberStatusLabel(status: AdminMemberStatus): string {
  switch (status) {
    case 'ACTIVE':
      return 'Đang hoạt động'
    case 'INVITED':
      return 'Đã mời'
    case 'LOCKED':
      return 'Đã khóa'
    case 'DISABLED':
      return 'Đã vô hiệu hóa'
  }
}

function memberStatusTone(status: AdminMemberStatus): 'open' | 'upcoming' | 'grading' | 'closed' {
  switch (status) {
    case 'ACTIVE':
      return 'open'
    case 'INVITED':
      return 'upcoming'
    case 'LOCKED':
      return 'grading'
    case 'DISABLED':
      return 'closed'
  }
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Chưa ghi nhận'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback
}

/** KPI đậm kiểu bảng điều khiển vận hành — cố ý khác thẻ thống kê ở Dashboard người dùng. */
function AdminKpi({
  icon: iconName,
  label,
  value,
  note,
  accent,
}: {
  icon: string
  label: string
  value: string
  note: string
  accent: 'lime' | 'blue' | 'amber' | 'coral'
}) {
  return (
    <article className={`admin-kpi admin-kpi-${accent}`}>
      <span className="admin-kpi-label">
        <span className="admin-kpi-dot" aria-hidden="true" />
        {label}
      </span>
      <strong>{value}</strong>
      <small>{note}</small>
      <Icon name={iconName} size={26} className="admin-kpi-icon" />
    </article>
  )
}

function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onChange,
  label,
}: {
  page: number
  totalPages: number
  totalItems: number
  pageSize: number
  onChange: (page: number) => void
  label: string
}) {
  if (totalItems === 0) return null
  const from = page * pageSize + 1
  const to = Math.min(totalItems, (page + 1) * pageSize)
  return (
    <div className="admin-pagination" aria-label={`Phân trang ${label}`}>
      <span>
        {from}–{to} trong {totalItems} {label}
      </span>
      <div className="admin-pagination-actions">
        <button
          type="button"
          className="admin-page-button"
          disabled={page <= 0}
          onClick={() => onChange(page - 1)}
          aria-label="Trang trước"
        >
          <Icon name="chevron_left" size={16}  />
        </button>
        <span>
          Trang {page + 1}/{Math.max(totalPages, 1)}
        </span>
        <button
          type="button"
          className="admin-page-button"
          disabled={page >= totalPages - 1}
          onClick={() => onChange(page + 1)}
          aria-label="Trang sau"
        >
          <Icon name="chevron_right" size={16}  />
        </button>
      </div>
    </div>
  )
}

function useModal(open: boolean, onClose: () => void) {
  return useDialogFocus(open, onClose)
}

function AddMemberModal({
  open,
  organizationName,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean
  organizationName: string
  busy: boolean
  onClose: () => void
  onSubmit: (input: CreateMemberInput) => Promise<void>
}) {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<Exclude<AdminMemberRole, 'ADMIN'>>('STUDENT')
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setEmail('')
    setFullName('')
    setRole('STUDENT')
    setFormError(null)
  }, [open])

  const dialogRef = useModal(open, onClose)
  if (!open) return null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError('Email chưa đúng định dạng.')
      return
    }
    setFormError(null)
    await onSubmit({ email: cleanEmail, fullName: fullName.trim(), role })
  }

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-add-member-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <Icon name="person_add" size={13}  /> {organizationName}
            </span>
            <h2 id="admin-add-member-title">Thêm thành viên</h2>
            <p>Nếu email chưa có tài khoản, hệ thống sẽ tạo tài khoản mới và trả mật khẩu tạm.</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <Icon name="close" size={18}  />
          </button>
        </div>

        <form onSubmit={submit}>
          <label className="form-field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="hoc-sinh@eduroom.vn"
              autoComplete="off"
            />
          </label>

          <label className="form-field">
            <span>Họ và tên</span>
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Bắt buộc khi email chưa có tài khoản"
              autoComplete="name"
            />
          </label>

          <label className="form-field">
            <span>Vai trò trong tổ chức</span>
            <select value={role} onChange={(event) => setRole(event.target.value as typeof role)}>
              {memberRoles.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <div className="modal-note">
            Vì lý do an toàn, biểu mẫu này không cấp vai trò Quản trị viên toàn hệ thống. Vai trò
            Admin chỉ được cấp qua quy trình quản trị riêng của hệ thống.
          </div>

          {formError && <p className="admin-form-error" role="alert">{formError}</p>}

          <div className="modal-actions">
            <button type="button" className="button button-muted" onClick={onClose} disabled={busy}>
              Hủy
            </button>
            <button type="submit" className="button button-primary" disabled={busy || !email.trim()}>
              <Icon name="add" size={16}  /> {busy ? 'Đang thêm...' : 'Thêm thành viên'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function CreateCourseModal({
  open,
  organizationName,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean
  organizationName: string
  busy: boolean
  onClose: () => void
  onSubmit: (input: CreateCourseInput) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [grade, setGrade] = useState('')
  const [description, setDescription] = useState('')

  useEffect(() => {
    if (!open) return
    setName('')
    setSubject('')
    setGrade('')
    setDescription('')
  }, [open])

  const dialogRef = useModal(open, onClose)
  if (!open) return null

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-create-course-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <Icon name="menu_book" size={13}  /> {organizationName}
            </span>
            <h2 id="admin-create-course-title">Tạo khóa học</h2>
            <p>Khóa học mới ở trạng thái đang hoạt động ngay sau khi tạo.</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <Icon name="close" size={18}  />
          </button>
        </div>

        <form
          onSubmit={async (event) => {
            event.preventDefault()
            await onSubmit({
              name: name.trim(),
              subject: subject.trim(),
              grade: grade.trim(),
              description: description.trim(),
            })
          }}
        >
          <label className="form-field">
            <span>Tên khóa học</span>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Hàm số & đồ thị" />
          </label>

          <div className="form-row">
            <label className="form-field">
              <span>Môn học</span>
              <input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Toán học" />
            </label>
            <label className="form-field">
              <span>Khối lớp</span>
              <input value={grade} onChange={(event) => setGrade(event.target.value)} placeholder="Lớp 10" />
            </label>
          </div>

          <label className="form-field">
            <span>Mô tả</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Mục tiêu hoặc ghi chú ngắn cho giáo viên..."
              rows={4}
            />
          </label>

          <div className="modal-actions">
            <button type="button" className="button button-muted" onClick={onClose} disabled={busy}>
              Hủy
            </button>
            <button type="submit" className="button button-primary" disabled={busy || !name.trim() || !subject.trim()}>
              <Icon name="add" size={16}  /> {busy ? 'Đang tạo...' : 'Tạo khóa học'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function StatusConfirmModal({
  pending,
  busy,
  onClose,
  onConfirm,
}: {
  pending: { member: AdminMember; status: AdminMemberStatus } | null
  busy: boolean
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const open = Boolean(pending)
  const dialogRef = useModal(open, onClose)
  if (!pending) return null

  const { member, status } = pending
  const actionLabel =
    status === 'ACTIVE' ? 'kích hoạt lại' : status === 'LOCKED' ? 'khóa' : 'vô hiệu hóa'

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card admin-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-status-confirm-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <Icon name="verified_user" size={13}  /> Xác nhận thao tác
            </span>
            <h2 id="admin-status-confirm-title">Thay đổi trạng thái thành viên</h2>
            <p>
              Bạn sắp {actionLabel} <strong>{member.fullName}</strong> ({member.email}).
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <Icon name="close" size={18}  />
          </button>
        </div>

        <div className="modal-note">
          Thao tác này chỉ thay đổi quyền truy cập <strong>trong tổ chức này</strong>, không khóa đăng
          nhập toàn hệ thống. Trạng thái mới: <strong>{memberStatusLabel(status)}</strong>.
        </div>

        <div className="modal-actions">
          <button type="button" className="button button-muted" onClick={onClose} disabled={busy}>
            Hủy
          </button>
          <button
            type="button"
            className={status === 'ACTIVE' ? 'button button-primary' : 'button admin-danger-button'}
            onClick={() => void onConfirm()}
            disabled={busy}
          >
            {busy ? 'Đang xử lý...' : `Xác nhận ${actionLabel}`}
          </button>
        </div>
      </div>
    </div>
  )
}

function ClassAttendanceReportModal({
  classItem,
  onClose,
  onNotify,
}: {
  classItem: ClassItem | null
  onClose: () => void
  onNotify: (message: string) => void
}) {
  const open = Boolean(classItem)
  const dialogRef = useModal(open, onClose)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [report, setReport] = useState<ClassAttendanceReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)

  const loadReport = useCallback(
    async (targetClassId: string, rangeFrom?: string, rangeTo?: string) => {
      setLoading(true)
      setReportError(null)
      try {
        const data = await fetchClassAttendanceReport(
          targetClassId,
          rangeFrom || undefined,
          rangeTo || undefined,
        )
        setReport(data)
      } catch (err) {
        setReportError(errorMessage(err, 'Không tải được báo cáo điểm danh lớp học.'))
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    if (!classItem) return
    setFrom('')
    setTo('')
    setReport(null)
    void loadReport(classItem.id)
  }, [classItem, loadReport])

  if (!classItem) return null

  const students = report?.students ?? []
  const avgRate =
    students.length > 0
      ? Math.round(students.reduce((sum, item) => sum + item.attendanceRate, 0) / students.length)
      : 0
  const totalAbsent = students.reduce((sum, item) => sum + item.absent, 0)

  const exportReportCsv = () => {
    if (!report) return
    const escapeCsv = (value: string | number | null | undefined) =>
      `"${String(value ?? '').replaceAll('"', '""')}"`
    const header = [
      'Học sinh',
      'Email',
      'Số buổi',
      'Có mặt',
      'Đi muộn',
      'Vắng',
      'Có phép',
      'Thời lượng (phút)',
      'Tỷ lệ chuyên cần (%)',
    ]
    const rows = report.students.map((student) =>
      [
        escapeCsv(student.studentName),
        escapeCsv(student.email),
        escapeCsv(student.sessions),
        escapeCsv(student.present),
        escapeCsv(student.late),
        escapeCsv(student.absent),
        escapeCsv(student.excused),
        escapeCsv(student.totalMinutes),
        escapeCsv(Math.round(student.attendanceRate)),
      ].join(','),
    )
    const csv = `\uFEFF${[header.map(escapeCsv).join(','), ...rows].join('\n')}`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `attendance-class-${report.classId}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    onNotify(`Đã xuất báo cáo điểm danh lớp “${report.className}”.`)
  }

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card admin-report-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-attendance-report-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <Icon name="bar_chart" size={13}  /> Báo cáo chuyên cần (FR-RPT-01)
            </span>
            <h2 id="admin-attendance-report-title">{classItem.title}</h2>
            <p>
              {classItem.subject} • {classItem.grade} • GV: {classItem.teacher}
              {report ? ` • Kỳ: ${formatDate(report.from)} – ${formatDate(report.to)}` : ''}
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <Icon name="close" size={18}  />
          </button>
        </div>

        <form
          className="admin-report-filters"
          onSubmit={(event) => {
            event.preventDefault()
            void loadReport(classItem.id, from, to)
          }}
        >
          <label className="form-field">
            <span>Từ ngày</span>
            <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          </label>
          <label className="form-field">
            <span>Đến ngày</span>
            <input type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          </label>
          <div className="admin-report-filter-actions">
            <button type="submit" className="button button-primary button-small" disabled={loading}>
              <Icon name="refresh" size={14}  /> {loading ? 'Đang tải...' : 'Lọc'}
            </button>
            <button
              type="button"
              className="button button-muted button-small"
              onClick={exportReportCsv}
              disabled={!report || students.length === 0}
            >
              <Icon name="download" size={14}  /> Xuất CSV
            </button>
          </div>
        </form>

        {reportError && (
          <p className="admin-form-error" role="alert">
            {reportError}
          </p>
        )}

        {loading && !report ? (
          <p className="admin-loading">Đang tải báo cáo điểm danh...</p>
        ) : report ? (
          <>
            <div className="admin-report-summary">
              <div>
                <span>Tổng buổi học</span>
                <strong>{report.sessionCount}</strong>
              </div>
              <div>
                <span>Học sinh ghi danh</span>
                <strong>{students.length}</strong>
              </div>
              <div>
                <span>Chuyên cần TB</span>
                <strong>{avgRate}%</strong>
              </div>
              <div>
                <span>Tổng lượt vắng</span>
                <strong>{totalAbsent}</strong>
              </div>
            </div>

            {students.length === 0 ? (
              <div className="empty-state admin-empty-inline">
                <div className="empty-icon">
                  <Icon name="group" size={22}  />
                </div>
                <h3>Chưa có dữ liệu điểm danh</h3>
                <p>Lớp học chưa có học sinh ghi danh hoặc chưa có buổi học trong khoảng thời gian này.</p>
              </div>
            ) : (
              <div className="table-scroll admin-report-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Học sinh</th>
                      <th>Có mặt</th>
                      <th>Muộn</th>
                      <th>Vắng</th>
                      <th>Có phép</th>
                      <th>Thời lượng</th>
                      <th>Tỷ lệ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((student) => {
                      const rate = Math.round(student.attendanceRate)
                      return (
                        <tr key={student.studentId}>
                          <td>
                            <div className="admin-member-cell">
                              <Avatar name={student.studentName} size="xs" />
                              <div>
                                <strong>{student.studentName}</strong>
                                <small>{student.email}</small>
                              </div>
                            </div>
                          </td>
                          <td>{student.present}</td>
                          <td>{student.late}</td>
                          <td>{student.absent}</td>
                          <td>{student.excused}</td>
                          <td>{student.totalMinutes} phút</td>
                          <td>
                            <div className="table-progress admin-report-rate">
                              <Progress
                                value={rate}
                                color={rate >= 80 ? '#0e7c66' : rate >= 60 ? '#e9a53a' : '#f26b5b'}
                              />
                              <span>{rate}%</span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="button button-muted" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}

export function AdminPage({
  user,
  organizations,
  classes,
  onNotify,
  onOpenClasses,
  onReloadData,
  orgAdminOnly = false,
}: {
  user: AuthUser
  organizations: OrganizationItem[]
  classes: ClassItem[]
  onNotify: (message: string) => void
  onOpenClasses: () => void
  onReloadData?: () => Promise<void>
  /** Chỉ tổ chức mà người dùng là org-ADMIN ACTIVE mới chọn được; audit/export khóa theo tổ chức đang chọn. */
  orgAdminOnly?: boolean
}) {
  const [tab, setTab] = useState<AdminTab>('overview')
  const [orgList, setOrgList] = useState<OrganizationItem[]>(organizations)
  const [organizationId, setOrganizationId] = useState<number | null>(organizations[0]?.id ?? null)
  const [reportClass, setReportClass] = useState<ClassItem | null>(null)

  useEffect(() => {
    setOrgList(organizations)
  }, [organizations])
  const [members, setMembers] = useState<AdminMember[]>([])
  const [courses, setCourses] = useState<AdminCourse[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([])
  const [loading, setLoading] = useState(false)
  const [auditLoading, setAuditLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [memberSearch, setMemberSearch] = useState('')
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all')
  const [memberPage, setMemberPage] = useState(0)

  const [courseSearch, setCourseSearch] = useState('')
  const [courseFilter, setCourseFilter] = useState<CourseFilter>('all')

  const [auditSearch, setAuditSearch] = useState('')
  const [auditPage, setAuditPage] = useState(0)

  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const [createCourseOpen, setCreateCourseOpen] = useState(false)
  const [pendingStatus, setPendingStatus] = useState<{
    member: AdminMember
    status: AdminMemberStatus
  } | null>(null)
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [busyUserId, setBusyUserId] = useState<number | null>(null)
  const [busyCourseId, setBusyCourseId] = useState<number | null>(null)

  // Tab Cài đặt tổ chức (SCR-05) và Consent (FR-ORG-10)
  const [settingsTimezone, setSettingsTimezone] = useState('Asia/Ho_Chi_Minh')
  const [settingsAllowRecording, setSettingsAllowRecording] = useState(true)
  const [settingsAllowAi, setSettingsAllowAi] = useState(true)
  const [settingsRetention, setSettingsRetention] = useState('365')
  const [settingsBusy, setSettingsBusy] = useState(false)
  const [orgConsents, setOrgConsents] = useState<ConsentItem[]>([])
  const [consentsLoading, setConsentsLoading] = useState(false)
  const [consentSubjectId, setConsentSubjectId] = useState('')
  const [consentPurpose, setConsentPurpose] = useState<'RECORDING' | 'AI_SUMMARY'>('RECORDING')
  const [consentGivenBy, setConsentGivenBy] = useState<'SELF' | 'GUARDIAN'>('GUARDIAN')
  const [consentGuardianName, setConsentGuardianName] = useState('')
  const [consentGuardianRelation, setConsentGuardianRelation] = useState('')
  const [consentGuardianContact, setConsentGuardianContact] = useState('')
  const [consentChildAssent, setConsentChildAssent] = useState(false)
  const [consentBusy, setConsentBusy] = useState(false)
  const [revokingConsentId, setRevokingConsentId] = useState<number | null>(null)

  const scopedOrganizations = useMemo(
    () =>
      orgAdminOnly
        ? orgList.filter(
            (item) => item.myRole === 'ADMIN' && (!item.myStatus || item.myStatus === 'ACTIVE'),
          )
        : orgList,
    [orgList, orgAdminOnly],
  )
  const selectedOrganization = useMemo(
    () => scopedOrganizations.find((item) => item.id === organizationId) ?? scopedOrganizations[0],
    [organizationId, scopedOrganizations],
  )
  const activeOrganizationId = selectedOrganization?.id ?? null

  // Đồng bộ form cài đặt theo tổ chức đang chọn bằng mẫu chỉnh state khi render
  // (tránh thêm effect đồng bộ gây warning lint set-state-in-effect).
  const [settingsOrgId, setSettingsOrgId] = useState<number | null>(null)
  if (selectedOrganization && selectedOrganization.id !== settingsOrgId) {
    setSettingsOrgId(selectedOrganization.id)
    setSettingsTimezone(selectedOrganization.timezone ?? 'Asia/Ho_Chi_Minh')
    setSettingsAllowRecording(selectedOrganization.allowRecording !== false)
    setSettingsAllowAi(selectedOrganization.allowAi !== false)
    setSettingsRetention(String(selectedOrganization.recordingRetentionDays ?? 365))
  }

  const refreshOrganizations = useCallback(async () => {
    try {
      const fresh = await fetchMyOrganizations()
      setOrgList(fresh)
    } catch {
      // Giữ danh sách tổ chức hiện có nếu làm mới thất bại tạm thời.
    }
    if (onReloadData) {
      void onReloadData()
    }
  }, [onReloadData])

  const loadOrganizationData = useCallback(async () => {
    if (!activeOrganizationId) {
      setMembers([])
      setCourses([])
      return
    }
    setLoading(true)
    setError(null)
    const [membersResult, coursesResult] = await Promise.allSettled([
      fetchOrganizationMembers(activeOrganizationId),
      fetchOrganizationCourses(activeOrganizationId),
    ])
    if (membersResult.status === 'fulfilled') setMembers(membersResult.value)
    if (coursesResult.status === 'fulfilled') setCourses(coursesResult.value)

    const failed = [membersResult, coursesResult].find((result) => result.status === 'rejected')
    if (failed && failed.status === 'rejected') {
      setError(errorMessage(failed.reason, 'Không tải được dữ liệu quản trị.'))
    }
    setLoading(false)
  }, [activeOrganizationId])

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true)
    try {
      const logs = await fetchAuditLogs(0, 100, orgAdminOnly ? activeOrganizationId : undefined)
      setAuditLogs(logs)
    } catch (loadError) {
      onNotify(errorMessage(loadError, 'Không tải được nhật ký hệ thống.'))
    } finally {
      setAuditLoading(false)
    }
  }, [onNotify, orgAdminOnly, activeOrganizationId])

  useEffect(() => {
    void loadOrganizationData()
  }, [loadOrganizationData])

  useEffect(() => {
    void loadAuditLogs()
  }, [loadAuditLogs])

  const loadOrgConsents = useCallback(
    async (orgId: number | null = activeOrganizationId) => {
      if (!orgId) {
        setOrgConsents([])
        return
      }
      setConsentsLoading(true)
      try {
        setOrgConsents(await fetchOrgConsents(orgId))
      } catch (loadError) {
        onNotify(errorMessage(loadError, 'Không tải được danh sách Consent.'))
      } finally {
        setConsentsLoading(false)
      }
    },
    [activeOrganizationId, onNotify],
  )

  const saveOrgSettings = async (event: FormEvent) => {
    event.preventDefault()
    if (!activeOrganizationId) return
    setSettingsBusy(true)
    try {
      await updateOrganizationSettings(activeOrganizationId, {
        timezone: settingsTimezone.trim() || undefined,
        allowRecording: settingsAllowRecording,
        allowAi: settingsAllowAi,
        recordingRetentionDays: Number(settingsRetention),
      })
      onNotify('Đã lưu cài đặt tổ chức.')
      await refreshOrganizations()
    } catch (saveError) {
      onNotify(errorMessage(saveError, 'Không lưu được cài đặt tổ chức.'))
    } finally {
      setSettingsBusy(false)
    }
  }

  const submitOrgConsent = async (event: FormEvent) => {
    event.preventDefault()
    if (!activeOrganizationId || !consentSubjectId) {
      onNotify('Hãy chọn học sinh cần ghi nhận đồng thuận.')
      return
    }
    setConsentBusy(true)
    try {
      await submitConsent({
        subjectUserId: Number(consentSubjectId),
        organizationId: activeOrganizationId,
        purpose: consentPurpose,
        granted: true,
        givenBy: consentGivenBy,
        guardianName: consentGivenBy === 'GUARDIAN' ? consentGuardianName.trim() || undefined : undefined,
        guardianRelation:
          consentGivenBy === 'GUARDIAN' ? consentGuardianRelation.trim() || undefined : undefined,
        guardianContact:
          consentGivenBy === 'GUARDIAN' ? consentGuardianContact.trim() || undefined : undefined,
        childAssent: consentGivenBy === 'GUARDIAN' ? consentChildAssent : undefined,
      })
      onNotify('Đã ghi nhận đồng thuận của tổ chức.')
      setConsentGuardianName('')
      setConsentGuardianRelation('')
      setConsentGuardianContact('')
      setConsentChildAssent(false)
      await loadOrgConsents()
    } catch (submitError) {
      onNotify(errorMessage(submitError, 'Không ghi nhận được đồng thuận.'))
    } finally {
      setConsentBusy(false)
    }
  }

  const revokeOrgConsent = async (consent: ConsentItem) => {
    if (!activeOrganizationId) return
    setRevokingConsentId(consent.id)
    try {
      await submitConsent({
        subjectUserId: consent.userId,
        sessionId: consent.sessionId ?? null,
        organizationId: activeOrganizationId,
        purpose: consent.purpose,
        granted: false,
      })
      onNotify('Đã thu hồi đồng thuận.')
      await loadOrgConsents()
    } catch (revokeError) {
      onNotify(errorMessage(revokeError, 'Không thu hồi được đồng thuận.'))
    } finally {
      setRevokingConsentId(null)
    }
  }

  useEffect(() => {
    setMemberPage(0)
  }, [memberSearch, memberFilter, activeOrganizationId])

  useEffect(() => {
    setAuditPage(0)
  }, [auditSearch])

  const scopedClasses = useMemo(
    () =>
      classes.filter(
        (item) => item.organizationId == null || item.organizationId === activeOrganizationId,
      ),
    [activeOrganizationId, classes],
  )

  const filteredMembers = useMemo(() => {
    const term = normalize(memberSearch.trim())
    return members.filter((member) => {
      const matchesFilter = memberFilter === 'all' || member.status === memberFilter
      const haystack = normalize(
        [member.fullName, member.email, roleLabel(member.role), memberStatusLabel(member.status)].join(' '),
      )
      return matchesFilter && (!term || haystack.includes(term))
    })
  }, [memberFilter, memberSearch, members])

  const memberTotalPages = Math.max(1, Math.ceil(filteredMembers.length / PAGE_SIZE))
  const safeMemberPage = Math.min(memberPage, memberTotalPages - 1)
  const visibleMembers = filteredMembers.slice(
    safeMemberPage * PAGE_SIZE,
    (safeMemberPage + 1) * PAGE_SIZE,
  )

  const filteredCourses = useMemo(() => {
    const term = normalize(courseSearch.trim())
    return courses.filter((course) => {
      const matchesFilter = courseFilter === 'all' || course.status === courseFilter
      const haystack = normalize(
        [course.name, course.subject, course.grade ?? '', course.description ?? ''].join(' '),
      )
      return matchesFilter && (!term || haystack.includes(term))
    })
  }, [courseFilter, courseSearch, courses])

  const filteredAuditLogs = useMemo(() => {
    const term = normalize(auditSearch.trim())
    if (!term) return auditLogs
    return auditLogs.filter((log) =>
      normalize(
        [log.actorName ?? '', log.action, log.entityType, String(log.entityId ?? ''), log.details ?? '']
          .join(' '),
      ).includes(term),
    )
  }, [auditLogs, auditSearch])

  const auditTotalPages = Math.max(1, Math.ceil(filteredAuditLogs.length / PAGE_SIZE))
  const safeAuditPage = Math.min(auditPage, auditTotalPages - 1)
  const visibleAuditLogs = filteredAuditLogs.slice(
    safeAuditPage * PAGE_SIZE,
    (safeAuditPage + 1) * PAGE_SIZE,
  )

  const activeMembers = members.filter((member) => member.status === 'ACTIVE').length
  const invitedMembers = members.filter((member) => member.status === 'INVITED').length
  const lockedMembers = members.filter(
    (member) => member.status === 'LOCKED' || member.status === 'DISABLED',
  ).length
  const teacherCount = members.filter(
    (member) => member.role === 'TEACHER' || member.role === 'ASSISTANT',
  ).length
  const studentEnrollments = scopedClasses.reduce((total, item) => total + item.students, 0)
  const liveClasses = scopedClasses.filter((item) => item.status === 'live').length

  const roleDistribution = useMemo(() => {
    const counts = new Map<AdminMemberRole, number>()
    for (const member of members) counts.set(member.role, (counts.get(member.role) ?? 0) + 1)
    return [...counts.entries()]
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count)
  }, [members])

  const handleAddMember = async (input: CreateMemberInput) => {
    if (!activeOrganizationId) return
    setBusy(true)
    try {
      const created = await createOrganizationMember(activeOrganizationId, input)
      setMembers((current) => {
        const exists = current.some((member) => member.userId === created.member.userId)
        if (!exists) return [created.member, ...current]
        return current.map((member) =>
          member.userId === created.member.userId ? created.member : member,
        )
      })
      setAddMemberOpen(false)
      if (created.temporaryPassword) {
        setTemporaryPassword(created.temporaryPassword)
      }
      onNotify(`Đã thêm ${created.member.fullName} vào tổ chức.`)
      void loadAuditLogs()
      void refreshOrganizations()
    } catch (addError) {
      onNotify(errorMessage(addError, 'Không thêm được thành viên.'))
    } finally {
      setBusy(false)
    }
  }

  const confirmMemberStatus = async () => {
    if (!pendingStatus || !activeOrganizationId) return
    const { member, status } = pendingStatus
    setBusy(true)
    setBusyUserId(member.userId)
    try {
      const updated = await updateOrganizationMemberStatus(
        activeOrganizationId,
        member.userId,
        status,
      )
      setMembers((current) =>
        current.map((item) => (item.userId === updated.userId ? updated : item)),
      )
      setPendingStatus(null)
      onNotify(`Đã cập nhật trạng thái của ${updated.fullName}: ${memberStatusLabel(updated.status)}.`)
      void loadAuditLogs()
      void refreshOrganizations()
    } catch (statusError) {
      onNotify(errorMessage(statusError, 'Không cập nhật được trạng thái thành viên.'))
    } finally {
      setBusy(false)
      setBusyUserId(null)
    }
  }

  const handleCreateCourse = async (input: CreateCourseInput) => {
    if (!activeOrganizationId) return
    setBusy(true)
    try {
      const created = await createOrganizationCourse(activeOrganizationId, input)
      setCourses((current) => [created, ...current])
      setCreateCourseOpen(false)
      onNotify(`Đã tạo khóa học “${created.name}”.`)
      void loadAuditLogs()
      void refreshOrganizations()
    } catch (courseError) {
      onNotify(errorMessage(courseError, 'Không tạo được khóa học.'))
    } finally {
      setBusy(false)
    }
  }

  const toggleCourseStatus = async (course: AdminCourse) => {
    const nextStatus: AdminCourse['status'] = course.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE'
    setBusyCourseId(course.id)
    try {
      const updated = await updateOrganizationCourse(course.id, { status: nextStatus })
      setCourses((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      onNotify(
        nextStatus === 'ACTIVE'
          ? `Đã khôi phục khóa học “${updated.name}”.`
          : `Đã lưu trữ khóa học “${updated.name}”.`,
      )
      void loadAuditLogs()
      void refreshOrganizations()
    } catch (courseError) {
      onNotify(errorMessage(courseError, 'Không cập nhật được trạng thái khóa học.'))
    } finally {
      setBusyCourseId(null)
    }
  }

  const exportAuditCsv = async () => {
    if (orgAdminOnly) {
      try {
        await exportAuditLogsCsv(activeOrganizationId ?? undefined)
        onNotify('Đã xuất nhật ký của tổ chức thành CSV.')
      } catch (exportError) {
        onNotify(errorMessage(exportError, 'Không xuất được CSV.'))
      }
      return
    }
    const header = ['ID', 'Thời gian', 'Người thực hiện', 'Hành động', 'Đối tượng', 'ID đối tượng', 'Chi tiết']
    const escapeCsv = (value: string | number | null | undefined) =>
      `"${String(value ?? '').replaceAll('"', '""')}"`
    const rows = filteredAuditLogs.map((log) =>
      [
        escapeCsv(log.id),
        escapeCsv(formatDateTime(log.createdAt)),
        escapeCsv(log.actorName),
        escapeCsv(log.action),
        escapeCsv(log.entityType),
        escapeCsv(log.entityId),
        escapeCsv(log.details),
      ].join(','),
    )
    const csv = `\uFEFF${[header.map(escapeCsv).join(','), ...rows].join('\n')}`
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'eduroom-audit-logs.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    onNotify(`Đã xuất ${filteredAuditLogs.length} dòng nhật ký thành CSV.`)
  }

  const tabs: { key: AdminTab; label: string; icon: string; badge?: number }[] = [
    { key: 'overview', label: 'Tổng quan hệ thống', icon: 'verified_user' },
    { key: 'members', label: 'Người dùng', icon: 'group', badge: members.length },
    { key: 'courses', label: 'Khóa học', icon: 'menu_book', badge: courses.length },
    { key: 'settings', label: 'Cài đặt tổ chức', icon: 'settings' },
    { key: 'consents', label: 'Consent tổ chức', icon: 'verified_user', badge: orgConsents.length },
    { key: 'audit', label: 'Nhật ký kiểm toán', icon: 'monitoring', badge: auditLogs.length },
  ]

  const orgDataStatus: 'loading' | 'error' | 'ok' = loading ? 'loading' : error ? 'error' : 'ok'
  const auditStatus: 'loading' | 'ok' = auditLoading ? 'loading' : 'ok'
  const services: {
    name: string
    endpoint: string
    detail: string
    status: 'loading' | 'error' | 'ok'
  }[] = [
    {
      name: 'Tổ chức & thành viên',
      endpoint: activeOrganizationId ? `/organizations/${activeOrganizationId}/members` : '/organizations',
      detail: `${members.length} thành viên trong phạm vi đã chọn`,
      status: orgDataStatus,
    },
    {
      name: 'Khóa học',
      endpoint: activeOrganizationId ? `/organizations/${activeOrganizationId}/courses` : '/organizations',
      detail: `${courses.length} khóa học • ${courses.filter((item) => item.status === 'ACTIVE').length} đang hoạt động`,
      status: orgDataStatus,
    },
    {
      name: 'Lớp học',
      endpoint: '/classes',
      detail: `${scopedClasses.length} lớp • ${studentEnrollments} lượt học sinh`,
      status: orgDataStatus,
    },
    {
      name: 'Nhật ký kiểm toán',
      endpoint: '/audit-logs?page=0&size=100',
      detail: `${auditLogs.length} bản ghi gần nhất đã tải`,
      status: auditStatus,
    },
    {
      name: 'Phiên đăng nhập',
      endpoint: '/auth/me',
      detail: `${user.email} • ${roleLabel(user.role)}`,
      status: 'ok',
    },
  ]
  const latestAuditAt = auditLogs[0] ? formatDateTime(auditLogs[0].createdAt) : null

  return (
    <div className="page admin-page">
      <div className="page-heading admin-heading">
        <div className="admin-heading-main">
          <div className="admin-heading-top">
            <span className="eyebrow admin-console-eyebrow">Cổng Quản trị · System Console</span>
            {selectedOrganization && (
              <span className="admin-org-badge">
                <Icon name="domain" size={13}  />
                <strong>{selectedOrganization.name}</strong>
                <span>@{selectedOrganization.slug}</span>
              </span>
            )}
          </div>
          <h1>Xin chào, {user.fullName}</h1>
          <p>
            Trung tâm điều hành tổ chức: giám sát dịch vụ, quản lý thành viên, khóa học, báo cáo
            chuyên cần và truy vết nhật ký kiểm toán.
          </p>
          <div className="admin-status-pills" aria-label="Trạng thái kết nối hệ thống">
            <span className={orgDataStatus === 'error' ? 'is-error' : undefined}>
              <i aria-hidden="true" />
              {orgDataStatus === 'loading'
                ? 'Đang đồng bộ API...'
                : orgDataStatus === 'error'
                  ? 'Một số API đang lỗi'
                  : 'API tổ chức · Đã kết nối'}
            </span>
            <span>
              <i aria-hidden="true" />
              Quyền: {roleLabel(user.role)}
            </span>
            {latestAuditAt && (
              <span>
                <i aria-hidden="true" />
                Nhật ký mới nhất · {latestAuditAt}
              </span>
            )}
          </div>

          <div className="admin-quick-actions" aria-label="Truy cập nhanh quản trị">
            <button
              type="button"
              className="admin-quick-btn"
              onClick={() => setTab('members')}
            >
              <Icon name="group" size={15}  />
              <span>Thành viên</span>
              <small>{members.length}</small>
            </button>
            <button
              type="button"
              className="admin-quick-btn"
              onClick={() => setTab('courses')}
            >
              <Icon name="menu_book" size={15}  />
              <span>Khóa học</span>
              <small>{courses.length}</small>
            </button>
            <button
              type="button"
              className="admin-quick-btn"
              onClick={() => {
                if (scopedClasses.length > 0) {
                  setReportClass(scopedClasses[0])
                } else {
                  setTab('overview')
                  onNotify('Chưa có lớp học nào trong tổ chức để xem báo cáo điểm danh.')
                }
              }}
            >
              <Icon name="bar_chart" size={15}  />
              <span>Báo cáo điểm danh</span>
              <small>{scopedClasses.length} lớp</small>
            </button>
            <button
              type="button"
              className="admin-quick-btn"
              onClick={() => setTab('audit')}
            >
              <Icon name="monitoring" size={15}  />
              <span>Nhật ký kiểm toán</span>
              <small>{auditLogs.length}</small>
            </button>
          </div>
        </div>

        <label className="admin-org-picker">
          <Icon name="domain" size={16}  />
          <span>
            <small>Chuyển tổ chức</small>
            <select
              value={activeOrganizationId ?? ''}
              onChange={(event) => {
                const nextOrgId = Number(event.target.value)
                setOrganizationId(nextOrgId)
                if (tab === 'consents') {
                  void loadOrgConsents(nextOrgId)
                }
              }}
              aria-label="Chọn tổ chức"
              disabled={scopedOrganizations.length === 0}
            >
              {scopedOrganizations.length === 0 && <option value="">Chưa có tổ chức</option>}
              {scopedOrganizations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </span>
        </label>
      </div>

      {temporaryPassword && (
        <div className="admin-password-notice" role="status">
          <span className="admin-notice-icon">
            <Icon name="key" size={18}  />
          </span>
          <div>
            <strong>Mật khẩu tạm cho tài khoản mới</strong>
            <p>
              Hãy chuyển mật khẩu này cho thành viên qua kênh an toàn và lưu ý chỉ hiển thị một lần: 
              <code> {temporaryPassword}</code>
            </p>
          </div>
          <button
            type="button"
            className="admin-notice-close"
            onClick={() => setTemporaryPassword(null)}
            aria-label="Đóng thông báo mật khẩu"
          >
            <Icon name="close" size={16}  />
          </button>
        </div>
      )}

      <div className="admin-context-bar panel">
        <div className="admin-context-main">
          <span className="admin-context-icon">
            <Icon name="domain" size={18}  />
          </span>
          <div>
            <strong>{selectedOrganization?.name ?? 'Chưa có tổ chức'}</strong>
            <small>
              {selectedOrganization?.slug
                ? `@${selectedOrganization.slug} • ${roleLabel(selectedOrganization.myRole)} trong tổ chức`
                : 'Tổ chức mẫu sẽ xuất hiện sau khi đăng nhập bằng tài khoản quản trị.'}
            </small>
          </div>
        </div>
        <div className="admin-context-meta">
          <span>
            <Icon name="group" size={14}  /> {selectedOrganization?.memberCount ?? members.length} thành viên đang hoạt
            động
          </span>
          <span>
            <Icon name="school" size={14}  /> {selectedOrganization?.classCount ?? scopedClasses.length} lớp học
          </span>
          <Badge tone={selectedOrganization?.enabled === false ? 'closed' : 'open'} dot>
            {selectedOrganization?.enabled === false ? 'Đã tắt' : 'Đang bật'}
          </Badge>
        </div>
        <button
          type="button"
          className="button button-muted button-small"
          onClick={() => {
            void loadOrganizationData()
            void loadAuditLogs()
            void refreshOrganizations()
          }}
          disabled={loading || auditLoading}
        >
          <Icon name="refresh" size={15}  /> Làm mới
        </button>
      </div>

      <div className="filter-tabs admin-tabs" role="tablist" aria-label="Mục quản trị">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={tab === item.key ? 'is-active' : ''}
            onClick={() => {
              setTab(item.key)
              if (item.key === 'consents') {
                void loadOrgConsents()
              }
            }}
          >
            <Icon name={item.icon} size={15} />
            {item.label}
            {item.badge != null && <span>{item.badge}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="admin-error panel" role="alert">
          <Icon name="verified_user" size={18}  />
          <div>
            <strong>Chưa tải được một phần dữ liệu</strong>
            <p>{error}</p>
          </div>
          <button type="button" className="button button-muted button-small" onClick={() => void loadOrganizationData()}>
            <Icon name="refresh" size={14}  /> Thử lại
          </button>
        </div>
      )}

      {tab === 'overview' && (
        <>
          <div className="admin-kpis" aria-label="Chỉ số hệ thống">
            <AdminKpi
              icon="group"
              label="Thành viên"
              value={String(members.length)}
              note={`${activeMembers} đang hoạt động • ${invitedMembers} đã mời`}
              accent="lime"
            />
            <AdminKpi
              icon="school"
              label="Lớp học"
              value={String(scopedClasses.length)}
              note={`${liveClasses} lớp đang diễn ra • ${studentEnrollments} lượt học sinh`}
              accent="blue"
            />
            <AdminKpi
              icon="menu_book"
              label="Khóa học"
              value={String(courses.length)}
              note={`${courses.filter((item) => item.status === 'ACTIVE').length} đang hoạt động`}
              accent="amber"
            />
            <AdminKpi
              icon="activity"
              label="Nhật ký gần đây"
              value={String(auditLogs.length)}
              note="Tối đa 100 bản ghi mới nhất từ hệ thống"
              accent="coral"
            />
          </div>

          <div className="admin-overview-grid">
            <section className="panel admin-panel admin-service-panel" aria-label="Trạng thái dịch vụ">
              <div className="admin-panel-head">
                <div>
                  <span className="admin-panel-kicker">Service status</span>
                  <h2>Trạng thái dịch vụ</h2>
                  <p>Kết nối tới các nhóm API đang phục vụ phạm vi quản trị này.</p>
                </div>
                <Badge tone={orgDataStatus === 'error' ? 'grading' : 'open'} dot>
                  {orgDataStatus === 'loading'
                    ? 'Đang tải'
                    : orgDataStatus === 'error'
                      ? 'Có lỗi'
                      : 'Hoạt động'}
                </Badge>
              </div>

              <ul className="admin-service-list">
                {services.map((service) => (
                  <li key={service.name} className="admin-service-item">
                    <span
                      className={`admin-service-dot is-${service.status}`}
                      aria-hidden="true"
                    />
                    <div className="admin-service-copy">
                      <strong>{service.name}</strong>
                      <code>{service.endpoint}</code>
                      <small>{service.detail}</small>
                    </div>
                    <span className={`admin-service-state is-${service.status}`}>
                      {service.status === 'loading'
                        ? 'Đang tải'
                        : service.status === 'error'
                          ? 'Lỗi'
                          : 'OK'}
                    </span>
                  </li>
                ))}
              </ul>

              <p className="admin-service-footnote">
                Phạm vi dữ liệu: <code>{selectedOrganization?.slug ?? 'chưa chọn tổ chức'}</code> —
                backend hiện quản lý theo tổ chức, chưa có API tổng hợp toàn hệ thống.
              </p>
            </section>

            <section className="panel admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Phân bổ vai trò</h2>
                  <p>Số lượng thành viên theo vai trò trong tổ chức đã chọn.</p>
                </div>
                <Badge tone="soft">{teacherCount} giáo viên/trợ giảng</Badge>
              </div>

              {loading ? (
                <p className="admin-loading">Đang tải dữ liệu tổ chức...</p>
              ) : roleDistribution.length === 0 ? (
                <div className="empty-state admin-empty-inline">
                  <div className="empty-icon">
                    <Icon name="group" size={22}  />
                  </div>
                  <h3>Chưa có thành viên</h3>
                  <p>Thêm giáo viên hoặc học sinh đầu tiên để bắt đầu xây dựng tổ chức.</p>
                </div>
              ) : (
                <div className="admin-role-bars">
                  {roleDistribution.map((item) => {
                    const percent = members.length ? Math.round((item.count / members.length) * 100) : 0
                    return (
                      <div className="admin-role-bar" key={item.role}>
                        <div>
                          <span>{roleLabel(item.role)}</span>
                          <strong>
                            {item.count} <small>({percent}%)</small>
                          </strong>
                        </div>
                        <Progress value={percent} color={item.role === 'STUDENT' ? '#4c7dff' : '#0e7c66'} />
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="admin-mini-stats">
                <div>
                  <span>Đang hoạt động</span>
                  <strong>{activeMembers}</strong>
                </div>
                <div>
                  <span>Đang chờ (đã mời)</span>
                  <strong>{invitedMembers}</strong>
                </div>
                <div>
                  <span>Khóa / vô hiệu hóa</span>
                  <strong>{lockedMembers}</strong>
                </div>
              </div>
            </section>

            <section className="panel admin-panel">
              <div className="admin-panel-head">
                <div>
                  <h2>Hoạt động gần đây</h2>
                  <p>Các thay đổi được ghi lại trong nhật ký kiểm toán.</p>
                </div>
                <button type="button" className="text-link" onClick={() => setTab('audit')}>
                  Xem nhật ký <Icon name="chevron_right" size={14}  />
                </button>
              </div>

              {auditLoading ? (
                <p className="admin-loading">Đang tải nhật ký...</p>
              ) : auditLogs.length === 0 ? (
                <div className="empty-state admin-empty-inline">
                  <div className="empty-icon">
                    <Icon name="monitoring" size={22}  />
                  </div>
                  <h3>Chưa có hoạt động</h3>
                  <p>Nhật ký sẽ xuất hiện khi có thao tác tạo hoặc thay đổi dữ liệu.</p>
                </div>
              ) : (
                <div className="admin-activity-list">
                  {auditLogs.slice(0, 6).map((log) => (
                    <div className="admin-activity-item" key={log.id}>
                      <span className="admin-activity-dot" />
                      <div>
                        <p>
                          <strong>{log.actorName ?? 'Hệ thống'}</strong> • {log.action}
                        </p>
                        <small>
                          {log.entityType}
                          {log.entityId != null ? ` #${log.entityId}` : ''} • {formatDateTime(log.createdAt)}
                        </small>
                        {log.details && <span>{log.details}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="panel admin-table-panel">
            <div className="admin-panel-head admin-table-head">
              <div>
                <h2>Lớp học trong tổ chức</h2>
                <p>Tổng quan sĩ số và tiến độ của toàn bộ lớp thuộc phạm vi đã chọn.</p>
              </div>
              <button type="button" className="text-link" onClick={onOpenClasses}>
                Mở trang lớp học <Icon name="chevron_right" size={14}  />
              </button>
            </div>

            {scopedClasses.length === 0 ? (
              <div className="empty-state admin-empty-inline">
                <div className="empty-icon">
                  <Icon name="school" size={22}  />
                </div>
                <h3>Chưa có lớp học nào</h3>
                <p>Lớp học sẽ xuất hiện tại đây sau khi giáo viên tạo lớp trong tổ chức này.</p>
              </div>
            ) : (
              <div className="table-scroll">
                <table className="data-table admin-data-table">
                  <thead>
                    <tr>
                      <th>Lớp học</th>
                      <th>Giáo viên</th>
                      <th>Sĩ số</th>
                      <th>Tiến độ</th>
                      <th>Trạng thái</th>
                      <th aria-label="Báo cáo điểm danh" />
                    </tr>
                  </thead>
                  <tbody>
                    {scopedClasses.slice(0, 8).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className="admin-class-cell">
                            <strong>{item.title}</strong>
                            <small>
                              {item.subject} • {item.grade}
                              {item.organizationName ? ` • ${item.organizationName}` : ''}
                            </small>
                          </div>
                        </td>
                        <td>{item.teacher}</td>
                        <td>
                          {item.students}/{item.capacity} học sinh
                        </td>
                        <td>
                          <div className="table-progress">
                            <Progress value={item.progress} color="#0e7c66" />
                            <span>{item.progress}%</span>
                          </div>
                        </td>
                        <td>
                          <Badge tone={item.status} dot>
                            {item.status === 'live'
                              ? 'Đang diễn ra'
                              : item.status === 'upcoming'
                                ? 'Sắp tới'
                                : 'Đã kết thúc'}
                          </Badge>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            <button
                              type="button"
                              className="table-action"
                              onClick={() => setReportClass(item)}
                            >
                              <Icon name="bar_chart" size={14}  /> Điểm danh
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {tab === 'members' && (
        <section className="panel admin-table-panel">
          <div className="admin-panel-head admin-table-head">
            <div>
              <h2>Người dùng trong tổ chức</h2>
              <p>
                Quản lý vai trò hiển thị, trạng thái truy cập và mời thành viên mới. Đang đăng nhập:
                {' '}
                <strong>{user.fullName}</strong>
              </p>
            </div>
            <button
              type="button"
              className="button button-primary"
              onClick={() => setAddMemberOpen(true)}
              disabled={!activeOrganizationId}
            >
              <Icon name="person_add" size={16}  /> Thêm thành viên
            </button>
          </div>

          <div className="admin-toolbar">
            <div className="filter-tabs admin-filter-tabs" role="group" aria-label="Lọc trạng thái thành viên">
              {(
                [
                  { key: 'all', label: 'Tất cả' },
                  { key: 'ACTIVE', label: 'Đang hoạt động' },
                  { key: 'INVITED', label: 'Đã mời' },
                  { key: 'LOCKED', label: 'Đã khóa' },
                  { key: 'DISABLED', label: 'Vô hiệu hóa' },
                ] as { key: MemberFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={memberFilter === item.key}
                  className={memberFilter === item.key ? 'is-active' : ''}
                  onClick={() => setMemberFilter(item.key)}
                >
                  {item.label}
                  {item.key === 'all' && <span>{members.length}</span>}
                </button>
              ))}
            </div>

            <label className="inline-search admin-search">
              <Icon name="search" size={15}  />
              <input
                value={memberSearch}
                onChange={(event) => setMemberSearch(event.target.value)}
                placeholder="Tìm tên, email, vai trò..."
                aria-label="Tìm thành viên"
              />
            </label>
          </div>

          {loading ? (
            <p className="admin-loading">Đang tải thành viên...</p>
          ) : visibleMembers.length === 0 ? (
            <div className="empty-state admin-empty-inline">
              <div className="empty-icon">
                <Icon name="group" size={22}  />
              </div>
              <h3>Không tìm thấy thành viên phù hợp</h3>
              <p>Thử đổi từ khóa hoặc bộ lọc trạng thái, hoặc thêm thành viên mới vào tổ chức.</p>
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table admin-data-table">
                  <thead>
                    <tr>
                      <th>Thành viên</th>
                      <th>Vai trò</th>
                      <th>Trạng thái</th>
                      <th>Ngày tham gia</th>
                      <th aria-label="Thao tác" />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleMembers.map((member) => {
                      const isSelf = member.userId === user.id
                      const isBusy = busyUserId === member.userId
                      return (
                        <tr key={member.userId}>
                          <td>
                            <div className="admin-member-cell">
                              <Avatar name={member.fullName} size="sm" />
                              <div>
                                <strong>
                                  {member.fullName}
                                  {isSelf && <span className="admin-self-tag">Bạn</span>}
                                </strong>
                                <small>{member.email}</small>
                                {!member.accountEnabled && <small className="admin-account-warning">Tài khoản đăng nhập đã bị tắt ở cấp hệ thống</small>}
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="table-class">{roleLabel(member.role)}</span>
                          </td>
                          <td>
                            <Badge tone={memberStatusTone(member.status)} dot>
                              {memberStatusLabel(member.status)}
                            </Badge>
                          </td>
                          <td>{formatDate(member.joinedAt)}</td>
                          <td>
                            <div className="admin-row-actions">
                              {member.status === 'ACTIVE' ? (
                                <button
                                  type="button"
                                  className="table-action admin-action-danger"
                                  disabled={isBusy || isSelf}
                                  title={isSelf ? 'Bạn không thể tự khóa chính mình' : 'Khóa thành viên trong tổ chức'}
                                  onClick={() => setPendingStatus({ member, status: 'LOCKED' })}
                                >
                                  <Icon name="lock" size={14}  /> Khóa
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="table-action"
                                  disabled={isBusy}
                                  onClick={() => setPendingStatus({ member, status: 'ACTIVE' })}
                                >
                                  <Icon name="lock_open" size={14}  /> Kích hoạt
                                </button>
                              )}
                              {member.status !== 'DISABLED' && (
                                <button
                                  type="button"
                                  className="table-action admin-action-muted"
                                  disabled={isBusy || isSelf}
                                  title={isSelf ? 'Bạn không thể tự vô hiệu hóa chính mình' : 'Vô hiệu hóa trong tổ chức'}
                                  onClick={() => setPendingStatus({ member, status: 'DISABLED' })}
                                >
                                  <Icon name="block" size={14}  /> Vô hiệu hóa
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={safeMemberPage}
                totalPages={memberTotalPages}
                totalItems={filteredMembers.length}
                pageSize={PAGE_SIZE}
                onChange={setMemberPage}
                label="thành viên"
              />
            </>
          )}

          <p className="admin-footnote">
            Khóa hoặc vô hiệu hóa tại đây chỉ áp dụng trong tổ chức đã chọn; tài khoản vẫn có thể đăng
            nhập vào các tổ chức khác nếu còn là thành viên đang hoạt động.
          </p>
        </section>
      )}

      {tab === 'courses' && (
        <section className="panel admin-table-panel">
          <div className="admin-panel-head admin-table-head">
            <div>
              <h2>Khóa học của tổ chức</h2>
              <p>Tạo mới, lưu trữ hoặc khôi phục khóa học mà không xóa dữ liệu lịch sử.</p>
            </div>
            <button
              type="button"
              className="button button-primary"
              onClick={() => setCreateCourseOpen(true)}
              disabled={!activeOrganizationId}
            >
              <Icon name="add" size={16}  /> Tạo khóa học
            </button>
          </div>

          <div className="admin-toolbar">
            <div className="filter-tabs admin-filter-tabs" role="group" aria-label="Lọc trạng thái khóa học">
              {(
                [
                  { key: 'all', label: 'Tất cả' },
                  { key: 'ACTIVE', label: 'Đang hoạt động' },
                  { key: 'ARCHIVED', label: 'Đã lưu trữ' },
                ] as { key: CourseFilter; label: string }[]
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={courseFilter === item.key}
                  className={courseFilter === item.key ? 'is-active' : ''}
                  onClick={() => setCourseFilter(item.key)}
                >
                  {item.label}
                  {item.key === 'all' && <span>{courses.length}</span>}
                </button>
              ))}
            </div>

            <label className="inline-search admin-search">
              <Icon name="search" size={15}  />
              <input
                value={courseSearch}
                onChange={(event) => setCourseSearch(event.target.value)}
                placeholder="Tìm khóa học, môn, khối..."
                aria-label="Tìm khóa học"
              />
            </label>
          </div>

          {loading ? (
            <p className="admin-loading">Đang tải khóa học...</p>
          ) : filteredCourses.length === 0 ? (
            <div className="empty-state admin-empty-inline">
              <div className="empty-icon">
                <Icon name="menu_book" size={22}  />
              </div>
              <h3>Chưa có khóa học phù hợp</h3>
              <p>Tạo khóa học đầu tiên hoặc thử từ khóa và bộ lọc khác.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table admin-data-table">
                <thead>
                  <tr>
                    <th>Khóa học</th>
                    <th>Môn / Khối</th>
                    <th>Số lớp</th>
                    <th>Trạng thái</th>
                    <th aria-label="Thao tác" />
                  </tr>
                </thead>
                <tbody>
                  {filteredCourses.map((course) => {
                    const isBusy = busyCourseId === course.id
                    return (
                      <tr key={course.id}>
                        <td>
                          <div className="admin-class-cell">
                            <strong>{course.name}</strong>
                            <small>{course.description || 'Chưa có mô tả'}</small>
                          </div>
                        </td>
                        <td>
                          {course.subject}
                          {course.grade ? ` • ${course.grade}` : ''}
                        </td>
                        <td>{course.classCount} lớp</td>
                        <td>
                          <Badge tone={course.status === 'ACTIVE' ? 'open' : 'closed'} dot>
                            {course.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã lưu trữ'}
                          </Badge>
                        </td>
                        <td>
                          <div className="admin-row-actions">
                            {course.status === 'ACTIVE' ? (
                              <button
                                type="button"
                                className="table-action admin-action-muted"
                                disabled={isBusy}
                                onClick={() => void toggleCourseStatus(course)}
                              >
                                <Icon name="archive" size={14}  /> Lưu trữ
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="table-action"
                                disabled={isBusy}
                                onClick={() => void toggleCourseStatus(course)}
                              >
                                <Icon name="unarchive" size={14}  /> Khôi phục
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'settings' && (
        <section className="panel admin-table-panel">
          <div className="admin-panel-head admin-table-head">
            <div>
              <h2>Cài đặt tổ chức</h2>
              <p>
                Chính sách quyền riêng tư và vận hành của{' '}
                {selectedOrganization?.name ?? 'tổ chức đang chọn'} (SCR-05).
              </p>
            </div>
          </div>
          <form className="admin-settings-form" onSubmit={saveOrgSettings}>
            <label className="form-field">
              <span>Múi giờ</span>
              <input
                value={settingsTimezone}
                onChange={(event) => setSettingsTimezone(event.target.value)}
                placeholder="Asia/Ho_Chi_Minh"
              />
            </label>
            <label className="form-field">
              <span>Thời hạn lưu ghi hình (ngày)</span>
              <input
                type="number"
                min={1}
                max={3650}
                required
                value={settingsRetention}
                onChange={(event) => setSettingsRetention(event.target.value)}
              />
            </label>
            <label className="admin-setting-toggle">
              <input
                type="checkbox"
                checked={settingsAllowRecording}
                onChange={(event) => setSettingsAllowRecording(event.target.checked)}
              />
              <span>Cho phép ghi hình buổi học trong tổ chức</span>
            </label>
            <label className="admin-setting-toggle">
              <input
                type="checkbox"
                checked={settingsAllowAi}
                onChange={(event) => setSettingsAllowAi(event.target.checked)}
              />
              <span>Cho phép xử lý AI (tóm tắt buổi học, gợi ý chấm bài)</span>
            </label>
            <div className="modal-actions">
              <button type="submit" className="button button-primary" disabled={settingsBusy || !activeOrganizationId}>
                {settingsBusy ? 'Đang lưu...' : 'Lưu cài đặt'}
              </button>
            </div>
          </form>
        </section>
      )}

      {tab === 'consents' && (
        <section className="panel admin-table-panel">
          <div className="admin-panel-head admin-table-head">
            <div>
              <h2>Consent của tổ chức</h2>
              <p>
                Đồng thuận ghi hình và xử lý AI đã ghi nhận cho thành viên của{' '}
                {selectedOrganization?.name ?? 'tổ chức đang chọn'} (FR-ORG-10).
              </p>
            </div>
            <div className="admin-head-actions">
              <button
                type="button"
                className="button button-muted"
                onClick={() => void loadOrgConsents()}
                disabled={consentsLoading}
              >
                <Icon name="refresh" size={15}  /> Làm mới
              </button>
            </div>
          </div>

          <form className="org-consent-form" onSubmit={submitOrgConsent}>
            <label className="form-field">
              <span>Học sinh</span>
              <select
                value={consentSubjectId}
                onChange={(event) => setConsentSubjectId(event.target.value)}
                required
              >
                <option value="">Chọn học sinh…</option>
                {members
                  .filter((member) => member.role === 'STUDENT')
                  .map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {member.fullName} ({member.email})
                    </option>
                  ))}
              </select>
            </label>
            <label className="form-field">
              <span>Mục đích</span>
              <select
                value={consentPurpose}
                onChange={(event) => setConsentPurpose(event.target.value as 'RECORDING' | 'AI_SUMMARY')}
              >
                <option value="RECORDING">Ghi hình buổi học</option>
                <option value="AI_SUMMARY">Tóm tắt AI</option>
              </select>
            </label>
            <label className="form-field">
              <span>Người đồng thuận</span>
              <select
                value={consentGivenBy}
                onChange={(event) => setConsentGivenBy(event.target.value as 'SELF' | 'GUARDIAN')}
              >
                <option value="GUARDIAN">Người giám hộ</option>
                <option value="SELF">Chính học sinh</option>
              </select>
            </label>
            {consentGivenBy === 'GUARDIAN' && (
              <>
                <label className="form-field">
                  <span>Tên người giám hộ</span>
                  <input
                    value={consentGuardianName}
                    onChange={(event) => setConsentGuardianName(event.target.value)}
                    placeholder="Họ tên cha/mẹ/người giám hộ"
                  />
                </label>
                <label className="form-field">
                  <span>Quan hệ với học sinh</span>
                  <input
                    value={consentGuardianRelation}
                    onChange={(event) => setConsentGuardianRelation(event.target.value)}
                    placeholder="Cha/Mẹ/Người giám hộ"
                  />
                </label>
                <label className="form-field">
                  <span>Liên hệ người giám hộ</span>
                  <input
                    value={consentGuardianContact}
                    onChange={(event) => setConsentGuardianContact(event.target.value)}
                    placeholder="Email hoặc số điện thoại minh chứng"
                  />
                </label>
                <label className="admin-setting-toggle">
                  <input
                    type="checkbox"
                    checked={consentChildAssent}
                    onChange={(event) => setConsentChildAssent(event.target.checked)}
                  />
                  <span>Học sinh (7–&lt;16 tuổi) đồng thuận cùng người giám hộ</span>
                </label>
              </>
            )}
            <div className="modal-actions">
              <button type="submit" className="button button-primary" disabled={consentBusy || !activeOrganizationId}>
                {consentBusy ? 'Đang ghi nhận...' : 'Ghi nhận đồng thuận'}
              </button>
            </div>
          </form>

          {consentsLoading ? (
            <p className="admin-loading">Đang tải danh sách Consent...</p>
          ) : orgConsents.length === 0 ? (
            <div className="empty-state admin-empty-inline">
              <div className="empty-icon">
                <Icon name="verified_user" size={22}  />
              </div>
              <h3>Chưa có đồng thuận nào trong tổ chức</h3>
              <p>Ghi nhận đồng thuận bằng biểu mẫu phía trên hoặc khi học sinh tự đồng thuận.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table admin-data-table">
                <thead>
                  <tr>
                    <th>Chủ thể</th>
                    <th>Mục đích</th>
                    <th>Người đồng thuận</th>
                    <th>Trạng thái</th>
                    <th>Thời điểm</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {orgConsents.map((consent) => {
                    const subject = members.find((member) => member.userId === consent.userId)
                    const granted = consent.status ? consent.status === 'VALID' : consent.granted
                    return (
                      <tr key={consent.id}>
                        <td>
                          <div className="admin-member-cell">
                            <Avatar name={subject?.fullName ?? 'Học sinh'} size="sm" />
                            <strong>{subject?.fullName ?? `Người dùng #${consent.userId}`}</strong>
                          </div>
                        </td>
                        <td>{consent.purpose === 'AI_SUMMARY' ? 'Tóm tắt AI' : consent.purpose}</td>
                        <td>
                          {consent.givenBy === 'GUARDIAN'
                            ? `Giám hộ: ${consent.guardianName ?? '—'}${consent.guardianRelation ? ` (${consent.guardianRelation})` : ''}`
                            : 'Chính chủ thể'}
                        </td>
                        <td>
                          <Badge tone={granted ? 'open' : 'closed'} dot>
                            {granted ? 'VALID' : 'WITHDRAWN'}
                          </Badge>
                        </td>
                        <td>{formatDateTime(consent.decidedAt)}</td>
                        <td>
                          {granted && (
                            <button
                              type="button"
                              className="button button-muted button-small"
                              disabled={revokingConsentId === consent.id}
                              onClick={() => void revokeOrgConsent(consent)}
                            >
                              {revokingConsentId === consent.id ? 'Đang thu hồi...' : 'Thu hồi'}
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'audit' && (
        <section className="panel admin-table-panel">
          <div className="admin-panel-head admin-table-head">
            <div>
              <h2>Nhật ký kiểm toán</h2>
              <p>
                {filteredAuditLogs.length} bản ghi đang hiển thị. API hiện trả tối đa 100 bản ghi mới
                nhất mỗi lần tải.
              </p>
            </div>
            <div className="admin-head-actions">
              <button
                type="button"
                className="button button-muted"
                onClick={exportAuditCsv}
                disabled={filteredAuditLogs.length === 0}
              >
                <Icon name="download" size={16}  /> Xuất CSV
              </button>
              <button
                type="button"
                className="button button-muted"
                onClick={() => void loadAuditLogs()}
                disabled={auditLoading}
              >
                <Icon name="refresh" size={15}  /> Làm mới
              </button>
            </div>
          </div>

          <div className="admin-toolbar">
            <span className="admin-toolbar-note">
              Lọc theo người thực hiện, hành động, đối tượng hoặc chi tiết.
            </span>
            <label className="inline-search admin-search">
              <Icon name="search" size={15}  />
              <input
                value={auditSearch}
                onChange={(event) => setAuditSearch(event.target.value)}
                placeholder="Tìm trong nhật ký..."
                aria-label="Tìm nhật ký"
              />
            </label>
          </div>

          {auditLoading ? (
            <p className="admin-loading">Đang tải nhật ký hệ thống...</p>
          ) : visibleAuditLogs.length === 0 ? (
            <div className="empty-state admin-empty-inline">
              <div className="empty-icon">
                <Icon name="monitoring" size={22}  />
              </div>
              <h3>Không có nhật ký phù hợp</h3>
              <p>Thử từ khóa khác hoặc làm mới để tải các bản ghi mới nhất.</p>
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table admin-data-table">
                  <thead>
                    <tr>
                      <th>Người thực hiện</th>
                      <th>Hành động</th>
                      <th>Đối tượng</th>
                      <th>Chi tiết</th>
                      <th>Thời điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleAuditLogs.map((log) => (
                      <tr key={log.id}>
                        <td>
                          <div className="admin-member-cell">
                            <Avatar name={log.actorName ?? 'Hệ thống'} size="sm" />
                            <strong>{log.actorName ?? 'Hệ thống'}</strong>
                          </div>
                        </td>
                        <td>
                          <code className="admin-code">{log.action}</code>
                        </td>
                        <td>
                          {log.entityType}
                          {log.entityId != null && <span className="admin-entity-id"> #{log.entityId}</span>}
                        </td>
                        <td className="admin-audit-details">{log.details ?? '—'}</td>
                        <td>{formatDateTime(log.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={safeAuditPage}
                totalPages={auditTotalPages}
                totalItems={filteredAuditLogs.length}
                pageSize={PAGE_SIZE}
                onChange={setAuditPage}
                label="bản ghi"
              />
            </>
          )}
        </section>
      )}

      <AddMemberModal
        open={addMemberOpen}
        organizationName={selectedOrganization?.name ?? 'Tổ chức'}
        busy={busy}
        onClose={() => setAddMemberOpen(false)}
        onSubmit={handleAddMember}
      />

      <CreateCourseModal
        open={createCourseOpen}
        organizationName={selectedOrganization?.name ?? 'Tổ chức'}
        busy={busy}
        onClose={() => setCreateCourseOpen(false)}
        onSubmit={handleCreateCourse}
      />

      <StatusConfirmModal
        pending={pendingStatus}
        busy={busy}
        onClose={() => setPendingStatus(null)}
        onConfirm={confirmMemberStatus}
      />

      <ClassAttendanceReportModal
        classItem={reportClass}
        onClose={() => setReportClass(null)}
        onNotify={onNotify}
      />
    </div>
  )
}
