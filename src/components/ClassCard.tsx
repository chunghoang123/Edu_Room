import {
  ArrowUpRight,
  Clock3,
  MoreHorizontal,
  Video,
} from 'lucide-react'
import { classIconLabel } from '../data'
import type { ClassItem } from '../types'
import { Avatar, Badge, Progress } from './ui'

const statusText: Record<ClassItem['status'], string> = {
  live: 'Đang diễn ra',
  upcoming: 'Sắp tới',
  done: 'Đã kết thúc',
}

export function ClassCard({
  item,
  onOpen,
  onNotify,
}: {
  item: ClassItem
  onOpen: () => void
  onNotify: (message: string) => void
}) {
  return (
    <article className="class-card" onClick={onOpen}>
      <div className={`class-cover pattern-${item.pattern}`} style={{ background: item.gradient }}>
        <div className="cover-glow" />
        <span className="class-subject-icon">{classIconLabel[item.icon]}</span>
        <div className="cover-topline">
          <Badge tone={item.status} dot={item.status === 'live'}>
            {statusText[item.status]}
          </Badge>
          {item.status === 'live' && (
            <span className="cover-live-viewers">
              <Video size={13} /> 18 đang xem
            </span>
          )}
        </div>
        <div className="cover-bottomline">
          <span className="cover-schedule">
            <Clock3 size={13} /> {item.time}
          </span>
          {item.todo > 0 && (
            <span className="cover-todo" title={`${item.todo} việc cần làm`}>
              {item.todo}
            </span>
          )}
        </div>
      </div>

      <div className="class-body">
        <div className="class-tag-row">
          <span className="class-tag">{item.subject}</span>
          <span className="class-dot">•</span>
          <span className="class-grade">{item.grade}</span>
          <button
            type="button"
            className="class-menu"
            aria-label={`Tùy chọn cho ${item.title}`}
            onClick={(event) => {
              event.stopPropagation()
              onNotify('Menu lớp học sẽ được hoàn thiện ở bước tiếp theo.')
            }}
          >
            <MoreHorizontal size={18} />
          </button>
        </div>

        <h3>
          <button type="button" className="class-title-button" onClick={onOpen}>
            {item.title}
          </button>
        </h3>
        <p className="class-schedule">
          {item.schedule} <span>•</span> {item.teacher}
        </p>

        <div className="class-progress-row">
          <span>Tiến độ</span>
          <strong>{item.progress}%</strong>
        </div>
        <Progress value={item.progress} color={item.accent} className="class-progress" />

        <div className="class-footer">
          <div className="avatar-stack" aria-label={`${item.students} học sinh`}>
            <Avatar name="Minh Anh" size="xs" />
            <Avatar name="Bảo Long" size="xs" />
            <Avatar name="Khánh Linh" size="xs" />
            <span className="avatar-more">+{Math.max(item.students - 3, 0)}</span>
          </div>
          <button
            type="button"
            className="class-open"
            onClick={(event) => {
              event.stopPropagation()
              onOpen()
            }}
          >
            {item.status === 'live' ? 'Vào lớp' : 'Xem lớp'}
            <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </article>
  )
}
