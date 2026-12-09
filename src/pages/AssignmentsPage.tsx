import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  MoreHorizontal,
  Plus,
  Search,
  Timer,
} from 'lucide-react'
import type { Assignment, AssignmentStatus } from '../types'
import { Badge, Progress } from '../components/ui'

type Filter = 'all' | AssignmentStatus

const statusMeta: Record<AssignmentStatus, { label: string; tone: 'grading' | 'open' | 'closed' }> = {
  grading: { label: 'Cần chấm', tone: 'grading' },
  open: { label: 'Đang mở', tone: 'open' },
  closed: { label: 'Đã đóng', tone: 'closed' },
}

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'grading', label: 'Cần chấm' },
  { key: 'open', label: 'Đang mở' },
  { key: 'closed', label: 'Đã đóng' },
]

export function AssignmentsPage({
  assignments,
  onNotify,
}: {
  assignments: Assignment[]
  onNotify: (message: string) => void
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return assignments.filter((item) => {
      const matchesFilter = filter === 'all' || item.status === filter
      const matchesSearch =
        !term || [item.title, item.className, item.type].join(' ').toLowerCase().includes(term)
      return matchesFilter && matchesSearch
    })
  }, [assignments, filter, search])

  const gradingCount = assignments.filter((item) => item.status === 'grading').length
  const submitted = assignments.reduce((total, item) => total + item.submitted, 0)
  const total = assignments.reduce((sum, item) => sum + item.total, 0)

  return (
    <div className="page assignments-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Đánh giá &amp; phản hồi</span>
          <h1>Bài tập</h1>
          <p>Quản lý bài nộp, chấm điểm và phản hồi cho học sinh ở một nơi.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button button-muted" onClick={() => onNotify('Ngân hàng đề sẽ được hoàn thiện ở bước tiếp theo.')}>
            <ClipboardCheck size={16} /> Ngân hàng đề
          </button>
          <button type="button" className="button button-primary" onClick={() => onNotify('Form tạo bài tập sẽ được hoàn thiện ở bước tiếp theo.')}>
            <Plus size={17} /> Tạo bài tập
          </button>
        </div>
      </div>

      <div className="assignment-summary">
        <article className="assignment-stat stat-coral">
          <span><ClipboardCheck size={18} /></span>
          <div><strong>{gradingCount}</strong><small>bài cần chấm</small></div>
        </article>
        <article className="assignment-stat stat-green">
          <span><CheckCircle2 size={18} /></span>
          <div><strong>{submitted}/{total}</strong><small>bài đã nộp</small></div>
        </article>
        <article className="assignment-stat stat-amber">
          <span><Timer size={18} /></span>
          <div><strong>5</strong><small>sắp đến hạn</small></div>
        </article>
        <article className="assignment-stat stat-blue">
          <span><ArrowUpRight size={18} /></span>
          <div><strong>87%</strong><small>tỉ lệ nộp đúng hạn</small></div>
        </article>
      </div>

      <section className="panel assignment-panel">
        <div className="assignment-toolbar">
          <div className="filter-tabs filter-tabs-compact" role="group" aria-label="Lọc bài tập">
            {filters.map((item) => (
              <button
                type="button"
                key={item.key}
                aria-pressed={filter === item.key}
                className={filter === item.key ? 'is-active' : ''}
                onClick={() => setFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="inline-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm bài tập..."
              aria-label="Tìm bài tập"
            />
          </label>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Bài tập</th>
                <th>Lớp</th>
                <th>Hạn nộp</th>
                <th>Tiến độ</th>
                <th>Trạng thái</th>
                <th aria-label="Hành động" />
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const meta = statusMeta[item.status]
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="assignment-name">
                        <span className={`assignment-icon assignment-icon-${item.status}`}>
                          <ClipboardCheck size={16} />
                        </span>
                        <span>
                          <strong>{item.title}</strong>
                          <small>{item.type}</small>
                        </span>
                      </div>
                    </td>
                    <td><span className="table-class">{item.className}</span></td>
                    <td><span className={item.due.includes('Hôm nay') ? 'due-urgent' : ''}><Clock3 size={13} /> {item.due}</span></td>
                    <td>
                      <div className="table-progress">
                        <Progress value={(item.submitted / item.total) * 100} color={item.status === 'grading' ? '#f26b5b' : '#0e7c66'} />
                        <span>{item.submitted}/{item.total}</span>
                      </div>
                    </td>
                    <td><Badge tone={meta.tone} dot>{meta.label}</Badge></td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="table-action"
                          onClick={() => onNotify(`Đã mở bài “${item.title}”. Trang chấm bài sẽ được hoàn thiện ở bước tiếp theo.`)}
                        >
                          {item.status === 'grading' ? 'Chấm bài' : 'Xem'}
                        </button>
                        <button
                          type="button"
                          className="table-more"
                          aria-label={`Tùy chọn cho ${item.title}`}
                          onClick={() => onNotify('Menu bài tập sẽ được hoàn thiện ở bước tiếp theo.')}
                        >
                          <MoreHorizontal size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {visible.length === 0 && (
          <div className="empty-state empty-state-inline">
            <h3>Không tìm thấy bài tập</h3>
            <p>Thử đổi bộ lọc hoặc từ khóa tìm kiếm.</p>
          </div>
        )}
      </section>
    </div>
  )
}
