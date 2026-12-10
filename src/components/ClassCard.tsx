import { classIconLabel } from '../data'
import { Icon } from './Icon'
import { md3AccentFor, md3GradientFor } from './classGradient'
import type { ClassItem } from '../types'
import { Badge, Progress } from './ui'

const statusText: Record<ClassItem['status'], string> = {
  live: 'Đang diễn ra',
  upcoming: 'Sắp tới',
  done: 'Đã kết thúc',
}

export function ClassCard({
  item,
  roleTheme = 'teacher',
  onOpen,
  onOpenDetail,
}: {
  item: ClassItem
  roleTheme?: 'admin' | 'teacher' | 'student'
  onOpen: () => void
  onOpenDetail?: () => void
}) {
  const isStudent = roleTheme === 'student'

  return (
    <article className={`class-card class-card-${roleTheme}`} onClick={onOpen}>
      <div className={`class-cover pattern-${item.pattern}`} style={{ background: md3GradientFor(`${item.id}-${item.title}`) }}>
        <div className="cover-glow" />
        <span className="class-subject-icon">{classIconLabel[item.icon]}</span>
        <div className="cover-topline">
          <Badge tone={item.status} dot={item.status === 'live'}>
            {statusText[item.status]}
          </Badge>
          {item.status === 'live' && (
            <span className="cover-live-viewers">
              <Icon name="videocam" size={13}  /> {isStudent ? 'Đang học LIVE' : `${item.students} học sinh`}
            </span>
          )}
        </div>
        <div className="cover-bottomline">
          <span className="cover-schedule">
            <Icon name="schedule" size={13}  /> {item.time}
          </span>
          {!isStudent && item.todo > 0 && (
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
            aria-label={`Chi tiết lớp ${item.title}`}
            onClick={(event) => {
              event.stopPropagation()
              ;(onOpenDetail ?? onOpen)()
            }}
          >
            <Icon name="more_horiz" size={18}  />
          </button>
        </div>

        <h3>
          <button type="button" className="class-title-button" onClick={onOpen}>
            {item.title}
          </button>
        </h3>
        <p className="class-schedule">
          {isStudent ? (
            <>
              GV: {item.teacher} <span>•</span> {item.schedule}
            </>
          ) : (
            <>
              {item.schedule} <span>•</span> {item.teacher}
            </>
          )}
        </p>

        <div className="class-progress-row">
          <span>{isStudent ? 'Tiến độ học tập' : 'Tiến độ chương trình'}</span>
          <strong>{item.progress}%</strong>
        </div>
        <Progress value={item.progress} color={md3AccentFor(`${item.id}-${item.title}`)} className="class-progress" />

        <div className="class-footer">
          {isStudent ? (
            <span className="class-student-count">
              <Icon name="school" size={14}  /> {item.teacher}
            </span>
          ) : (
            <span
              className="class-student-count"
              aria-label={`${item.students} trên ${item.capacity} học sinh`}
            >
              <Icon name="group" size={14}  /> {item.students}/{item.capacity} học sinh
            </span>
          )}
          <button
            type="button"
            className="class-open"
            onClick={(event) => {
              event.stopPropagation()
              onOpen()
            }}
          >
            {item.status === 'live'
              ? isStudent
                ? 'Vào học ngay'
                : 'Vào lớp'
              : isStudent
                ? 'Xem lớp học'
                : 'Quản lý lớp'}
            <Icon name="arrow_outward" size={14}  />
          </button>
        </div>
      </div>
    </article>
  )
}
