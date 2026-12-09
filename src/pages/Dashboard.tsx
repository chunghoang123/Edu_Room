import { useMemo, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowUpRight,
  ClipboardCheck,
  GraduationCap,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react'
import { ClassCard } from '../components/ClassCard'
import { TodoRail } from '../components/TodoRail'
import { UpcomingHero } from '../components/UpcomingHero'
import { SectionHeading } from '../components/ui'
import type { ClassItem, TodoItem } from '../types'

type ClassFilter = 'all' | 'live' | 'upcoming' | 'done'

const filters: { key: ClassFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'live', label: 'Đang diễn ra' },
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'done', label: 'Đã kết thúc' },
]

function StatCard({
  icon: Icon,
  label,
  value,
  note,
  tone,
}: {
  icon: LucideIcon
  label: string
  value: string
  note: string
  tone: 'green' | 'blue' | 'coral' | 'amber'
}) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <span className="stat-icon">
        <Icon size={18} />
      </span>
      <div>
        <span className="stat-label">{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </article>
  )
}

export function Dashboard({
  classes,
  tasks,
  search,
  onToggleTask,
  onOpenClass,
  onCreate,
  onOpenClasses,
  onOpenAssignments,
  onJoinClass,
  onNotify,
}: {
  classes: ClassItem[]
  tasks: TodoItem[]
  search: string
  onToggleTask: (id: string) => void
  onOpenClass: (item: ClassItem) => void
  onCreate: () => void
  onOpenClasses: () => void
  onOpenAssignments: () => void
  onJoinClass: () => void
  onNotify: (message: string) => void
}) {
  const [filter, setFilter] = useState<ClassFilter>('all')

  const visibleClasses = useMemo(() => {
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
    <div className="page dashboard-page">
      <div className="page-heading dashboard-heading">
        <div>
          <div className="eyebrow-row">
            <span className="eyebrow">Thứ 4, 09/12/2026</span>
            <span className="eyebrow-chip">
              <Sparkles size={12} /> 3 buổi dạy hôm nay
            </span>
          </div>
          <h1>
            Chào buổi sáng, thầy Chung <span className="wave">👋</span>
          </h1>
          <p>Một ngày nhẹ nhàng, bắt đầu bằng việc quan trọng nhất.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button button-muted" onClick={onOpenAssignments}>
            <ClipboardCheck size={16} /> Giao bài tập
          </button>
          <button type="button" className="button button-primary" onClick={onCreate}>
            <Plus size={17} /> Tạo lớp học
          </button>
        </div>
      </div>

      <UpcomingHero
        onJoin={onJoinClass}
        onPreview={() => onNotify('Bản xem trước bài giảng sẽ được hoàn thiện ở bước tiếp theo.')}
      />

      <div className="stat-grid">
        <StatCard icon={Users} label="Lớp đang dạy" value={String(classes.length)} note={`${liveCount} lớp đang diễn ra`} tone="green" />
        <StatCard icon={GraduationCap} label="Học sinh" value={String(studentCount)} note="12 học sinh mới" tone="blue" />
        <StatCard icon={ClipboardCheck} label="Bài cần chấm" value="2" note="1 bài quá hạn" tone="coral" />
        <StatCard icon={TrendingUp} label="Tỉ lệ tham gia" value="92%" note="+4.2% so với tuần trước" tone="amber" />
      </div>

      <div className="dashboard-layout">
        <div className="dashboard-main">
          <section className="classes-section">
            <SectionHeading
              title="Lớp học của bạn"
              subtitle={search ? `Kết quả cho “${search}”` : 'Tiếp tục nơi bạn đã dừng lại'}
              action={
                <button type="button" className="text-link" onClick={onOpenClasses}>
                  Xem tất cả <ArrowUpRight size={14} />
                </button>
              }
            />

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
                  {item.key === 'all' && <span>{classes.length}</span>}
                </button>
              ))}
            </div>

            {visibleClasses.length > 0 ? (
              <div className="class-grid">
                {visibleClasses.slice(0, 6).map((item) => (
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
                <div className="empty-icon">
                  <Users size={22} />
                </div>
                <h3>Chưa có lớp học phù hợp</h3>
                <p>Thử đổi bộ lọc hoặc tìm kiếm với từ khóa khác.</p>
              </div>
            )}
          </section>
        </div>

        <TodoRail
          tasks={tasks}
          onToggle={onToggleTask}
          onViewAll={onOpenAssignments}
          onJoinClass={onJoinClass}
        />
      </div>
    </div>
  )
}
