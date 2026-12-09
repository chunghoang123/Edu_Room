import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  MessageSquare,
  Play,
  Users,
  X,
} from 'lucide-react'
import { classIconLabel } from '../data'
import { useDialogFocus } from '../hooks/useDialogFocus'
import type { ClassItem } from '../types'
import { Avatar, Badge, Progress } from './ui'

type DetailTab = 'overview' | 'lessons' | 'students'

const statusText: Record<ClassItem['status'], string> = {
  live: 'Đang diễn ra',
  upcoming: 'Sắp tới',
  done: 'Đã kết thúc',
}

const lessons = [
  { title: 'Khái niệm hàm số và đồ thị', note: 'Đã hoàn thành • 24/24 học sinh', done: true },
  { title: 'Hàm số bậc hai và parabol', note: 'Đang học • 18/24 học sinh tham gia', done: false },
  { title: 'Đỉnh và trục đối xứng', note: 'Mở sau buổi học tiếp theo', done: false },
  { title: 'Bài tập tổng hợp chương II', note: 'Chưa mở', done: false },
]

const studentNames = [
  'Nguyễn Minh Anh',
  'Trần Bảo Long',
  'Lê Khánh Linh',
  'Phạm Gia Huy',
  'Đỗ Thu Trang',
  'Vũ Hoàng Nam',
  'Ngô Quỳnh Chi',
  'Bùi Anh Khoa',
  'Hoàng Mai Chi',
]

