import { buildAuthenticatedFileUrl } from '../api/client'
import { Icon } from './Icon'
import type { AuthUser, Page, UserRole } from '../types'
import { Avatar, Progress } from './ui'

type NavItem = {
  page: Page
  label: string
  icon: string
}

const roleLabels: Record<UserRole, string> = {
  ADMIN: 'Quản trị viên',
  TEACHER: 'Giáo viên',
  ASSISTANT: 'Trợ giảng',
  STUDENT: 'Học sinh',
  PARENT: 'Phụ huynh',
}

export function Sidebar({
  page,
  open,
  user,
  canManageOrganization = false,
  organizationName,
  classCount,
  fileCount,
  assignmentCount,
  messageUnread,
  avgProgress,
  weekCompleted,
  weekTotal,
  onNavigate,
  onCreate,
  onOpenAccount,
  onOpenHelp,
  onLogout,
  onClose,
}: {
  page: Page
  open: boolean
  user: AuthUser
  canManageOrganization?: boolean
  organizationName: string
  classCount: number
  fileCount: number
  assignmentCount: number
  messageUnread: number
  avgProgress: number
  weekCompleted: number
  weekTotal: number
  onNavigate: (page: Page) => void
  onCreate: () => void
  onOpenAccount: () => void
  onOpenHelp: () => void
  onNotify?: (message: string) => void
  onLogout: () => void
  onClose: () => void
}) {
  const navigate = (next: Page) => {
    onNavigate(next)
    onClose()
  }

  const isAdmin = user.role === 'ADMIN'
  const isParent = user.role === 'PARENT'
  const isStudent = user.role === 'STUDENT' || isParent
  const isTeacher = !isAdmin && !isStudent
  const roleLabel = roleLabels[user.role] ?? 'Thành viên'

  const brandSubtitle = isAdmin
    ? 'Cổng Quản trị'
    : isParent
      ? 'Cổng Phụ huynh'
      : isStudent
        ? 'Góc học tập'
        : 'Không gian giảng dạy'

  const primaryGroupLabel = isAdmin
    ? 'Điều hành tổ chức'
    : isParent
      ? 'Theo dõi học tập'
      : isStudent
        ? 'Học tập'
        : 'Giảng dạy'

  const primaryItems: NavItem[] = isAdmin
    ? [
        { page: 'admin', label: 'Tổng quan quản trị', icon: 'verified_user' },
        { page: 'dashboard', label: 'Giám sát nhanh', icon: 'dashboard' },
        { page: 'classes', label: 'Lớp học toàn trường', icon: 'group' },
        { page: 'schedule', label: 'Lịch toàn trường', icon: 'calendar_month' },
        { page: 'assignments', label: 'Bài tập toàn trường', icon: 'assignment_turned_in' },
        { page: 'exams', label: 'Thi trực tuyến', icon: 'quiz' },
      ]
    : isStudent
      ? [
          { page: 'dashboard', label: isParent ? 'Tổng quan của con' : 'Góc học tập', icon: 'home' },
          { page: 'schedule', label: 'Thời khóa biểu', icon: 'calendar_month' },
          { page: 'classes', label: isParent ? 'Lớp học của con' : 'Lớp của tôi', icon: 'group' },
          {
            page: 'assignments',
            label: isParent ? 'Bài tập & Điểm số' : 'Bài tập của tôi',
            icon: 'assignment_turned_in',
          },
          { page: 'exams', label: 'Thi trực tuyến', icon: 'quiz' },
        ]
      : [
          { page: 'dashboard', label: 'Tổng quan dạy học', icon: 'home' },
          { page: 'schedule', label: 'Lịch dạy', icon: 'calendar_month' },
          { page: 'classes', label: 'Lớp đang dạy', icon: 'group' },
          { page: 'assignments', label: 'Bài tập & Chấm điểm', icon: 'assignment_turned_in' },
          { page: 'exams', label: 'Thi trực tuyến', icon: 'quiz' },
        ]

  const secondaryGroupLabel = isAdmin
    ? 'Học liệu & Liên lạc'
    : isStudent
      ? 'Tài liệu & Trao đổi'
      : 'Tài nguyên'

  const resourceItems: NavItem[] = [
    {
      page: 'library',
      label: isAdmin ? 'Kho học liệu' : isStudent ? 'Tài liệu học tập' : 'Kho giảng dạy',
      icon: 'folder_open',
    },
    { page: 'messages', label: 'Tin nhắn', icon: 'chat_bubble' },
  ]

  const workspaceInitials = organizationName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  const avatarSrc =
    user.avatarUrl || user.avatarKey
      ? buildAuthenticatedFileUrl(user.avatarUrl || user.avatarKey || '')
      : ''

  const badgeFor = (target: Page) => {
    if (target === 'classes') return classCount > 0 ? String(classCount) : undefined
    if (target === 'assignments') return assignmentCount > 0 ? String(assignmentCount) : undefined
    if (target === 'messages') return messageUnread > 0 ? String(messageUnread) : undefined
    if (target === 'admin') return 'Admin'
    return undefined
  }

  return (
    <>
      <div
        className={`sidebar-scrim ${open ? 'is-visible' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-top">
          <button
            type="button"
            className="brand"
            onClick={() => navigate(isAdmin ? 'admin' : 'dashboard')}
            aria-label={`EduRoom - ${brandSubtitle}`}
          >
            <span className="brand-mark">
              {isAdmin ? (
                <Icon name="verified_user" size={21}  />
              ) : (
                <Icon name="school" size={21}  />
              )}
            </span>
            <span className="brand-copy">
              <strong>EduRoom</strong>
              <small>{brandSubtitle}</small>
            </span>
          </button>
          <button type="button" className="sidebar-close" onClick={onClose} aria-label="Đóng menu">
            <Icon name="close" size={18}  />
          </button>
        </div>

        <div className="workspace-pill">
          <span className="workspace-avatar">{workspaceInitials || 'ER'}</span>
          <span>
            <small>
              {isAdmin
                ? 'Tổ chức đang quản trị'
                : isStudent
                  ? 'Trường / Trung tâm'
                  : 'Không gian của'}
            </small>
            <strong>{organizationName}</strong>
          </span>
        </div>

        {isTeacher && (
          <button
            type="button"
            className="sidebar-create"
            onClick={() => {
              onCreate()
              onClose()
            }}
          >
            <Icon name="add" size={17}  />
            <span>Tạo lớp học mới</span>
          </button>
        )}

        {isAdmin && (
          <div className="sidebar-org-status">
            <div className="sidebar-org-status-head">
              <Icon name="domain" size={15}  />
              <span>Trạng thái tổ chức</span>
              <em>Hoạt động</em>
            </div>
            <div className="sidebar-org-status-meta">
              <span>{classCount} lớp học</span>
              <span>•</span>
              <span>{fileCount} học liệu</span>
            </div>
          </div>
        )}

        <nav className="sidebar-nav" aria-label="Điều hướng chính">
          <div className="nav-group">
            <span className="nav-label">{primaryGroupLabel}</span>
            {primaryItems.map((item) => (
              <button
                type="button"
                key={item.page}
                className={`nav-item ${page === item.page ? 'is-active' : ''}`}
                onClick={() => navigate(item.page)}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
                {badgeFor(item.page) && <em>{badgeFor(item.page)}</em>}
              </button>
            ))}
          </div>

          <div className="nav-group">
            <span className="nav-label">{secondaryGroupLabel}</span>
            {resourceItems.map((item) => (
              <button
                type="button"
                key={item.page}
                className={`nav-item ${page === item.page ? 'is-active' : ''}`}
                onClick={() => navigate(item.page)}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
                {badgeFor(item.page) && <em>{badgeFor(item.page)}</em>}
              </button>
            ))}
          </div>

          <div className="nav-group">
            <span className="nav-label">Hệ thống</span>
            {canManageOrganization && !isAdmin && (
              <button
                type="button"
                className={`nav-item ${page === 'admin' ? 'is-active' : ''}`}
                onClick={() => navigate('admin')}
              >
                <Icon name="verified_user" size={18} />
                <span>Quản trị tổ chức</span>
              </button>
            )}
            <button
              type="button"
              className="nav-item"
              onClick={() => {
                onOpenAccount()
                onClose()
              }}
            >
              <Icon name="settings" size={18}  />
              <span>Tài khoản &amp; Bảo mật</span>
            </button>
            <button
              type="button"
              className="nav-item"
              onClick={() => {
                onOpenHelp()
                onClose()
              }}
            >
              <Icon name="help" size={18}  />
              <span>Trợ giúp</span>
            </button>
          </div>
        </nav>

        <div className="sidebar-bottom">
          {isStudent ? (
            <div className="storage-card student-progress-card">
              <div className="storage-card-head">
                <span className="storage-icon">
                  <Icon name="emoji_events" size={16}  />
                </span>
                <span>
                  <small>Tiến độ học tập</small>
                  <strong>{avgProgress}% hoàn thành</strong>
                </span>
                <Icon name="auto_awesome" size={16} className="storage-spark"  />
              </div>
              <Progress value={avgProgress} color="var(--success)" />
              <div className="student-progress-foot">
                <span>Tuần này: {weekCompleted}/{weekTotal} buổi</span>
              </div>
            </div>
          ) : isTeacher ? (
            <div className="storage-card">
              <div className="storage-card-head">
                <span className="storage-icon">
                  <Icon name="storage" size={16}  />
                </span>
                <span>
                  <small>Kho tài liệu giảng dạy</small>
                  <strong>{fileCount} tài liệu</strong>
                </span>
                <Icon name="auto_awesome" size={16} className="storage-spark"  />
              </div>
              <div className="student-progress-foot">
                <span>{classCount} lớp đang hoạt động</span>
              </div>
            </div>
          ) : (
            <div className="storage-card admin-org-card">
              <div className="storage-card-head">
                <span className="storage-icon">
                  <Icon name="verified_user" size={16}  />
                </span>
                <span>
                  <small>Quản trị hệ thống</small>
                  <strong>{organizationName}</strong>
                </span>
              </div>
              <button
                type="button"
                className="storage-upgrade"
                onClick={() => navigate('admin')}
              >
                Mở Trung tâm điều hành
              </button>
            </div>
          )}

          <div className="profile-row">
            {avatarSrc ? (
              <span className="avatar avatar-md avatar-has-img">
                <img src={avatarSrc} alt={user.fullName} />
                <span className="avatar-online" />
              </span>
            ) : (
              <Avatar name={user.fullName} size="md" online />
            )}
            <span className="profile-copy">
              <strong>{user.fullName}</strong>
              <small>{roleLabel}</small>
            </span>
            <button
              type="button"
              className="profile-more"
              aria-label="Đăng xuất"
              title="Đăng xuất"
              onClick={onLogout}
            >
              <Icon name="logout" size={16}  />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
