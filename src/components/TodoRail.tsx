import type { LucideIcon } from 'lucide-react'
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  MessageSquare,
  NotebookPen,
  Sparkles,
  UserCheck,
} from 'lucide-react'
import { scheduleItems } from '../data'
import type { TodoItem, TodoType } from '../types'
import { Progress } from './ui'

const todoIcons: Record<TodoType, LucideIcon> = {
  grading: ClipboardCheck,
  attendance: UserCheck,
  feedback: MessageSquare,
  planning: NotebookPen,
}

const todoTones: Record<TodoType, string> = {
  grading: 'coral',
  attendance: 'blue',
  feedback: 'purple',
  planning: 'amber',
}

export function TodoRail({
  tasks,
  onToggle,
  onViewAll,
  onJoinClass,
}: {
  tasks: TodoItem[]
  onToggle: (id: string) => void
  onViewAll: () => void
  onJoinClass: () => void
}) {
  const openTasks = tasks.filter((task) => !task.done).length
  const todayItems = scheduleItems.filter((item) => item.day === 2)

  return (
    <aside className="dashboard-rail">
      <section className="panel todo-panel">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">Hôm nay</span>
            <h2>Việc cần làm</h2>
          </div>
          <span className="panel-count">{openTasks}</span>
        </div>

        <div className="todo-list">
          {tasks.slice(0, 5).map((task) => {
            const Icon = todoIcons[task.type]
            return (
              <div className={`todo-item ${task.done ? 'is-done' : ''}`} key={task.id}>
                <button
                  type="button"
                  className={`todo-check ${task.done ? 'is-checked' : ''}`}
                  onClick={() => onToggle(task.id)}
                  aria-label={task.done ? `Đánh dấu chưa xong: ${task.title}` : `Đánh dấu hoàn thành: ${task.title}`}
                >
                  {task.done && <Check size={12} strokeWidth={3} />}
                </button>
                <span className={`todo-icon todo-icon-${todoTones[task.type]}`}>
                  <Icon size={15} />
                </span>
                <div className="todo-copy">
                  <strong>{task.title}</strong>
                  <span>{task.className}</span>
                  <small className={task.urgent ? 'is-urgent' : ''}>
                    <Clock3 size={11} /> {task.due}
                  </small>
                </div>
              </div>
            )
          })}
        </div>

        <button type="button" className="panel-link" onClick={onViewAll}>
          Xem tất cả bài tập <ArrowUpRight size={14} />
        </button>
      </section>

      <section className="panel schedule-mini">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">Thứ 4, 09/12</span>
            <h2>Lịch hôm nay</h2>
          </div>
          <button type="button" className="panel-head-link" aria-label="Mở lịch dạy" onClick={onJoinClass}>
            <ChevronRight size={17} />
          </button>
        </div>

        <div className="mini-timeline">
          {todayItems.map((item, index) => (
            <div className="mini-event" key={item.id}>
              <div className="mini-event-time">
                <strong>{item.start}</strong>
                <span>{item.end}</span>
              </div>
              <div className="mini-event-line">
                <span style={{ background: item.color }} />
                {index < todayItems.length - 1 && <i />}
              </div>
              <div className="mini-event-copy">
                <strong>{item.title}</strong>
                <span>{item.className} • {item.room}</span>
                {item.status === 'live' && (
                  <button type="button" onClick={onJoinClass}>
                    <span className="live-dot" /> Vào lớp
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="week-progress">
          <div className="week-progress-head">
            <span>Tiến độ tuần này</span>
            <strong>12/15 buổi</strong>
          </div>
          <Progress value={80} color="#0e7c66" />
        </div>
      </section>

      <section className="insight-card">
        <span className="insight-icon">
          <Sparkles size={17} />
        </span>
        <div>
          <strong>Mẹo nhỏ cho buổi học</strong>
          <p>Gửi trước tài liệu 10 phút để học sinh vào lớp đúng giờ hơn.</p>
        </div>
      </section>
    </aside>
  )
}
