import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Bell,
  BellRing,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  Video,
  X,
  Zap,
} from 'lucide-react'
import {
  ApiError,
  changePassword,
  fetchMyConsents,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  submitConsent,
} from '../api/client'
import { useDialogFocus } from '../hooks/useDialogFocus'
import type { AuthUser, NotificationItem, Page, ScheduleItem, UserRole } from '../types'
import { Avatar, IconButton } from './ui'

const roleLabels: Record<UserRole, string> = {
  ADMIN: 'Quản trị viên',
  TEACHER: 'Giáo viên',
  ASSISTANT: 'Trợ giảng',
  STUDENT: 'Học sinh',
  PARENT: 'Phụ huynh',
}

export function Topbar({
  page,
  search,
  user,
  nextSession,
  unreadCount,
  accountOpen,
  onOpenAccount,
  onCloseAccount,
  onSearch,
  onMenu,
  onNotify,
  onJoinClass,
  onOpenMessages,
  onLogout,
}: {
  page: Page
  search: string
  user: AuthUser
  nextSession: ScheduleItem | null
  unreadCount: number
  accountOpen: boolean
  onOpenAccount: () => void
  onCloseAccount: () => void
  onSearch: (value: string) => void
  onMenu: () => void
  onNotify: (message: string) => void
  onJoinClass: () => void
  onOpenMessages: () => void
  onLogout: () => void
}) {
  const searchRef = useRef<HTMLInputElement>(null)
  const notifWrapRef = useRef<HTMLDivElement>(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [notifUnread, setNotifUnread] = useState(0)
  const isAdmin = user.role === 'ADMIN'
  const isStudent = user.role === 'STUDENT' || user.role === 'PARENT'
  const roleLabel = roleLabels[user.role] ?? 'Thành viên'

  const roleBadgeText = isAdmin
    ? 'Cổng Quản trị'
    : isStudent
      ? 'Góc học tập'
      : 'Không gian giảng dạy'

  const pageLabels: Record<Page, string> = {
    admin: 'Trung tâm điều hành',
    dashboard: isAdmin ? 'Giám sát nhanh' : isStudent ? 'Góc học tập' : 'Tổng quan dạy học',
    schedule: isAdmin ? 'Lịch toàn trường' : isStudent ? 'Thời khóa biểu' : 'Lịch dạy',
    classes: isAdmin ? 'Lớp học toàn trường' : isStudent ? 'Lớp của tôi' : 'Lớp đang dạy',
    assignments: isStudent ? 'Bài tập của tôi' : 'Bài tập & Chấm điểm',
    library: isStudent ? 'Tài liệu học tập' : 'Kho tài liệu',
    messages: 'Tin nhắn',
  }

  // Pressing "/" focuses the global search, matching the kbd hint in the field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Số thông báo chưa đọc cho badge chuông thông báo (FR-ACA-11).
  useEffect(() => {
    let cancelled = false
    fetchUnreadNotificationCount()
      .then((count) => {
        if (!cancelled) setNotifUnread(count)
      })
      .catch(() => {
        // Giữ badge hiện tại khi backend chưa sẵn sàng.
      })
    return () => {
      cancelled = true
    }
  }, [user.id])

  // Đóng panel thông báo khi bấm ra ngoài hoặc nhấn Escape.
  useEffect(() => {
    if (!notifOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(event.target as Node)) {
        setNotifOpen(false)
      }
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotifOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onEscape)
    }
  }, [notifOpen])

  const toggleNotifications = async () => {
    const next = !notifOpen
    setNotifOpen(next)
    if (!next) return
    try {
      const [list, count] = await Promise.all([fetchNotifications(), fetchUnreadNotificationCount()])
      setNotifications(list)
      setNotifUnread(count)
    } catch {
      onNotify('Không tải được thông báo.')
    }
  }

  const handleNotificationClick = async (item: NotificationItem) => {
    if (item.read) return
    try {
      const updated = await markNotificationRead(item.id)
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? updated : n)))
      setNotifUnread((prev) => Math.max(0, prev - 1))
    } catch {
      onNotify('Không đánh dấu được thông báo.')
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      setNotifUnread(0)
    } catch {
      onNotify('Không đánh dấu được thông báo.')
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="mobile-menu" onClick={onMenu} aria-label="Mở menu">
            <Menu size={20} />
          </button>
          <span className="role-space-badge">{roleBadgeText}</span>
          <div className="breadcrumb">
            <span className="breadcrumb-slash">/</span>
            <strong>{pageLabels[page]}</strong>
          </div>
        </div>

        <div className="topbar-right">
          <label className="topbar-search">
            <Search size={16} />
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={
                isStudent
                  ? 'Tìm lớp học, bài tập, tài liệu...'
                  : 'Tìm lớp, học sinh, tài liệu...'
              }
              aria-label="Tìm kiếm"
            />
            <kbd>/</kbd>
          </label>

          {nextSession && !isAdmin && (
            <button type="button" className="next-class-pill" onClick={onJoinClass}>
              <span className="next-class-icon">
                <Zap size={13} fill="currentColor" />
              </span>
              <span>{nextSession.className}</span>
              <span className="next-class-count">
                {nextSession.status === 'live' ? 'LIVE' : nextSession.start}
              </span>
            </button>
          )}

          <IconButton
            label="Tin nhắn chưa đọc"
            onClick={() => {
              if (unreadCount > 0) {
                onOpenMessages()
              } else {
                onNotify('Hiện không có tin nhắn chưa đọc.')
              }
            }}
          >
            <Bell size={19} />
            {unreadCount > 0 && <span className="notification-dot" />}
          </IconButton>

          <div className="topbar-notification-wrap" ref={notifWrapRef}>
            <IconButton label="Thông báo" onClick={() => void toggleNotifications()}>
              <BellRing size={19} />
              {notifUnread > 0 && (
                <span className="notification-count">{notifUnread > 99 ? '99+' : notifUnread}</span>
              )}
            </IconButton>
            {notifOpen && (
              <div className="notification-panel" role="dialog" aria-label="Thông báo">
                <div className="notification-panel-head">
                  <strong>Thông báo</strong>
                  {notifUnread > 0 && (
                    <button type="button" onClick={() => void handleMarkAllRead()}>
                      Đánh dấu tất cả đã đọc
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="notification-empty">Chưa có thông báo nào.</p>
                ) : (
                  notifications.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={item.read ? 'notification-item' : 'notification-item is-unread'}
                      onClick={() => void handleNotificationClick(item)}
                    >
                      <span className="notification-item-title">{item.title}</span>
                      {item.body && <span className="notification-item-body">{item.body}</span>}
                      <span className="notification-item-time">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <IconButton label="Đăng xuất" onClick={onLogout}>
            <LogOut size={18} />
          </IconButton>

          <button type="button" className="topbar-profile" onClick={onOpenAccount}>
            <Avatar name={user.fullName} size="sm" online />
            <span className="topbar-profile-copy">
              <strong>{user.fullName}</strong>
              <small>{roleLabel}</small>
            </span>
            <ChevronDown size={14} />
          </button>
        </div>
      </header>

      <AccountModal
        open={accountOpen}
        user={user}
        roleLabel={roleLabel}
        onClose={onCloseAccount}
        onNotify={onNotify}
      />
    </>
  )
}

function AccountModal({
  open,
  user,
  roleLabel,
  onClose,
  onNotify,
}: {
  open: boolean
  user: AuthUser
  roleLabel: string
  onClose: () => void
  onNotify: (message: string) => void
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const [recordingConsent, setRecordingConsent] = useState(false)
  const [consentUpdatedAt, setConsentUpdatedAt] = useState<string | null>(null)
  const [loadingConsent, setLoadingConsent] = useState(false)
  const [savingConsent, setSavingConsent] = useState(false)

  const dialogRef = useDialogFocus(open, onClose)

  useEffect(() => {
    if (!open) return
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPasswordError(null)
    let cancelled = false
    setLoadingConsent(true)
    fetchMyConsents()
      .then((list) => {
        if (cancelled) return
        const globalRecording = list.find(
          (item) => item.purpose === 'RECORDING' && item.sessionId === null,
        )
        const latestRecording =
          globalRecording ?? list.find((item) => item.purpose === 'RECORDING')
        setRecordingConsent(Boolean(latestRecording?.granted))
        setConsentUpdatedAt(latestRecording?.decidedAt ?? null)
      })
      .catch(() => {
        // Ignore if consents haven't been created yet
      })
      .finally(() => {
        if (!cancelled) setLoadingConsent(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  if (!open) return null

  const handlePasswordSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setPasswordError(null)
    if (newPassword.length < 6) {
      setPasswordError('Mật khẩu mới cần tối thiểu 6 ký tự.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Mật khẩu xác nhận không khớp.')
      return
    }
    setSavingPassword(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      onNotify('Đổi mật khẩu thành công.')
    } catch (error) {
      setPasswordError(error instanceof ApiError ? error.message : 'Không đổi được mật khẩu.')
    } finally {
      setSavingPassword(false)
    }
  }

  const handleToggleConsent = async () => {
    if (savingConsent) return
    const nextGranted = !recordingConsent
    setSavingConsent(true)
    try {
      const saved = await submitConsent({
        sessionId: null,
        purpose: 'RECORDING',
        granted: nextGranted,
      })
      setRecordingConsent(saved.granted)
      setConsentUpdatedAt(saved.decidedAt)
      onNotify(
        saved.granted
          ? 'Đã bật đồng thuận ghi hình buổi học (BR-10).'
          : 'Đã thu hồi đồng thuận ghi hình buổi học.',
      )
    } catch (error) {
      onNotify(error instanceof ApiError ? error.message : 'Không cập nhật được đồng thuận.')
    } finally {
      setSavingConsent(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card account-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <ShieldCheck size={13} /> Tài khoản &amp; Quyền riêng tư
            </span>
            <h2 id="account-modal-title">{user.fullName}</h2>
            <p>
              {user.email} • {roleLabel}
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <section className="account-section">
          <div className="account-section-head">
            <span className="account-section-icon">
              <Video size={16} />
            </span>
            <div>
              <strong>Đồng thuận ghi hình buổi học (BR-10)</strong>
              <p>
                Giáo viên chỉ có thể bật ghi hình khi tất cả học sinh tham gia đã đồng ý.
                {consentUpdatedAt ? ` Cập nhật: ${consentUpdatedAt}.` : ''}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={recordingConsent}
              className={`consent-switch ${recordingConsent ? 'is-on' : ''}`}
              disabled={loadingConsent || savingConsent}
              onClick={handleToggleConsent}
            >
              <span />
            </button>
          </div>
        </section>

        <form className="account-section" onSubmit={handlePasswordSubmit}>
          <div className="account-section-title">
            <KeyRound size={15} />
            <strong>Đổi mật khẩu</strong>
          </div>

          {passwordError && (
            <div className="auth-alert auth-alert-error" role="alert">
              {passwordError}
            </div>
          )}

          <label className="form-field">
            <span>Mật khẩu hiện tại</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              required
              disabled={savingPassword}
            />
          </label>

          <div className="form-row">
            <label className="form-field">
              <span>Mật khẩu mới</span>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                minLength={6}
                required
                disabled={savingPassword}
              />
            </label>
            <label className="form-field">
              <span>Xác nhận mật khẩu mới</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                minLength={6}
                required
                disabled={savingPassword}
              />
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="button button-muted" onClick={onClose}>
              Đóng
            </button>
            <button
              type="submit"
              className="button button-primary"
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
            >
              {savingPassword ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
