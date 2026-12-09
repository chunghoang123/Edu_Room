import { useEffect, useState } from 'react'
import { CalendarDays, Clock3, Plus, Sparkles, X } from 'lucide-react'
import { useDialogFocus } from '../hooks/useDialogFocus'
import type { CreateClassInput } from '../types'

const subjects = ['Toán học', 'Vật lý', 'Tiếng Anh', 'Ngữ văn', 'Hóa học', 'Lịch sử']
const grades = ['Lớp 10A1', 'Lớp 11B2', 'Lớp 12C1', 'Lớp tự chọn']

export function CreateClassModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean
  onClose: () => void
  onCreate: (input: CreateClassInput) => void
}) {
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState(subjects[0])
  const [grade, setGrade] = useState(grades[0])
  const [time, setTime] = useState('08:30 – 09:45')

  useEffect(() => {
    if (!open) return
    setTitle('')
    setSubject(subjects[0])
    setGrade(grades[0])
    setTime('08:30 – 09:45')
  }, [open])

  const dialogRef = useDialogFocus(open, onClose)

  if (!open) return null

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
              <Sparkles size={13} /> Tạo không gian mới
            </span>
            <h2 id="create-class-title">Tạo lớp học</h2>
            <p>Điền thông tin cơ bản, bạn có thể mời học sinh sau.</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!title.trim()) return
            onCreate({ title: title.trim(), subject, grade, time })
          }}
        >
          <label className="form-field">
            <span>Tên lớp học</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Ví dụ: Toán 10 – Ôn tập giữa kỳ"
              autoFocus
            />
          </label>

          <div className="form-row">
            <label className="form-field">
              <span>Môn học</span>
              <select value={subject} onChange={(event) => setSubject(event.target.value)}>
                {subjects.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Lớp</span>
              <select value={grade} onChange={(event) => setGrade(event.target.value)}>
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
                <CalendarDays size={15} />
                <input value="Thứ 2, 4, 6" readOnly />
              </span>
            </label>
            <label className="form-field">
              <span>Giờ học</span>
              <span className="input-with-icon">
                <Clock3 size={15} />
                <input value={time} onChange={(event) => setTime(event.target.value)} />
              </span>
            </label>
          </div>

          <div className="modal-note">
            <span>Gợi ý</span>
            Đặt tên lớp theo môn + mục tiêu để học sinh dễ nhận biết.
          </div>

          <div className="modal-actions">
            <button type="button" className="button button-muted" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="button button-primary" disabled={!title.trim()}>
              <Plus size={16} /> Tạo lớp học
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
