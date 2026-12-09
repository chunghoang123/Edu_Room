import { useEffect, useRef } from 'react'
import { Bell, ChevronDown, Menu, Search, Zap } from 'lucide-react'
import { useCountdown } from '../hooks/useCountdown'
import type { Page } from '../types'
import { Avatar, IconButton } from './ui'

const pageLabels: Record<Page, string> = {
  dashboard: 'Tổng quan',
  schedule: 'Lịch dạy',
  classes: 'Lớp học',
  assignments: 'Bài tập',
  library: 'Kho tài liệu',
  messages: 'Tin nhắn',
}

export function Topbar({
  page,
  search,
  onSearch,
  onMenu,
  onNotify,
  onJoinClass,
}: {
  page: Page
  search: string
  onSearch: (value: string) => void
  onMenu: () => void
  onNotify: (message: string) => void
  onJoinClass: () => void
}) {
  const { label: countdown } = useCountdown()
  const searchRef = useRef<HTMLInputElement>(null)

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

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="mobile-menu" onClick={onMenu} aria-label="Mở menu">
          <Menu size={20} />
        </button>
        <div className="breadcrumb">
          <span>Không gian</span>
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
            placeholder="Tìm lớp, học sinh, tài liệu..."
            aria-label="Tìm kiếm"
          />
          <kbd>/</kbd>
        </label>

        <button type="button" className="next-class-pill" onClick={onJoinClass}>
          <span className="next-class-icon">
            <Zap size={13} fill="currentColor" />
          </span>
          <span>1 lớp sắp bắt đầu</span>
          <span className="next-class-count">{countdown}</span>
        </button>

        <IconButton label="Thông báo" onClick={() => onNotify('Bạn có 3 thông báo mới từ lớp Toán 10A1.')}>
          <Bell size={19} />
          <span className="notification-dot" />
        </IconButton>

        <button type="button" className="topbar-profile" onClick={() => onNotify('Trang cá nhân sẽ được hoàn thiện ở bước tiếp theo.')}>
          <Avatar name="Hoàng Văn Chung" size="sm" online />
          <span className="topbar-profile-copy">
            <strong>Hoàng Chung</strong>
            <small>Giáo viên</small>
          </span>
          <ChevronDown size={14} />
        </button>
      </div>
    </header>
  )
}
