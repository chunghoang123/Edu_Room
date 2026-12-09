import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  FolderOpen,
  GraduationCap,
  HardDrive,
  Home,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import type { Page } from '../types'
import { Avatar, Progress } from './ui'

type NavItem = {
  page: Page
  label: string
  icon: LucideIcon
  badge?: string
}

const spaceItems: NavItem[] = [
  { page: 'dashboard', label: 'Tổng quan', icon: Home },
  { page: 'schedule', label: 'Lịch dạy', icon: CalendarDays },
  { page: 'classes', label: 'Lớp học', icon: Users },
  { page: 'assignments', label: 'Bài tập', icon: ClipboardCheck },
]

const resourceItems: NavItem[] = [
  { page: 'library', label: 'Kho tài liệu', icon: FolderOpen },
  { page: 'messages', label: 'Tin nhắn', icon: MessageSquare },
]

export function Sidebar({
  page,
  open,
  classCount,
  assignmentCount,
  messageUnread,
  onNavigate,
  onCreate,
  onNotify,
  onClose,
}: {
  page: Page
  open: boolean
  classCount: number
  assignmentCount: number
  messageUnread: number
  onNavigate: (page: Page) => void
  onCreate: () => void
  onNotify: (message: string) => void
  onClose: () => void
}) {
  const navigate = (next: Page) => {
    onNavigate(next)
    onClose()
  }

  const badgeFor = (target: Page) => {
    if (target === 'classes') return String(classCount)
    if (target === 'assignments') return String(assignmentCount)
    if (target === 'messages') return String(messageUnread)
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
          <button type="button" className="brand" onClick={() => navigate('dashboard')} aria-label="EduRoom - Tổng quan">
            <span className="brand-mark">
              <GraduationCap size={21} strokeWidth={2.1} />
            </span>
            <span className="brand-copy">
              <strong>EduRoom</strong>
              <small>Learning workspace</small>
            </span>
          </button>
          <button type="button" className="sidebar-close" onClick={onClose} aria-label="Đóng menu">
            <X size={18} />
          </button>
        </div>

        <div className="workspace-pill">
          <span className="workspace-avatar">TH</span>
          <span>
            <small>Không gian của</small>
            <strong>Trường THPT Nguyễn Du</strong>
          </span>
          <ChevronRight size={15} />
        </div>

        <button type="button" className="sidebar-create" onClick={onCreate}>
          <Plus size={17} />
          <span>Tạo lớp học mới</span>
        </button>

        <nav className="sidebar-nav" aria-label="Điều hướng chính">
          <div className="nav-group">
            <span className="nav-label">Không gian</span>
            {spaceItems.map((item) => (
              <button
                type="button"
                key={item.page}
                className={`nav-item ${page === item.page ? 'is-active' : ''}`}
                onClick={() => navigate(item.page)}
              >
                <item.icon size={18} strokeWidth={1.9} />
                <span>{item.label}</span>
                {badgeFor(item.page) && <em>{badgeFor(item.page)}</em>}
              </button>
            ))}
          </div>

          <div className="nav-group">
            <span className="nav-label">Thư viện</span>
            {resourceItems.map((item) => (
              <button
                type="button"
                key={item.page}
                className={`nav-item ${page === item.page ? 'is-active' : ''}`}
                onClick={() => navigate(item.page)}
              >
                <item.icon size={18} strokeWidth={1.9} />
                <span>{item.label}</span>
                {badgeFor(item.page) && <em>{badgeFor(item.page)}</em>}
              </button>
            ))}
          </div>

          <div className="nav-group">
            <span className="nav-label">Hệ thống</span>
            <button type="button" className="nav-item" onClick={() => onNotify('Trang Cài đặt sẽ được hoàn thiện ở bước tiếp theo.')}>
              <Settings size={18} strokeWidth={1.9} />
              <span>Cài đặt</span>
            </button>
            <button type="button" className="nav-item" onClick={() => onNotify('Trung tâm trợ giúp đang được chuẩn bị.')}>
              <CircleHelp size={18} strokeWidth={1.9} />
              <span>Trợ giúp</span>
            </button>
          </div>
        </nav>

        <div className="sidebar-bottom">
          <div className="storage-card">
            <div className="storage-card-head">
              <span className="storage-icon">
                <HardDrive size={16} />
              </span>
              <span>
                <small>Dung lượng lớp học</small>
                <strong>3.2 / 10 GB</strong>
              </span>
              <Sparkles size={16} className="storage-spark" />
            </div>
            <Progress value={32} color="#c9f26b" />
            <button type="button" className="storage-upgrade" onClick={() => onNotify('Gói lưu trữ sẽ được nâng cấp khi nối thanh toán.')}>
              <Plus size={14} /> Nâng cấp gói
            </button>
          </div>

          <div className="profile-row">
            <Avatar name="Hoàng Văn Chung" size="md" online />
            <span className="profile-copy">
              <strong>Hoàng Văn Chung</strong>
              <small>Giáo viên</small>
            </span>
            <button type="button" className="profile-more" aria-label="Mở menu tài khoản" onClick={() => onNotify('Menu tài khoản sẽ được hoàn thiện ở bước tiếp theo.')}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
