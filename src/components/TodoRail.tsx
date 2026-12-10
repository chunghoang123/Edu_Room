import { useState, type FormEvent } from 'react'
import { Icon } from './Icon'
import type { CreateTodoInput, ScheduleItem, TodoItem, TodoType } from '../types'
import { Progress } from './ui'

const todoIcons: Record<TodoType, string> = {
  grading: 'assignment_turned_in',
  attendance: 'person_check',
  feedback: 'chat_bubble',
  planning: 'edit_note',
}

const todoTones: Record<TodoType, string> = {
  grading: 'coral',
  attendance: 'blue',
  feedback: 'purple',
  planning: 'amber',
}

export function TodoRail({
  tasks,
  todayItems,
  todayLabel,
  weekCompleted,
  weekTotal,
  onToggle,
  onAddTodo,
  onDeleteTodo,
  onViewAll,
  onOpenSchedule,
  onEnterSession,
}: {
  tasks: TodoItem[]
  todayItems: ScheduleItem[]
  todayLabel: string
  weekCompleted: number
  weekTotal: number
  onToggle: (id: string) => void
  onAddTodo: (input: CreateTodoInput) => Promise<void>
  onDeleteTodo: (id: string) => Promise<void>
  onViewAll: () => void
  onOpenSchedule: () => void
  onEnterSession: (sessionId: string) => void
}) {
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [dueLabel, setDueLabel] = useState('')
  const [urgent, setUrgent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const openTasks = tasks.filter((task) => !task.done).length
  const weekPercent = weekTotal > 0 ? Math.round((weekCompleted / weekTotal) * 100) : 0

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim() || submitting) return
    setSubmitting(true)
    try {
      await onAddTodo({
        title: title.trim(),
        dueLabel: dueLabel.trim() || undefined,
        urgent,
        type: 'planning',
      })
      setTitle('')
      setDueLabel('')
      setUrgent(false)
      setAdding(false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <aside className="dashboard-rail">
      <section className="panel todo-panel">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">Hôm nay</span>
            <h2>Việc cần làm</h2>
          </div>
          <div className="panel-head-actions">
            <span className="panel-count">{openTasks}</span>
            <button
              type="button"
              className="panel-head-link"
              aria-label={adding ? 'Đóng biểu mẫu thêm việc' : 'Thêm việc cần làm'}
              onClick={() => setAdding((current) => !current)}
            >
              {adding ? <Icon name="close" size={16}  /> : <Icon name="add" size={16}  />}
            </button>
          </div>
        </div>

        {adding && (
          <form className="todo-create-form" onSubmit={handleCreate}>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Tên việc cần làm..."
              autoFocus
              disabled={submitting}
              required
            />
            <div className="todo-create-row">
              <input
                value={dueLabel}
                onChange={(event) => setDueLabel(event.target.value)}
                placeholder="Hạn (vd: 17:00 hôm nay)"
                disabled={submitting}
              />
              <label className="todo-urgent-check">
                <input
                  type="checkbox"
                  checked={urgent}
                  onChange={(event) => setUrgent(event.target.checked)}
                  disabled={submitting}
                />
                Gấp
              </label>
            </div>
            <div className="todo-create-actions">
              <button
                type="button"
                className="button button-muted"
                onClick={() => setAdding(false)}
                disabled={submitting}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={!title.trim() || submitting}
              >
                {submitting ? 'Đang thêm...' : 'Thêm việc'}
              </button>
            </div>
          </form>
        )}

        <div className="todo-list">
          {tasks.length === 0 && (
            <div className="day-empty">Chưa có việc cần làm. Nhấn + để thêm mới.</div>
          )}
          {tasks.slice(0, 6).map((task) => {
            const iconName = todoIcons[task.type] ?? 'edit_note'
            return (
              <div className={`todo-item ${task.done ? 'is-done' : ''}`} key={task.id}>
                <button
                  type="button"
                  className={`todo-check ${task.done ? 'is-checked' : ''}`}
                  onClick={() => onToggle(task.id)}
                  aria-label={
                    task.done
                      ? `Đánh dấu chưa xong: ${task.title}`
                      : `Đánh dấu hoàn thành: ${task.title}`
                  }
                >
                  {task.done && <Icon name="check" size={12}  />}
                </button>
                <span className={`todo-icon todo-icon-${todoTones[task.type] ?? 'amber'}`}>
                  <Icon name={iconName} size={15} />
                </span>
                <div className="todo-copy">
                  <strong>{task.title}</strong>
                  {task.className && <span>{task.className}</span>}
                  <small className={task.urgent ? 'is-urgent' : ''}>
                    <Icon name="schedule" size={11}  /> {task.due}
                  </small>
                </div>
                <button
                  type="button"
                  className="todo-delete"
                  aria-label={`Xóa việc: ${task.title}`}
                  title="Xóa việc"
                  onClick={() => {
                    void onDeleteTodo(task.id)
                  }}
                >
                  <Icon name="delete" size={14}  />
                </button>
              </div>
            )
          })}
        </div>

        <button type="button" className="panel-link" onClick={onViewAll}>
          Xem tất cả bài tập <Icon name="arrow_outward" size={14}  />
        </button>
      </section>

      <section className="panel schedule-mini">
        <div className="panel-head">
          <div>
            <span className="panel-kicker">{todayLabel}</span>
            <h2>Lịch hôm nay</h2>
          </div>
          <button
            type="button"
            className="panel-head-link"
            aria-label="Mở lịch dạy"
            onClick={onOpenSchedule}
          >
            <Icon name="chevron_right" size={17}  />
          </button>
        </div>

        <div className="mini-timeline">
          {todayItems.length === 0 && <div className="day-empty">Hôm nay không có buổi học.</div>}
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
                <span>
                  {item.className} • {item.room}
                </span>
                {item.status === 'live' && (
                  <button type="button" onClick={() => onEnterSession(item.id)}>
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
            <strong>
              {weekCompleted}/{weekTotal} buổi
            </strong>
          </div>
          <Progress value={weekPercent} color="#0e7c66" />
        </div>
      </section>

      <section className="insight-card">
        <span className="insight-icon">
          <Icon name="auto_awesome" size={17}  />
        </span>
        <div>
          <strong>Mẹo nhỏ cho buổi học</strong>
          <p>Gửi trước tài liệu 10 phút để học sinh vào lớp đúng giờ hơn.</p>
        </div>
      </section>
    </aside>
  )
}
