import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Icon } from './Icon'
import {
  ApiError,
  buildAuthenticatedFileUrl,
  changePassword,
  createParentLink,
  fetchMyConsents,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  submitConsent,
  updateMyProfile,
  uploadMultipartFile,
} from '../api/client'
import { useDialogFocus } from '../hooks/useDialogFocus'
import type {
  AuthUser,
  ConsentItem,
  NotificationItem,
  Page,
  ParentLinkItem,
  ScheduleItem,
  UserRole,
} from '../types'
import { Avatar, IconButton } from './ui'

const TODAY_ISO = new Date().toISOString().slice(0, 10)
const NOTIFICATION_POLL_MS = 20_000

const roleLabels: Record<UserRole, string> = {
  ADMIN: 'Quản trị viên',
  TEACHER: 'Giáo viên',
  ASSISTANT: 'Trợ giảng',
  STUDENT: 'Học sinh',
  PARENT: 'Phụ huynh',
}

type AccountTab = 'profile' | 'consent' | 'children' | 'security'
type ConsentPurpose = 'RECORDING' | 'AI_PROCESSING'

function computeAgeYears(dobIso: string | null | undefined): number | null {
  if (!dobIso) return null
  const parts = dobIso.slice(0, 10).split('-').map(Number)
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null
  const [year, month, day] = parts
  const now = new Date()
  let age = now.getFullYear() - year
  const monthDiff = now.getMonth() + 1 - month
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) {
    age -= 1
  }
  return age >= 0 && age < 130 ? age : null
}

function resolveNotificationPage(entityType: string | null): Page | null {
  if (!entityType) return null
  switch (entityType.trim().toUpperCase()) {
    case 'CLASS':
    case 'COURSE':
    case 'ENROLLMENT':
      return 'classes'
    case 'SESSION':
    case 'ATTENDANCE':
      return 'schedule'
    case 'ASSIGNMENT':
    case 'SUBMISSION':
      return 'assignments'
    case 'EXAM':
    case 'EXAM_ATTEMPT':
    case 'QUESTION':
      return 'exams'
    case 'MATERIAL':
    case 'FILE':
      return 'library'
    case 'CONVERSATION':
    case 'MESSAGE':
      return 'messages'
    default:
      return null
  }
}

function isLinkVerified(status: string | undefined): boolean {
  const normalized = (status ?? '').toUpperCase()
  return normalized === 'ACTIVE' || normalized === 'APPROVED'
}

