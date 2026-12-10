import { classIconLabel } from '../data'
import { Icon } from './Icon'
import type { AuthUser, ClassItem, ScheduleItem } from '../types'

const dayNames = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']

export function UpcomingHero({
  nextSession,
  matchedClass,
  user,
  onJoin,
  onOpenSchedule,
}: {
  nextSession: ScheduleItem | null
  matchedClass: ClassItem | null
  user: AuthUser
  onJoin: () => void
  onOpenSchedule: () => void
}) {
  const isLearner = user.role === 'STUDENT' || user.role === 'PARENT'

  if (!nextSession) {
    return (
      <section className="upcoming-hero upcoming-hero-empty">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-orb hero-orb-one" aria-hidden="true" />
        <div className="hero-orb hero-orb-two" aria-hidden="true" />

        <div className="hero-copy">
          <div className="hero-eyebrow">
            <Icon name="auto_awesome" size={13}  />
            {isLearner ? 'Thời khóa biểu tuần này' : 'Lịch giảng dạy tuần này'}
            <span className="hero-eyebrow-sep" />
            <span>Đã sẵn sàng</span>
          </div>

          <h2>Hiện chưa có buổi học sắp diễn ra</h2>
          <p className="hero-subtitle">
            {isLearner
              ? 'Kiểm tra thời khóa biểu cả tuần hoặc hoàn thành các bài tập đang mở của lớp bạn.'
              : 'Mở trang Lịch dạy để lên lịch buổi học mới hoặc bắt đầu lớp học trực tuyến.'}
          </p>

          <div className="hero-actions">
            <button type="button" className="button button-lime" onClick={onOpenSchedule}>
              <Icon name="calendar_month" size={16}  />
              {isLearner ? 'Xem thời khóa biểu' : 'Mở lịch dạy'}
              <Icon name="arrow_forward" size={16}  />
            </button>
          </div>
        </div>
      </section>
    )
  }

  const isLive = nextSession.status === 'live'
  const dayLabel = dayNames[nextSession.day] ?? 'Trong tuần'
  const iconGlyph = matchedClass ? classIconLabel[matchedClass.icon] : '∑'

  return (
    <section className="upcoming-hero">
      <div className="hero-grid" aria-hidden="true" />
      <div className="hero-orb hero-orb-one" aria-hidden="true" />
      <div className="hero-orb hero-orb-two" aria-hidden="true" />

      <div className="hero-copy">
        <div className="hero-eyebrow">
          <span className="live-dot" />
          {isLive
            ? isLearner
              ? 'Lớp của bạn đang diễn ra'
              : 'Buổi dạy đang diễn ra'
            : isLearner
              ? 'Buổi học tiếp theo của bạn'
              : 'Buổi dạy sắp diễn ra'}
          <span className="hero-eyebrow-sep" />
          <span>{nextSession.room || 'Phòng trực tuyến'}</span>
        </div>

        <h2>{nextSession.title}</h2>
        <p className="hero-subtitle">
          {matchedClass
            ? `${matchedClass.subject} • ${matchedClass.grade} • Giáo viên: ${matchedClass.teacher}`
            : `${nextSession.className} • ${dayLabel}`}
        </p>

        <div className="hero-meta">
          <span>
            <Icon name="schedule" size={15}  /> {dayLabel}, {nextSession.start} – {nextSession.end}
          </span>
          {matchedClass && (
            <span>
              <Icon name="group" size={15}  /> {matchedClass.students}/{matchedClass.capacity} học sinh
            </span>
          )}
          <span>
            <Icon name="videocam" size={15}  /> {nextSession.className}
          </span>
        </div>

        <div className="hero-actions">
          <button type="button" className="button button-lime" onClick={onJoin}>
            <Icon name="play_arrow" size={16}  />
            {isLive ? 'Vào lớp ngay' : isLearner ? 'Chuẩn bị vào lớp' : 'Mở phòng học'}
            <Icon name="arrow_forward" size={16}  />
          </button>
          <button type="button" className="button button-ghost-on-dark" onClick={onOpenSchedule}>
            <Icon name="calendar_month" size={16}  />
            {isLearner ? 'Xem thời khóa biểu' : 'Quản lý lịch dạy'}
          </button>
        </div>
      </div>

      <div className="hero-visual" aria-hidden="true">
        <div className="hero-countdown">
          <span>{isLive ? 'Trạng thái' : 'Khung giờ'}</span>
          <strong>{isLive ? 'Đang LIVE' : `${nextSession.start} – ${nextSession.end}`}</strong>
          <div className="hero-countdown-track">
            <span style={{ width: isLive ? '100%' : `${matchedClass?.progress ?? 45}%` }} />
          </div>
        </div>

        <div className="hero-lesson-card">
          <div className="hero-lesson-top">
            <span className="hero-lesson-icon">{iconGlyph}</span>
            <span>
              <small>{nextSession.className}</small>
              <strong>{nextSession.title}</strong>
            </span>
            <span className="hero-lesson-live">{isLive ? 'LIVE' : dayLabel}</span>
          </div>
          <div className="hero-graph">
            <svg viewBox="0 0 260 120" role="presentation">
              <defs>
                <linearGradient id="graphFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#c9f26b" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#c9f26b" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M8 26 H252 M8 58 H252 M8 90 H252 M52 8 V112 M118 8 V112 M184 8 V112"
                stroke="rgba(255,255,255,.12)"
                strokeWidth="1"
              />
              <path
                d="M30 106 C80 106 76 18 130 18 C184 18 180 106 230 106"
                fill="none"
                stroke="#c9f26b"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M30 106 C80 106 76 18 130 18 C184 18 180 106 230 106 L230 112 L30 112 Z"
                fill="url(#graphFill)"
              />
              <circle cx="130" cy="18" r="5" fill="#c9f26b" />
              <circle cx="130" cy="18" r="10" fill="none" stroke="#c9f26b" strokeOpacity=".35" />
            </svg>
            <span className="graph-label">
              {nextSession.room || 'Phòng trực tuyến'} • {matchedClass ? `${matchedClass.progress}% tiến độ` : 'EduRoom'}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