export function ClassDetailModal({
  open,
  item,
  onClose,
  onJoin,
  onNotify,
}: {
  open: boolean
  item: ClassItem | null
  onClose: () => void
  onJoin: (item: ClassItem) => void
  onNotify: (message: string) => void
}) {
  const [tab, setTab] = useState<DetailTab>('overview')

  useEffect(() => {
    if (open) setTab('overview')
  }, [open, item?.id])

  const dialogRef = useDialogFocus(open, onClose)

  if (!open || !item) return null

  const completedLessons = Math.max(1, Math.round((item.progress / 100) * lessons.length))

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        ref={dialogRef}
        className="modal-card class-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="class-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`class-detail-cover pattern-${item.pattern}`} style={{ background: item.gradient }}>
          <span className="class-detail-mark">{classIconLabel[item.icon]}</span>
          <button type="button" className="class-detail-close" onClick={onClose} aria-label="Đóng chi tiết lớp">
            <X size={17} />
          </button>
          <div className="class-detail-cover-content">
            <Badge tone={item.status} dot={item.status === 'live'}>
              {statusText[item.status]}
            </Badge>
            <h2 id="class-detail-title">{item.title}</h2>
            <p>{item.teacher} <span>•</span> {item.grade}</p>
          </div>
        </div>

        <div className="class-detail-meta">
          <div>
            <span className="detail-meta-icon"><CalendarDays size={15} /></span>
            <span><small>Lịch học</small><strong>{item.schedule}</strong></span>
          </div>
          <div>
            <span className="detail-meta-icon"><Clock3 size={15} /></span>
            <span><small>Giờ học</small><strong>{item.time}</strong></span>
          </div>
          <div>
            <span className="detail-meta-icon"><Users size={15} /></span>
            <span><small>Học sinh</small><strong>{item.students}/{item.capacity}</strong></span>
          </div>
          <div>
            <span className="detail-meta-icon"><BookOpen size={15} /></span>
            <span><small>Tiến độ</small><strong>{item.progress}%</strong></span>
          </div>
        </div>

        <div className="class-detail-body">
          <div className="filter-tabs filter-tabs-compact class-detail-tabs" role="group" aria-label="Chi tiết lớp học">
            <button type="button" aria-pressed={tab === 'overview'} className={tab === 'overview' ? 'is-active' : ''} onClick={() => setTab('overview')}>
              Tổng quan
            </button>
            <button type="button" aria-pressed={tab === 'lessons'} className={tab === 'lessons' ? 'is-active' : ''} onClick={() => setTab('lessons')}>
              Bài giảng <span>{lessons.length}</span>
            </button>
            <button type="button" aria-pressed={tab === 'students'} className={tab === 'students' ? 'is-active' : ''} onClick={() => setTab('students')}>
              Học sinh <span>{item.students}</span>
            </button>
          </div>

          {tab === 'overview' && (
            <div className="detail-overview-grid">
              <div className="detail-card">
                <div className="detail-card-head">
                  <strong>Tiến độ chương trình</strong>
                  <span>{item.progress}%</span>
                </div>
                <Progress value={item.progress} color={item.accent} />
                <p className="detail-card-caption">
                  Đã hoàn thành {completedLessons}/{lessons.length} bài học của chương này.
                </p>
                <div className="detail-check-list">
                  <span><CheckCircle2 size={14} /> Giáo án và slide đã sẵn sàng</span>
                  <span><CheckCircle2 size={14} /> 18/24 học sinh đã vào lớp</span>
                  <span className="is-pending"><Clock3 size={14} /> 12 bài tập cần chấm</span>
                </div>
              </div>

              <div className="detail-card">
                <div className="detail-card-head">
                  <strong>Hoạt động gần đây</strong>
                  <span className="detail-new">3 mới</span>
                </div>
                <div className="detail-activity-list">
                  <div><span className="activity-dot activity-green" /><span><strong>Minh Anh</strong> đã nộp bài kiểm tra 15 phút</span><small>09:36</small></div>
                  <div><span className="activity-dot activity-blue" /><span><strong>Cô Mai Anh</strong> đã thêm tài liệu mới</span><small>08:15</small></div>
                  <div><span className="activity-dot activity-amber" /><span><strong>Bảo Long</strong> đã đặt câu hỏi trong lớp</span><small>Hôm qua</small></div>
                </div>
              </div>
            </div>
          )}

          {tab === 'lessons' && (
            <div className="detail-lesson-list">
              {lessons.map((lesson, index) => (
                <div className="detail-lesson-row" key={lesson.title}>
                  <span className={`detail-lesson-index ${lesson.done ? 'is-done' : index === completedLessons ? 'is-current' : ''}`}>
                    {lesson.done ? <CheckCircle2 size={15} /> : String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="detail-lesson-copy">
                    <strong>{lesson.title}</strong>
                    <small>{lesson.note}</small>
                  </span>
                  <button type="button" className="detail-lesson-open" onClick={() => onNotify(`Đã mở bài “${lesson.title}”.`)}>
                    <FileText size={14} /> Mở
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'students' && (
            <div>
              <div className="detail-student-grid">
                {studentNames.map((name) => (
                  <div className="detail-student" key={name}>
                    <Avatar name={name} size="sm" />
                    <span><strong>{name}</strong><small>Học sinh</small></span>
                  </div>
                ))}
              </div>
              <button type="button" className="detail-student-more" onClick={() => onNotify('Danh sách học sinh đầy đủ sẽ được mở ở mục Lớp học.')}>
                Xem tất cả {item.students} học sinh <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>

        <div className="class-detail-footer">
          <button type="button" className="button button-muted" onClick={onClose}>
            Đóng
          </button>
          <div>
            <button
              type="button"
              className="button button-muted"
              onClick={() => {
                onNotify(`Đã mở cuộc trò chuyện với ${item.grade}.`)
                onClose()
              }}
            >
              <MessageSquare size={15} /> Nhắn cho lớp
            </button>
            {item.status === 'live' ? (
              <button type="button" className="button button-primary" onClick={() => onJoin(item)}>
                <Play size={15} fill="currentColor" /> Vào lớp
              </button>
            ) : (
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  onNotify('Đã thêm lớp vào lịch cá nhân.')
                  onClose()
                }}
              >
                <CalendarDays size={15} /> Thêm vào lịch
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
