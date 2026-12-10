import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { useDialogFocus } from '../hooks/useDialogFocus'
import type { ClassMode, CreateClassInput } from '../types'

const subjects = ['Toán học', 'Vật lý', 'Tiếng Anh', 'Ngữ văn', 'Hóa học', 'Lịch sử']
const grades = ['Lớp 10A1', 'Lớp 11B2', 'Lớp 12C1', 'Lớp tự chọn']

export function CreateClassModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean
  onClose: () => void
  onCreate: (input: CreateClassInput) => Promise<void> | void
}) {
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState(subjects[0])
  const [grade, setGrade] = useState(grades[0])
  const [schedule, setSchedule] = useState('Thứ 2, 4, 6')
  const [time, setTime] = useState('08:30 – 09:45')
  const [capacity, setCapacity] = useState(30)
  const [mode, setMode] = useState<ClassMode>('ONLINE')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setTitle('')
    setSubject(subjects[0])
    setGrade(grades[0])
    setSchedule('Thứ 2, 4, 6')
    setTime('08:30 – 09:45')
    setCapacity(30)
    setMode('ONLINE')
    setSubmitting(false)
  }, [open])

  const dialogRef = useDialogFocus(open, onClose)

  if (!open) return null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim() || submitting) return
    setSubmitting(true)
    try {
      await onCreate({
        title: title.trim(),
        subject,
        grade,
        schedule: schedule.trim() || 'Thứ 2, 4, 6',
        time: time.trim() || '08:30 – 09:45',
        capacity: Number.isFinite(capacity) && capacity > 0 ? Math.min(500, Math.max(1, capacity)) : 30,
        mode,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-class-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="modal-kicker">
              <Icon name="auto_awesome" size={13}  /> Tạo không gian mới
            </span>
            <h2 id="create-class-title">Tạo lớp học</h2>
            <p>Điền thông tin cơ bản, bạn có thể mời học sinh sau.</p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="Đóng"
            disabled={submitting}
          >
            <Icon name="close" size={18}  />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <label className="form-field">
            <span>Tên lớp học</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ví dụ: Toán 10 – Ôn tập giữa kỳ"
              autoFocus
              disabled={submitting}
              required
            />
          </label>

          <div className="form-row">
            <label className="form-field">
              <span>Môn học</span>
              <select
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                disabled={submitting}
              >
                {subjects.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Khối / Lớp</span>
              <select
                value={grade}
                onChange={(event) => setGrade(event.target.value)}
                disabled={submitting}
              >
                {grades.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="form-row">
            <label className="form-field">
              <span>Lịch học</span>
              <span className="input-with-icon">
                <Icon name="calendar_month" size={15}  />
                <input
                  value={schedule}
                  onChange={(event) => setSchedule(event.target.value)}
                  placeholder="Thứ 2, 4, 6"
                  disabled={submitting}
                />
              </span>
            </label>
            <label className="form-field">
              <span>Giờ học</span>
              <span className="input-with-icon">
                <Icon name="schedule" size={15}  />
                <input
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                  placeholder="08:30 – 09:45"
                  disabled={submitting}
                  required
                />
              </span>
            </label>
          </div>

          <div className="form-row">
            <label className="form-field">
              <span>Sĩ số tối đa</span>
              <span className="input-with-icon">
                <Icon name="group" size={15}  />
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={capacity}
                  onChange={(event) => setCapacity(Number(event.target.value))}
                  disabled={submitting}
                />
              </span>
            </label>
            <label className="form-field">
              <span>Hình thức học</span>
              <span className="input-with-icon">
                <Icon name="language" size={15}  />
                <select
                  value={mode}
                  onChange={(event) => setMode(event.target.value as ClassMode)}
                  disabled={submitting}
                >
                  <option value="ONLINE">Trực tuyến (ONLINE)</option>
                  <option value="HYBRID">Kết hợp (HYBRID)</option>
                </select>
              </span>
            </label>
          </div>

          <div className="modal-note">
            <span>Gợi ý</span>
            Đặt tên lớp theo môn + mục tiêu để học sinh dễ nhận biết.
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="button button-muted"
              onClick={onClose}
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="button button-primary"
              disabled={!title.trim() || !time.trim() || submitting}
            >
              <Icon name="add" size={16}  /> {submitting ? 'Đang tạo...' : 'Tạo lớp học'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
