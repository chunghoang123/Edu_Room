import { ArrowRight, Clock3, Play, Sparkles, Users, Video } from 'lucide-react'
import { useCountdown } from '../hooks/useCountdown'
import { Avatar } from './ui'

export function UpcomingHero({
  onJoin,
  onPreview,
}: {
  onJoin: () => void
  onPreview: () => void
}) {
  const { label: countdown, progress } = useCountdown()

  return (
    <section className="upcoming-hero">
      <div className="hero-grid" aria-hidden="true" />
      <div className="hero-orb hero-orb-one" aria-hidden="true" />
      <div className="hero-orb hero-orb-two" aria-hidden="true" />

      <div className="hero-copy">
        <div className="hero-eyebrow">
          <span className="live-dot" />
          Lớp học sắp diễn ra
          <span className="hero-eyebrow-sep" />
          <span>Phòng 201</span>
        </div>

        <h2>Toán 10 – Hàm số &amp; Đồ thị</h2>
        <p className="hero-subtitle">
          Bài 3: Đỉnh, trục đối xứng và ứng dụng của parabol trong thực tế.
        </p>

        <div className="hero-meta">
          <span>
            <Clock3 size={15} /> 08:30 – 09:45
          </span>
          <span>
            <Users size={15} /> 18/24 học sinh đã vào
          </span>
          <span>
            <Video size={15} /> Lớp 10A1
          </span>
        </div>

        <div className="hero-actions">
          <button type="button" className="button button-lime" onClick={onJoin}>
            <Play size={16} fill="currentColor" />
            Vào lớp ngay
            <ArrowRight size={16} />
          </button>
          <button type="button" className="button button-ghost-on-dark" onClick={onPreview}>
            <Sparkles size={16} />
            Xem trước bài giảng
          </button>
        </div>
      </div>

      <div className="hero-visual" aria-hidden="true">
        <div className="hero-countdown">
          <span>Bắt đầu sau</span>
          <strong>{countdown}</strong>
          <div className="hero-countdown-track">
            <span style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className="hero-lesson-card">
          <div className="hero-lesson-top">
            <span className="hero-lesson-icon">∑</span>
            <span>
              <small>Bài giảng đang mở</small>
              <strong>Hàm số bậc hai</strong>
            </span>
            <span className="hero-lesson-live">LIVE</span>
          </div>
          <div className="hero-graph">
            <svg viewBox="0 0 260 120" role="presentation">
              <defs>
                <linearGradient id="graphFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#c9f26b" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#c9f26b" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M8 26 H252 M8 58 H252 M8 90 H252 M52 8 V112 M118 8 V112 M184 8 V112" stroke="rgba(255,255,255,.12)" strokeWidth="1" />
              <path d="M30 106 C80 106 76 18 130 18 C184 18 180 106 230 106" fill="none" stroke="#c9f26b" strokeWidth="3" strokeLinecap="round" />
              <path d="M30 106 C80 106 76 18 130 18 C184 18 180 106 230 106 L230 112 L30 112 Z" fill="url(#graphFill)" />
              <circle cx="130" cy="18" r="5" fill="#c9f26b" />
              <circle cx="130" cy="18" r="10" fill="none" stroke="#c9f26b" strokeOpacity=".35" />
            </svg>
            <span className="graph-label">y = ax² + bx + c</span>
          </div>
        </div>

        <div className="hero-people">
          <div className="avatar-stack avatar-stack-dark">
            <Avatar name="Minh Anh" size="sm" />
            <Avatar name="Bảo Long" size="sm" />
            <Avatar name="Khánh Linh" size="sm" />
            <Avatar name="Gia Huy" size="sm" />
            <span className="avatar-more">+14</span>
          </div>
          <span>Đã có mặt</span>
        </div>
      </div>
    </section>
  )
}
