import { useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { ClassCard } from '../components/ClassCard'
import type { AuthUser, ClassItem } from '../types'

type Filter = 'all' | ClassItem['status']

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tất cả lớp' },
  { key: 'live', label: 'Đang diễn ra' },
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'done', label: 'Đã kết thúc' },
]

export function ClassesPage({
  user,
  classes,
  search,
  onOpenClass,
  onOpenClassDetail,
  onCreate,
}: {
  user: AuthUser
  classes: ClassItem[]
  search: string
  onOpenClass: (item: ClassItem) => void
  onOpenClassDetail: (item: ClassItem) => void
  onCreate: () => void
}) {
  const [filter, setFilter] = useState<Filter>('all')

  const isAdmin = user.role === 'ADMIN'
  const isStudent = user.role === 'STUDENT' || user.role === 'PARENT'
  const roleTheme = isAdmin ? 'admin' : isStudent ? 'student' : 'teacher'
  const canCreateClass = !isStudent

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
  const avgProgress =
    classes.length > 0
      ? Math.round(classes.reduce((sum, item) => sum + item.progress, 0) / classes.length)
      : 0

  const eyebrow = isAdmin
    ? 'Cổng Quản trị'
    : isStudent
      ? 'Góc học tập'
      : 'Không gian giảng dạy'

  const heading = isAdmin
    ? 'Lớp học toàn trường'
    : isStudent
      ? 'Lớp học của tôi'
      : 'Lớp đang dạy'

  const description = isAdmin
    ? 'Giám sát tất cả lớp học đang vận hành trong tổ chức.'
    : isStudent
      ? 'Danh sách các lớp bạn đã ghi danh, giáo viên phụ trách và tiến độ học tập.'
      : 'Quản lý tất cả lớp đang dạy, lớp sắp tới và lớp đã kết thúc.'

  return (
    <div className="page classes-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{heading}</h1>
          <p>{description}</p>
        </div>
        {canCreateClass && (
          <button type="button" className="button button-primary" onClick={onCreate}>
            <Icon name="add" size={17}  /> Tạo lớp học
          </button>
        )}
      </div>

      <div className="classes-summary">
        <div>
          <span className="summary-icon summary-green">
            {isStudent ? <Icon name="menu_book" size={18}  /> : <Icon name="group" size={18}  />}
          </span>
          <strong>{classes.length}</strong>
          <small>{isStudent ? 'lớp đã ghi danh' : isAdmin ? 'lớp toàn trường' : 'lớp đang dạy'}</small>
        </div>
        {isStudent ? (
          <div>
            <span className="summary-icon summary-blue">
              <Icon name="trending_up" size={18}  />
            </span>
            <strong>{avgProgress}%</strong>
            <small>tiến độ học tập TB</small>
          </div>
        ) : (
          <div>
            <span className="summary-icon summary-blue">
              <Icon name="group" size={18}  />
            </span>
            <strong>{studentCount}</strong>
            <small>lượt học sinh</small>
          </div>
        )}
        <div>
          <span className="summary-icon summary-coral">
            <Icon name="videocam" size={18}  />
          </span>
          <strong>{liveCount}</strong>
          <small>lớp đang diễn ra</small>
        </div>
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
              roleTheme={roleTheme}
              onOpen={() => onOpenClass(item)}
              onOpenDetail={() => onOpenClassDetail(item)}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">
            <Icon name="group" size={22}  />
          </div>
          <h3>Chưa có lớp học phù hợp</h3>
          <p>
            {canCreateClass
              ? 'Thử đổi bộ lọc hoặc tạo lớp học mới.'
              : 'Thử đổi bộ lọc hoặc từ khóa tìm kiếm.'}
          </p>
        </div>
      )}
    </div>
  )
}
