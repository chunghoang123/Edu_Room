import { useMemo, useState } from 'react'
import { Plus, Users, Video } from 'lucide-react'
import { ClassCard } from '../components/ClassCard'
import type { ClassItem } from '../types'

type Filter = 'all' | ClassItem['status']

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả lớp' },
  { key: 'live', label: 'Đang diễn ra' },
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'done', label: 'Đã kết thúc' },
]

export function ClassesPage({
  classes,
  search,
  onOpenClass,
  onCreate,
  onNotify,
}: {
  classes: ClassItem[]
  search: string
  onOpenClass: (item: ClassItem) => void
  onCreate: () => void
  onNotify: (message: string) => void
}) {
  const [filter, setFilter] = useState<Filter>('all')

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return classes.filter((item) => {
      const matchesFilter = filter === 'all' || item.status === filter
      const matchesSearch =
        !term ||
        [item.title, item.subject, item.grade, item.teacher]
          .join(' ')
          .toLowerCase()
          .includes(term)
      return matchesFilter && matchesSearch
    })
  }, [classes, filter, search])

  const liveCount = classes.filter((item) => item.status === 'live').length
  const studentCount = classes.reduce((total, item) => total + item.students, 0)

  return (
    <div className="page classes-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Không gian lớp học</span>
          <h1>Lớp học</h1>
          <p>Quản lý tất cả lớp đang dạy, lớp sắp tới và lớp đã kết thúc.</p>
        </div>
        <button type="button" className="button button-primary" onClick={onCreate}>
          <Plus size={17} /> Tạo lớp học
        </button>
      </div>

      <div className="classes-summary">
        <div><span className="summary-icon summary-green"><Users size={18} /></span><strong>{classes.length}</strong><small>lớp học</small></div>
        <div><span className="summary-icon summary-blue"><Users size={18} /></span><strong>{studentCount}</strong><small>lượt học sinh</small></div>
        <div><span className="summary-icon summary-coral"><Video size={18} /></span><strong>{liveCount}</strong><small>lớp đang diễn ra</small></div>
      </div>

      <div className="classes-toolbar">
        <div className="filter-tabs" role="group" aria-label="Lọc lớp học">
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
        {search && <span className="search-caption">Đang tìm: “{search}”</span>}
      </div>

      {visible.length > 0 ? (
        <div className="class-grid class-grid-wide">
          {visible.map((item) => (
            <ClassCard
              key={item.id}
              item={item}
              onOpen={() => onOpenClass(item)}
              onNotify={onNotify}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon"><Users size={22} /></div>
          <h3>Chưa có lớp học phù hợp</h3>
          <p>Thử đổi bộ lọc hoặc tạo lớp học mới.</p>
        </div>
      )}
    </div>
  )
}