export function Topbar({
  page,
  search,
  user,
  activeOrganizationId = null,
  nextSession,
  unreadCount,
  accountOpen,
  parentLinks = [],
  activeChild = null,
  onSelectChild,
  onParentLinksChanged,
  onUserUpdated,
  onOpenAccount,
  onCloseAccount,
  onNavigate,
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
  activeOrganizationId?: number | null
  nextSession: ScheduleItem | null
  unreadCount: number
  accountOpen: boolean
  parentLinks?: ParentLinkItem[]
  activeChild?: ParentLinkItem | null
  onSelectChild?: (child: ParentLinkItem) => void
  onParentLinksChanged?: () => Promise<void> | void
  onUserUpdated?: (user: AuthUser) => void
  onOpenAccount: () => void
  onCloseAccount: () => void
  onNavigate?: (page: Page) => void
  onSearch: (value: string) => void
  onMenu: () => void
  onNotify: (message: string) => void
  onJoinClass: () => void
  onOpenMessages: () => void
  onLogout: () => void
}) {
  const searchRef = useRef<HTMLInputElement>(null)
  const notifWrapRef = useRef<HTMLDivElement>(null)
  const childWrapRef = useRef<HTMLDivElement>(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [childMenuOpen, setChildMenuOpen] = useState(false)
  const [initialAccountTab, setInitialAccountTab] = useState<AccountTab>('profile')
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [notifUnread, setNotifUnread] = useState(0)

  const isAdmin = user.role === 'ADMIN'
  const isParent = user.role === 'PARENT'
  const isStudent = user.role === 'STUDENT' || isParent
  const roleLabel = roleLabels[user.role] ?? 'Thành viên'

  const roleBadgeText = isAdmin
    ? 'Cổng Quản trị'
    : isParent
      ? 'Cổng Phụ huynh'
      : isStudent
        ? 'Góc học tập'
        : 'Không gian giảng dạy'

  const pageLabels: Record<Page, string> = {
    admin: 'Trung tâm điều hành',
    dashboard: isAdmin
      ? 'Giám sát nhanh'
      : isParent
        ? 'Tổng quan của con'
        : isStudent
          ? 'Góc học tập'
          : 'Tổng quan dạy học',
    schedule: isAdmin ? 'Lịch toàn trường' : isStudent ? 'Thời khóa biểu' : 'Lịch dạy',
    classes: isAdmin
      ? 'Lớp học toàn trường'
      : isParent
        ? 'Lớp học của con'
        : isStudent
          ? 'Lớp của tôi'
          : 'Lớp đang dạy',
    assignments: isParent
      ? 'Bài tập & Điểm số'
      : isStudent
        ? 'Bài tập của tôi'
        : 'Bài tập & Chấm điểm',
    exams: 'Thi trực tuyến',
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

  // Polling 20s cho số thông báo chưa đọc (FR-ACA-11).
  useEffect(() => {
    let cancelled = false
    const pullCount = () => {
      fetchUnreadNotificationCount()
        .then((count) => {
          if (!cancelled) setNotifUnread(count)
        })
        .catch(() => {
          // Giữ badge hiện tại khi backend chưa sẵn sàng.
        })
    }
    pullCount()
    const timer = window.setInterval(pullCount, NOTIFICATION_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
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

  // Đóng menu chọn con của Phụ huynh khi bấm ra ngoài hoặc nhấn Escape.
  useEffect(() => {
    if (!childMenuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (childWrapRef.current && !childWrapRef.current.contains(event.target as Node)) {
        setChildMenuOpen(false)
      }
    }
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setChildMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onEscape)
    }
  }, [childMenuOpen])

  const openAccountAt = (tab: AccountTab) => {
    setInitialAccountTab(tab)
    onOpenAccount()
  }

  const toggleNotifications = async () => {
    const next = !notifOpen
    setNotifOpen(next)
    if (!next) return
    try {
      const [list, count] = await Promise.all([
        fetchNotifications(),
        fetchUnreadNotificationCount(),
      ])
      setNotifications(list)
      setNotifUnread(count)
    } catch {
      onNotify('Không tải được thông báo.')
    }
  }

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.read) {
      try {
        const updated = await markNotificationRead(item.id)
        setNotifications((prev) => prev.map((n) => (n.id === item.id ? updated : n)))
        setNotifUnread((prev) => Math.max(0, prev - 1))
      } catch {
        onNotify('Không đánh dấu được thông báo.')
      }
    }
    const targetPage = resolveNotificationPage(item.entityType)
    if (targetPage && onNavigate) {
      onNavigate(targetPage)
      setNotifOpen(false)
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

  const verifiedChildren = parentLinks.filter((link) => isLinkVerified(link.status))
  const pendingChildren = parentLinks.filter(
    (link) => (link.status ?? '').toUpperCase() === 'PENDING',
  )
  const avatarSrc =
    user.avatarUrl || user.avatarKey
      ? buildAuthenticatedFileUrl(user.avatarUrl || user.avatarKey || '')
      : ''

  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="mobile-menu" onClick={onMenu} aria-label="Mở menu">
            <Icon name="menu" size={20}  />
          </button>
          <span className="role-space-badge">{roleBadgeText}</span>
          <div className="breadcrumb">
            <span className="breadcrumb-slash">/</span>
            <strong>{pageLabels[page]}</strong>
          </div>
        </div>

        <div className="topbar-right">
          {isParent && (
            <div className="parent-child-wrap" ref={childWrapRef}>
              {verifiedChildren.length > 0 ? (
                <button
                  type="button"
                  className="parent-child-pill"
                  onClick={() => setChildMenuOpen((prev) => !prev)}
                  aria-expanded={childMenuOpen}
                  title="Chuyển đổi hồ sơ con đang theo dõi"
                >
                  <Icon name="handshake" size={14}  />
                  <span>
                    Con: <strong>{activeChild?.studentName ?? verifiedChildren[0].studentName}</strong>
                  </span>
                  <Icon name="expand_more" size={13}  />
                </button>
              ) : (
                <button
                  type="button"
                  className="parent-child-pill is-empty"
                  onClick={() => openAccountAt('children')}
                >
                  <Icon name="person_add" size={14}  />
                  <span>
                    {pendingChildren.length > 0
                      ? `${pendingChildren.length} yêu cầu chờ duyệt`
                      : 'Liên kết tài khoản con'}
                  </span>
                </button>
              )}

              {childMenuOpen && (
                <div className="parent-child-dropdown" role="listbox" aria-label="Chọn học sinh">
                  <div className="parent-child-dropdown-head">Học sinh đã liên kết</div>
                  {verifiedChildren.map((child) => {
                    const selected = activeChild?.studentId === child.studentId
                    return (
                      <button
                        type="button"
                        key={child.id}
                        className={`parent-child-option ${selected ? 'is-selected' : ''}`}
                        onClick={() => {
                          onSelectChild?.(child)
                          setChildMenuOpen(false)
                        }}
                      >
                        <div>
                          <strong>{child.studentName}</strong>
                          <small>
                            {child.studentEmail} • {child.relation}
                          </small>
                        </div>
                        {selected && <Icon name="check" size={15}  />}
                      </button>
                    )
                  })}
                  {pendingChildren.length > 0 && (
                    <div className="parent-child-pending-note">
                      {pendingChildren.length} yêu cầu liên kết khác đang chờ nhà trường xác nhận.
                    </div>
                  )}
                  <button
                    type="button"
                    className="parent-child-manage-btn"
                    onClick={() => {
                      setChildMenuOpen(false)
                      openAccountAt('children')
                    }}
                  >
                    <Icon name="person_add" size={13}  /> Quản lý &amp; Liên kết thêm con
                  </button>
                </div>
              )}
            </div>
          )}

          <label className="topbar-search">
            <Icon name="search" size={16}  />
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={
                isStudent
                  ? 'Tìm lớp học, bài tập, kỳ thi, tài liệu...'
                  : 'Tìm lớp, học sinh, kỳ thi, tài liệu...'
              }
              aria-label="Tìm kiếm"
            />
            <kbd>/</kbd>
          </label>

          {nextSession && !isAdmin && (
            <button type="button" className="next-class-pill" onClick={onJoinClass}>
              <span className="next-class-icon">
                <Icon name="bolt" size={13}  />
              </span>
              <span>{nextSession.className}</span>
              <span className="next-class-count">
                {nextSession.status === 'live' ? 'LIVE' : nextSession.start}
              </span>
            </button>
          )}

          <IconButton
            label={unreadCount > 0 ? `Tin nhắn (${unreadCount} chưa đọc)` : 'Tin nhắn'}
            active={page === 'messages'}
            onClick={onOpenMessages}
          >
            <Icon name="chat_bubble" size={18}  />
            {unreadCount > 0 && <span className="notification-dot" />}
          </IconButton>

          <div className="topbar-notification-wrap" ref={notifWrapRef}>
            <IconButton label="Thông báo" onClick={() => void toggleNotifications()}>
              <Icon name="notifications_active" size={19}  />
              {notifUnread > 0 && (
                <span className="notification-count">
                  {notifUnread > 99 ? '99+' : notifUnread}
                </span>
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
                  notifications.map((item) => {
                    const targetPage = resolveNotificationPage(item.entityType)
                    return (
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
                          {targetPage ? ' • Nhấn để mở' : ''}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            )}
          </div>

          <IconButton label="Đăng xuất" onClick={onLogout}>
            <Icon name="logout" size={18}  />
          </IconButton>

          <button
            type="button"
            className="topbar-profile"
            onClick={() => openAccountAt('profile')}
          >
            {avatarSrc ? (
              <span className="avatar avatar-sm avatar-has-img">
                <img src={avatarSrc} alt={user.fullName} />
                <span className="avatar-online" />
              </span>
            ) : (
              <Avatar name={user.fullName} size="sm" online />
            )}
            <span className="topbar-profile-copy">
              <strong>{user.fullName}</strong>
              <small>{roleLabel}</small>
            </span>
            <Icon name="expand_more" size={14}  />
          </button>
        </div>
      </header>

      {accountOpen && (
        <AccountModal
          user={user}
          roleLabel={roleLabel}
          initialTab={initialAccountTab}
          activeOrganizationId={activeOrganizationId}
          parentLinks={parentLinks}
          activeChild={activeChild}
          onSelectChild={onSelectChild}
          onParentLinksChanged={onParentLinksChanged}
          onUserUpdated={onUserUpdated}
          onClose={() => {
            setInitialAccountTab('profile')
            onCloseAccount()
          }}
          onNotify={onNotify}
        />
      )}
    </>
  )
}

function AccountModal({
  user,
  roleLabel,
  initialTab,
  activeOrganizationId,
  parentLinks,
  activeChild,
  onSelectChild,
  onParentLinksChanged,
  onUserUpdated,
  onClose,
  onNotify,
}: {
  user: AuthUser
  roleLabel: string
  initialTab: AccountTab
  activeOrganizationId: number | null
  parentLinks: ParentLinkItem[]
  activeChild: ParentLinkItem | null
  onSelectChild?: (child: ParentLinkItem) => void
  onParentLinksChanged?: () => Promise<void> | void
  onUserUpdated?: (user: AuthUser) => void
  onClose: () => void
  onNotify: (message: string) => void
}) {
  const isParent = user.role === 'PARENT'
  const [tab, setTab] = useState<AccountTab>(
    initialTab === 'children' && !isParent ? 'profile' : initialTab,
  )

  // --- Tab 1: Profile ---
  const [fullName, setFullName] = useState(user.fullName)
  const [dateOfBirth, setDateOfBirth] = useState(user.dateOfBirth ?? '')
  const [phone, setPhone] = useState(user.phone ?? '')
  const [bio, setBio] = useState(user.bio ?? '')
  const [avatarKey, setAvatarKey] = useState<string | null>(user.avatarKey ?? null)
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string>(() =>
    user.avatarUrl || user.avatarKey
      ? buildAuthenticatedFileUrl(user.avatarUrl || user.avatarKey || '')
      : '',
  )
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  // --- Tab 2: Consents & Guardian Consent (FR-ORG-10 / BR-10) ---
  const [consents, setConsents] = useState<ConsentItem[]>([])
  const [loadingConsent, setLoadingConsent] = useState(true)
  const [savingPurpose, setSavingPurpose] = useState<ConsentPurpose | null>(null)
  const verifiedChildren = parentLinks.filter((link) => isLinkVerified(link.status))
  const [consentChildId, setConsentChildId] = useState<number | null>(
    activeChild?.studentId ?? verifiedChildren[0]?.studentId ?? null,
  )
  const [guardianName, setGuardianName] = useState(() => (isParent ? user.fullName : ''))
  const [guardianRelation, setGuardianRelation] = useState(() =>
    isParent ? activeChild?.relation || 'Cha/Mẹ' : 'Cha/Mẹ',
  )
  const [guardianContact, setGuardianContact] = useState(() =>
    isParent ? user.phone || user.email : '',
  )
  const [childAssent, setChildAssent] = useState(false)
  const [evidenceFileKey, setEvidenceFileKey] = useState('')
  const [evidenceFileName, setEvidenceFileName] = useState('')
  const [uploadingEvidence, setUploadingEvidence] = useState(false)
  const [consentError, setConsentError] = useState<string | null>(null)

  // --- Tab 3: Parent Links ---
  const [linkEmail, setLinkEmail] = useState('')
  const [linkRelation, setLinkRelation] = useState('Cha/Mẹ')
  const [creatingLink, setCreatingLink] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)

  // --- Tab 4: Change Password ---
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const dialogRef = useDialogFocus(true, onClose)

  useEffect(() => {
    let cancelled = false
    fetchMyConsents()
      .then((list) => {
        if (cancelled) return
        setConsents(list)
        const withGuardian = list.find((c) => c.givenBy === 'GUARDIAN' && c.guardianName)
        if (withGuardian && !isParent) {
          setGuardianName((prev) => prev || withGuardian.guardianName || '')
          setGuardianRelation((prev) => prev || withGuardian.guardianRelation || 'Cha/Mẹ')
          setGuardianContact((prev) => prev || withGuardian.guardianContact || '')
          if (withGuardian.childAssent) setChildAssent(true)
          if (withGuardian.evidenceFileKey) {
            setEvidenceFileKey(withGuardian.evidenceFileKey)
            setEvidenceFileName('Minh chứng đã lưu trên hệ thống')
          }
        }
      })
      .catch(() => {
        // Ignore when consents endpoint returns empty or hasn't been created yet
      })
      .finally(() => {
        if (!cancelled) setLoadingConsent(false)
      })
    return () => {
      cancelled = true
    }
  }, [isParent])

  const selectedChildForConsent = isParent
    ? verifiedChildren.find((c) => c.studentId === consentChildId) ?? verifiedChildren[0] ?? null
    : null

  const effectiveDob = isParent
    ? selectedChildForConsent?.studentDateOfBirth ?? null
    : dateOfBirth || user.dateOfBirth

  const subjectAge = computeAgeYears(effectiveDob)
  const requiresGuardianForm =
    isParent ||
    (subjectAge !== null && subjectAge < 16) ||
    (subjectAge === null && user.role === 'STUDENT')
  const requiresChildAssent =
    subjectAge === null || (subjectAge >= 7 && subjectAge < 16)

  const latestConsentFor = (purpose: ConsentPurpose): ConsentItem | null => {
    const targetUserId = isParent ? selectedChildForConsent?.studentId : user.id
    const scoped = targetUserId
      ? consents.filter((item) => item.userId === targetUserId && item.purpose === purpose)
      : consents.filter((item) => item.purpose === purpose)
    return (
      scoped.find((item) => item.sessionId === null) ??
      scoped[0] ??
      null
    )
  }

  const handleAvatarChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setProfileError('Ảnh đại diện không được vượt quá 5MB.')
      return
    }
    setProfileError(null)
    setUploadingAvatar(true)
    try {
      const uploaded = await uploadMultipartFile(file, 'avatars')
      setAvatarKey(uploaded.storageKey)
      setAvatarPreviewUrl(
        buildAuthenticatedFileUrl(uploaded.downloadUrl || uploaded.storageKey),
      )
      onNotify('Đã tải ảnh đại diện lên. Nhấn “Lưu hồ sơ” để áp dụng.')
    } catch (error) {
      setProfileError(
        error instanceof ApiError ? error.message : 'Không tải lên được ảnh đại diện.',
      )
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleProfileSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!fullName.trim()) {
      setProfileError('Họ và tên không được để trống.')
      return
    }
    setProfileError(null)
    setSavingProfile(true)
    try {
      const updated = await updateMyProfile({
        fullName: fullName.trim(),
        dateOfBirth: dateOfBirth || null,
        phone: phone.trim() || null,
        bio: bio.trim() || null,
        avatarKey,
      })
      onUserUpdated?.(updated)
      onNotify('Đã cập nhật hồ sơ cá nhân.')
    } catch (error) {
      setProfileError(
        error instanceof ApiError ? error.message : 'Không cập nhật được hồ sơ cá nhân.',
      )
    } finally {
      setSavingProfile(false)
    }
  }

  const handleEvidenceUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setConsentError(null)
    setUploadingEvidence(true)
    try {
      const uploaded = await uploadMultipartFile(file, 'consents')
      setEvidenceFileKey(uploaded.storageKey)
      setEvidenceFileName(uploaded.fileName)
      onNotify(`Đã đính kèm minh chứng “${uploaded.fileName}”.`)
    } catch (error) {
      setConsentError(
        error instanceof ApiError ? error.message : 'Không tải lên được tệp minh chứng.',
      )
    } finally {
      setUploadingEvidence(false)
    }
  }

  const upsertLocalConsent = (saved: ConsentItem) => {
    setConsents((prev) => {
      const filtered = prev.filter(
        (item) =>
          !(
            item.userId === saved.userId &&
            item.purpose === saved.purpose &&
            item.sessionId === saved.sessionId
          ),
      )
      return [saved, ...filtered]
    })
  }

  const handleSelfConsentToggle = async (purpose: ConsentPurpose) => {
    if (savingPurpose) return
    const current = latestConsentFor(purpose)
    const nextGranted = !current?.granted
    setConsentError(null)
    setSavingPurpose(purpose)
    try {
      const saved = await submitConsent({
        sessionId: null,
        purpose,
        granted: nextGranted,
        givenBy: 'SELF',
        policyVersion: '1.2',
        organizationId: activeOrganizationId ?? undefined,
      })
      upsertLocalConsent(saved)
      onNotify(
        saved.granted
          ? `Đã bật đồng thuận ${purpose === 'RECORDING' ? 'ghi hình buổi học (BR-10)' : 'xử lý AI (FR-ORG-10)'}.`
          : `Đã thu hồi đồng thuận ${purpose === 'RECORDING' ? 'ghi hình buổi học' : 'xử lý AI'}.`,
      )
    } catch (error) {
      setConsentError(
        error instanceof ApiError ? error.message : 'Không cập nhật được đồng thuận.',
      )
    } finally {
      setSavingPurpose(null)
    }
  }

  const handleGuardianConsentSubmit = async (purpose: ConsentPurpose, granted: boolean) => {
    if (savingPurpose) return
    setConsentError(null)

    if (isParent && !selectedChildForConsent) {
      setConsentError('Vui lòng liên kết và chọn tài khoản học sinh trước khi xác nhận giám hộ.')
      return
    }

    if (granted) {
      if (!guardianName.trim() || !guardianContact.trim()) {
        setConsentError(
          'Vui lòng nhập đầy đủ Họ tên và Thông tin liên hệ (Email/SĐT) của người giám hộ.',
        )
        return
      }
      if (requiresChildAssent && !childAssent) {
        setConsentError(
          'Theo Điều 24 Luật BVDLCN 91/2025/QH15, học sinh từ đủ 7 đến dưới 16 tuổi cần xác nhận đồng thuận cùng người giám hộ.',
        )
        return
      }
    }

    setSavingPurpose(purpose)
    try {
      const saved = await submitConsent({
        sessionId: null,
        purpose,
        granted,
        subjectUserId: isParent ? selectedChildForConsent?.studentId : undefined,
        givenBy: 'GUARDIAN',
        guardianName: guardianName.trim() || undefined,
        guardianRelation: guardianRelation.trim() || 'Cha/Mẹ',
        guardianContact: guardianContact.trim() || undefined,
        guardianUserId: isParent ? user.id : undefined,
        childAssent: granted ? childAssent : false,
        evidenceFileKey: evidenceFileKey || undefined,
        policyVersion: '1.2',
        organizationId: activeOrganizationId ?? undefined,
      })
      upsertLocalConsent(saved)
      onNotify(
        saved.granted
          ? `Đã ghi nhận đồng thuận người giám hộ cho mục đích ${purpose === 'RECORDING' ? 'Ghi hình (BR-10)' : 'Xử lý AI'}.`
          : 'Đã thu hồi đồng thuận người giám hộ.',
      )
    } catch (error) {
      setConsentError(
        error instanceof ApiError ? error.message : 'Không gửi được đồng thuận người giám hộ.',
      )
    } finally {
      setSavingPurpose(null)
    }
  }

  const handleCreateParentLink = async (event: FormEvent) => {
    event.preventDefault()
    if (!linkEmail.trim() || creatingLink) return
    setLinkError(null)
    setCreatingLink(true)
    try {
      await createParentLink({
        studentEmail: linkEmail.trim(),
        relation: linkRelation.trim() || 'Cha/Mẹ',
        organizationId: activeOrganizationId,
      })
      setLinkEmail('')
      await onParentLinksChanged?.()
      onNotify('Đã gửi yêu cầu liên kết học sinh.')
    } catch (error) {
      setLinkError(
        error instanceof ApiError
          ? error.message
          : 'Không gửi được yêu cầu liên kết tài khoản con.',
      )
    } finally {
      setCreatingLink(false)
    }
  }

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

  const purposeCards: {
    purpose: ConsentPurpose
    title: string
    description: string
    icon: string
  }[] = [
    {
      purpose: 'RECORDING',
      title: 'Ghi hình & Lưu trữ buổi học (BR-10)',
      description:
        'Cho phép ghi hình buổi học trực tuyến để xem lại trong thời hạn lưu trữ của tổ chức.',
      icon: 'videocam',
    },
    {
      purpose: 'AI_PROCESSING',
      title: 'Trợ lý AI học tập & Tóm tắt bài giảng (FR-ORG-10)',
      description:
        'Cho phép xử lý nội dung bài học/bài làm qua mô hình AI hỗ trợ tóm tắt và gợi ý phản hồi.',
      icon: 'smart_toy',
    },
  ]

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card account-modal account-modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <Icon name="verified_user" size={13}  /> Tài khoản &amp; Quyền riêng tư
            </span>
            <h2 id="account-modal-title">{user.fullName}</h2>
            <p>
              {user.email} • {roleLabel}
              {subjectAge !== null && !isParent ? ` • ${subjectAge} tuổi` : ''}
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <Icon name="close" size={18}  />
          </button>
        </div>

        <div className="account-tabs" role="tablist" aria-label="Phân mục tài khoản">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'profile'}
            className={`account-tab ${tab === 'profile' ? 'is-active' : ''}`}
            onClick={() => setTab('profile')}
          >
            <Icon name="person" size={14}  /> Hồ sơ cá nhân
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'consent'}
            className={`account-tab ${tab === 'consent' ? 'is-active' : ''}`}
            onClick={() => setTab('consent')}
          >
            <Icon name="verified_user" size={14}  /> Quyền riêng tư &amp; Giám hộ
          </button>
          {isParent && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'children'}
              className={`account-tab ${tab === 'children' ? 'is-active' : ''}`}
              onClick={() => setTab('children')}
            >
              <Icon name="handshake" size={14}  /> Liên kết con ({parentLinks.length})
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'security'}
            className={`account-tab ${tab === 'security' ? 'is-active' : ''}`}
            onClick={() => setTab('security')}
          >
            <Icon name="key" size={14}  /> Đổi mật khẩu
          </button>
        </div>

        {tab === 'profile' && (
          <form className="account-section" onSubmit={handleProfileSubmit}>
            {profileError && (
              <div className="auth-alert auth-alert-error" role="alert">
                {profileError}
              </div>
            )}

            <div className="account-avatar-row">
              {avatarPreviewUrl ? (
                <span className="avatar avatar-lg avatar-has-img">
                  <img src={avatarPreviewUrl} alt={fullName || user.fullName} />
                </span>
              ) : (
                <Avatar name={fullName || user.fullName} size="lg" />
              )}
              <div className="account-avatar-actions">
                <strong>Ảnh đại diện</strong>
                <p>Hỗ trợ PNG, JPG hoặc WebP tối đa 5MB.</p>
                <label className="button button-muted button-small account-upload-btn">
                  <Icon name="photo_camera" size={14}  />
                  <span>{uploadingAvatar ? 'Đang tải ảnh...' : 'Tải ảnh mới'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => void handleAvatarChange(event)}
                    disabled={uploadingAvatar || savingProfile}
                    hidden
                  />
                </label>
              </div>
            </div>

            <div className="form-row">
              <label className="form-field">
                <span>Họ và tên</span>
                <input
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  maxLength={100}
                  required
                  disabled={savingProfile}
                />
              </label>
              <label className="form-field">
                <span>Số điện thoại</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="0901 234 567"
                  maxLength={30}
                  disabled={savingProfile}
                />
              </label>
            </div>

            <label className="form-field">
              <span>
                Ngày sinh{' '}
                {user.role === 'STUDENT'
                  ? '(dùng để xác định ngưỡng bảo vệ dữ liệu <16 tuổi — FR-ORG-12)'
                  : ''}
              </span>
              <input
                type="date"
                value={dateOfBirth}
                onChange={(event) => setDateOfBirth(event.target.value)}
                max={TODAY_ISO}
                disabled={savingProfile}
              />
            </label>

            <label className="form-field">
              <span>Giới thiệu ngắn</span>
              <textarea
                className="account-textarea"
                rows={3}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="Môn phụ trách, lớp theo học hoặc ghi chú liên hệ..."
                maxLength={500}
                disabled={savingProfile}
              />
            </label>

            <div className="modal-actions">
              <button type="button" className="button button-muted" onClick={onClose}>
                Đóng
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={savingProfile || uploadingAvatar || !fullName.trim()}
              >
                {savingProfile ? 'Đang lưu...' : 'Lưu hồ sơ'}
              </button>
            </div>
          </form>
        )}

        {tab === 'consent' && (
          <div className="account-section">
            {consentError && (
              <div className="auth-alert auth-alert-error" role="alert">
                {consentError}
              </div>
            )}

            {requiresGuardianForm ? (
              <div className="guardian-consent-wrap">
                <div className="guardian-banner">
                  <Icon name="shield" size={18}  />
                  <div>
                    <strong>
                      {isParent
                        ? 'Cấp đồng thuận với tư cách Cha/Mẹ hoặc Người giám hộ (FR-ORG-10)'
                        : 'Yêu cầu đồng thuận của Người giám hộ (Học sinh dưới 16 tuổi / chưa xác minh tuổi)'}
                    </strong>
                    <p>
                      Theo Điều 24 Luật BVDLCN 91/2025/QH15 &amp; NĐ 356/2025/NĐ-CP, học sinh dưới
                      16 tuổi không thể tự bật đồng thuận một mình mà cần thông tin xác nhận của
                      cha/mẹ hoặc người giám hộ
                      {requiresChildAssent
                        ? ' kèm sự đồng ý của chính học sinh (nhóm 7 – dưới 16 tuổi).'
                        : '.'}
                    </p>
                  </div>
                </div>

                {isParent && (
                  <label className="form-field">
                    <span>Chọn học sinh cần cấp/quản lý đồng thuận</span>
                    {verifiedChildren.length === 0 ? (
                      <div className="modal-note">
                        Bạn chưa có tài khoản con nào được duyệt liên kết. Hãy sang mục{' '}
                        <strong>Liên kết con</strong> để gửi yêu cầu trước.
                      </div>
                    ) : (
                      <select
                        value={selectedChildForConsent?.studentId ?? ''}
                        onChange={(event) => setConsentChildId(Number(event.target.value))}
                      >
                        {verifiedChildren.map((child) => (
                          <option key={child.id} value={child.studentId}>
                            {child.studentName} ({child.studentEmail})
                          </option>
                        ))}
                      </select>
                    )}
                  </label>
                )}

                <div className="form-row">
                  <label className="form-field">
                    <span>Họ tên người giám hộ *</span>
                    <input
                      value={guardianName}
                      onChange={(event) => setGuardianName(event.target.value)}
                      placeholder="Nguyễn Văn Phụ Huynh"
                      maxLength={150}
                    />
                  </label>
                  <label className="form-field">
                    <span>Quan hệ với học sinh *</span>
                    <select
                      value={guardianRelation}
                      onChange={(event) => setGuardianRelation(event.target.value)}
                    >
                      <option value="Cha/Mẹ">Cha / Mẹ</option>
                      <option value="Ông/Bà">Ông / Bà</option>
                      <option value="Người giám hộ hợp pháp">Người giám hộ hợp pháp</option>
                    </select>
                  </label>
                </div>

                <div className="form-row">
                  <label className="form-field">
                    <span>Email hoặc SĐT liên hệ giám hộ *</span>
                    <input
                      value={guardianContact}
                      onChange={(event) => setGuardianContact(event.target.value)}
                      placeholder="phuhuynh@eduroom.vn / 090..."
                      maxLength={150}
                    />
                  </label>
                  <div className="form-field">
                    <span>Tệp minh chứng (tùy chọn)</span>
                    <div className="guardian-evidence-box">
                      <label className="button button-muted button-small account-upload-btn">
                        <Icon name="upload_file" size={14}  />
                        <span>
                          {uploadingEvidence ? 'Đang tải...' : 'Đính kèm ảnh/PDF'}
                        </span>
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          onChange={(event) => void handleEvidenceUpload(event)}
                          disabled={uploadingEvidence}
                          hidden
                        />
                      </label>
                      {evidenceFileKey && (
                        <a
                          href={buildAuthenticatedFileUrl(evidenceFileKey)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-link"
                        >
                          {evidenceFileName || 'Xem minh chứng'}
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {requiresChildAssent && (
                  <label className="guardian-assent-check">
                    <input
                      type="checkbox"
                      checked={childAssent}
                      onChange={(event) => setChildAssent(event.target.checked)}
                    />
                    <span>
                      <strong>Đồng thuận song song của học sinh (7 – dưới 16 tuổi):</strong> Học
                      sinh đã được giải thích rõ mục đích ghi hình/xử lý dữ liệu và đồng ý thực
                      hiện cùng người giám hộ.
                    </span>
                  </label>
                )}

                <div className="consent-purpose-list">
                  {purposeCards.map((card) => {
                    const current = latestConsentFor(card.purpose)
                    const granted = Boolean(current?.granted)
                    const busy = savingPurpose === card.purpose || loadingConsent
                    const iconName = card.icon
                    return (
                      <div key={card.purpose} className="consent-purpose-card">
                        <div className="account-section-head">
                          <span className="account-section-icon">
                            <Icon name={iconName} size={16} />
                          </span>
                          <div>
                            <strong>{card.title}</strong>
                            <p>{card.description}</p>
                            {current && (
                              <small className="consent-status-line">
                                Trạng thái:{' '}
                                <b>{granted ? 'Đã cấp đồng thuận' : 'Đã thu hồi'}</b>
                                {current.guardianName
                                  ? ` • Giám hộ: ${current.guardianName} (${current.guardianRelation ?? 'Giám hộ'})`
                                  : ''}
                                {current.decidedAt
                                  ? ` • ${new Date(current.decidedAt).toLocaleString('vi-VN')}`
                                  : ''}
                              </small>
                            )}
                          </div>
                        </div>
                        <div className="consent-card-actions">
                          {granted && (
                            <button
                              type="button"
                              className="button button-muted button-small"
                              disabled={busy}
                              onClick={() => void handleGuardianConsentSubmit(card.purpose, false)}
                            >
                              Thu hồi
                            </button>
                          )}
                          <button
                            type="button"
                            className="button button-primary button-small"
                            disabled={busy || (isParent && verifiedChildren.length === 0)}
                            onClick={() => void handleGuardianConsentSubmit(card.purpose, true)}
                          >
                            {busy
                              ? 'Đang lưu...'
                              : granted
                                ? 'Cập nhật xác nhận giám hộ'
                                : 'Cấp đồng thuận giám hộ'}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="consent-purpose-list">
                {purposeCards.map((card) => {
                  const current = latestConsentFor(card.purpose)
                  const granted = Boolean(current?.granted)
                  const busy = savingPurpose === card.purpose || loadingConsent
                  const iconName = card.icon
                  return (
                    <div key={card.purpose} className="consent-purpose-card">
                      <div className="account-section-head">
                        <span className="account-section-icon">
                          <Icon name={iconName} size={16} />
                        </span>
                        <div>
                          <strong>{card.title}</strong>
                          <p>
                            {card.description}
                            {current?.decidedAt
                              ? ` Cập nhật: ${new Date(current.decidedAt).toLocaleString('vi-VN')}.`
                              : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={granted}
                          aria-label={card.title}
                          className={`consent-switch ${granted ? 'is-on' : ''}`}
                          disabled={busy}
                          onClick={() => void handleSelfConsentToggle(card.purpose)}
                        >
                          <span />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'children' && isParent && (
          <div className="account-section">
            <form className="parent-link-form" onSubmit={handleCreateParentLink}>
              <div className="account-section-title">
                <Icon name="person_add" size={15}  />
                <strong>Gửi yêu cầu liên kết tài khoản con</strong>
              </div>

              {linkError && (
                <div className="auth-alert auth-alert-error" role="alert">
                  {linkError}
                </div>
              )}

              <div className="form-row">
                <label className="form-field">
                  <span>Email tài khoản học sinh</span>
                  <input
                    type="email"
                    value={linkEmail}
                    onChange={(event) => setLinkEmail(event.target.value)}
                    placeholder="student01@eduroom.vn"
                    required
                    disabled={creatingLink}
                  />
                </label>
                <label className="form-field">
                  <span>Mối quan hệ</span>
                  <select
                    value={linkRelation}
                    onChange={(event) => setLinkRelation(event.target.value)}
                    disabled={creatingLink}
                  >
                    <option value="Cha/Mẹ">Cha / Mẹ</option>
                    <option value="Cha">Cha</option>
                    <option value="Mẹ">Mẹ</option>
                    <option value="Người giám hộ">Người giám hộ hợp pháp</option>
                  </select>
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="submit"
                  className="button button-primary button-small"
                  disabled={creatingLink || !linkEmail.trim()}
                >
                  {creatingLink ? 'Đang gửi...' : 'Gửi yêu cầu liên kết'}
                </button>
              </div>
            </form>

            <div className="parent-links-list">
              <strong className="parent-links-list-title">
                Danh sách liên kết ({parentLinks.length})
              </strong>
              {parentLinks.length === 0 ? (
                <p className="notification-empty">
                  Chưa có học sinh nào được liên kết. Nhập email học sinh ở trên để gửi yêu cầu tới
                  nhà trường.
                </p>
              ) : (
                parentLinks.map((link) => {
                  const verified = isLinkVerified(link.status)
                  const isCurrent = activeChild?.studentId === link.studentId
                  return (
                    <div key={link.id} className="parent-link-card">
                      <div>
                        <strong>{link.studentName}</strong>
                        <small>
                          {link.studentEmail} • {link.relation}
                        </small>
                      </div>
                      <div className="parent-link-card-right">
                        <span
                          className={`badge ${
                            verified
                              ? 'badge-open'
                              : (link.status ?? '').toUpperCase() === 'PENDING'
                                ? 'badge-upcoming'
                                : 'badge-closed'
                          }`}
                        >
                          {verified
                            ? 'Đã xác nhận'
                            : (link.status ?? '').toUpperCase() === 'PENDING'
                              ? 'Chờ duyệt'
                              : link.status}
                        </span>
                        {verified && (
                          <button
                            type="button"
                            className={`button button-small ${
                              isCurrent ? 'button-primary' : 'button-muted'
                            }`}
                            onClick={() => {
                              onSelectChild?.(link)
                              onNotify(`Đang theo dõi hồ sơ học tập của ${link.studentName}.`)
                            }}
                          >
                            {isCurrent ? 'Đang theo dõi' : 'Chọn theo dõi'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}

        {tab === 'security' && (
          <form className="account-section" onSubmit={handlePasswordSubmit}>
            <div className="account-section-title">
              <Icon name="key" size={15}  />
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
                disabled={
                  savingPassword || !currentPassword || !newPassword || !confirmPassword
                }
              >
                {savingPassword ? 'Đang lưu...' : 'Cập nhật mật khẩu'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
