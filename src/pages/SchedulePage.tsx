import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Plus,
  Video,
} from 'lucide-react'
import { scheduleItems, weekDays } from '../data'
import { Badge } from '../components/ui'

const dayDates = ['07/12', '08/12', '09/12', '10/12', '11/12', '12/12', '13/12']

function formatRange(offset: number) {
  const start = new Date(2026, 11, 7 + offset * 7)
  const end = new Date(2026, 11, 13 + offset * 7)
  const formatter = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' })
  return `${formatter.format(start)} – ${formatter.format(end)}/${end.getFullYear()}`
}

export function SchedulePage({
  onJoinClass,
  onNotify,
}: {
  onJoinClass: () => void
  onNotify: (message: string) => void
}) {
  const [weekOffset, setWeekOffset] = useState(0)
  const range = useMemo(() => formatRange(weekOffset), [weekOffset])

  return (
    <div className="page schedule-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Kế hoạch giảng dạy</span>
          <h1>Lịch dạy</h1>
          <p>Toàn bộ buổi học, bài kiểm tra và thời gian chuẩn bị trong một tuần.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button button-muted" onClick={() => onNotify('Đồng bộ Google Calendar sẽ được hoàn thiện ở bước tiếp theo.')}>
            <CalendarDays size={16} /> Đồng bộ lịch
          </button>
          <button type="button" className="button button-primary" onClick={() => onNotify('Form thêm buổi dạy sẽ được hoàn thiện ở bước tiếp theo.')}>
            <Plus size={17} /> Thêm buổi dạy
          </button>
        </div>
      </div>

      <div className="schedule-summary">
        <article>
          <span className="summary-icon summary-green"><CalendarDays size={18} /></span>
          <div><strong>13</strong><span>buổi dạy tuần này</span></div>
        </article>
        <article>
          <span className="summary-icon summary-blue"><Clock3 size={18} /></span>
          <div><strong>9h</strong><span>thời lượng giảng dạy</span></div>
        </article>
        <article>
          <span className="summary-icon summary-coral"><Video size={18} /></span>
          <div><strong>3</strong><span>buổi học trực tuyến</span></div>
        </article>
        <article>
          <span className="summary-icon summary-amber"><ArrowUpRight size={18} /></span>
          <div><strong>92%</strong><span>tỉ lệ tham gia</span></div>
        </article>
      </div>

      <section className="schedule-board panel">
        <div className="schedule-toolbar">
          <div className="week-nav">
            <button type="button" aria-label="Tuần trước" onClick={() => setWeekOffset((value) => value - 1)}>
              <ChevronLeft size={17} />
            </button>
            <div>
              <span>Tuần {weekOffset === 0 ? 'này' : weekOffset > 0 ? `+${weekOffset}` : weekOffset}</span>
              <strong>{range}</strong>
            </div>
            <button type="button" aria-label="Tuần sau" onClick={() => setWeekOffset((value) => value + 1)}>
              <ChevronRight size={17} />
            </button>
          </div>
          <div className="schedule-toolbar-right">
            <span className="legend"><i className="legend-dot legend-live" /> Đang diễn ra</span>
            <span className="legend"><i className="legend-dot legend-online" /> Trực tuyến</span>
            <button type="button" className="button button-small button-muted" onClick={() => setWeekOffset(0)}>
              Hôm nay
            </button>
          </div>
        </div>

        <div className="week-board">
          {weekDays.map((day, index) => {
            const items = scheduleItems.filter((item) => item.day === index)
            return (
              <div className={`day-column ${index === 2 ? 'is-today' : ''}`} key={day}>
                <div className="day-head">
                  <span>{day}</span>
                  <strong>{dayDates[index]}</strong>
                  {index === 2 && <em>Hôm nay</em>}
                </div>

                <div className="day-events">
                  {items.length === 0 && <div className="day-empty">Chưa có lịch</div>}
                  {items.map((item) => (
                    <button
                      type="button"
                      className={`schedule-event ${item.status === 'live' ? 'is-live' : ''}`}
                      key={item.id}
                      style={{ borderLeftColor: item.color }}
                      onClick={() => {
                        if (item.status === 'live') onJoinClass()
                        else onNotify(`Chi tiết buổi học “${item.title}” sẽ được mở ở bước tiếp theo.`)
                      }}
                    >
                      <span className="event-time">
                        {item.start} – {item.end}
                        {item.status === 'live' && <Badge tone="live" dot>LIVE</Badge>}
                      </span>
                      <strong>{item.title}</strong>
                      <span className="event-meta">{item.className}</span>
                      <span className="event-room"><MapPin size={12} /> {item.room}</span>
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <div className="schedule-tip">
        <span className="schedule-tip-icon"><CalendarDays size={18} /></span>
        <div>
          <strong>Bạn có 1 buổi học chưa chuẩn bị tài liệu</strong>
          <p>Lớp Hóa học 10A1 vào thứ 5 lúc 08:30. Hãy thêm bài giảng trước 24 giờ để học sinh xem trước.</p>
        </div>
        <button type="button" className="text-link" onClick={() => onNotify('Đã mở danh sách tài liệu cần chuẩn bị.')}>
          Chuẩn bị ngay <ArrowUpRight size={14} />
        </button>
      </div>
    </div>
  )
}
