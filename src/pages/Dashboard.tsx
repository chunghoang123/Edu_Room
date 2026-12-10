import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../components/Icon'
import { fetchMyConsents, fetchStudentAttendanceReport } from '../api/client'
import { ClassCard } from '../components/ClassCard'
import { TodoRail } from '../components/TodoRail'
import { UpcomingHero } from '../components/UpcomingHero'
import { Progress, SectionHeading } from '../components/ui'
import type {
  Assignment,
  AuthUser,
  ClassItem,
  CreateTodoInput,
  ScheduleItem,
  StudentAttendanceReport,
  TodoItem,
} from '../types'

type ClassFilter = 'all' | 'live' | 'upcoming' | 'done'

const filters: { key: ClassFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'live', label: 'Đang diễn ra' },
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'done', label: 'Đã kết thúc' },
]

function greetingForHour(hour: number): string {
  if (hour < 12) return 'Chào buổi sáng'
  if (hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

function StatCard({
  icon: iconName,
  label,
  value,
  note,
  tone,
}: {
  icon: string
  label: string
  value: string
  note: string
  tone: 'green' | 'blue' | 'coral' | 'amber'
}) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <span className="stat-icon">
        <Icon name={iconName} size={18} />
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
  user,
  organizationName,
  classes,
  assignments,
  tasks,
  todaySchedule,
  nextSession,
  matchedNextClass,
  todayLabel,
  todayFullLabel,
  weekCompleted,
  weekTotal,
  search,
  onToggleTask,
  onAddTodo,
  onDeleteTodo,
  onOpenClass,
  onOpenClassDetail,
  onCreate,
  onOpenClasses,
  onOpenAssignments,
  onOpenSchedule,
  onOpenAdmin,
  onOpenAccount,
  onJoinNextSession,
  onEnterSession,
}: {
  user: AuthUser
  organizationName: string
  classes: ClassItem[]
  assignments: Assignment[]
  tasks: TodoItem[]
  todaySchedule: ScheduleItem[]
  nextSession: ScheduleItem | null
  matchedNextClass: ClassItem | null
  todayLabel: string
  todayFullLabel: string
  weekCompleted: number
  weekTotal: number
  search: string
  onToggleTask: (id: string) => void
  onAddTodo: (input: CreateTodoInput) => Promise<void>
  onDeleteTodo: (id: string) => Promise<void>
  onOpenClass: (item: ClassItem) => void
  onOpenClassDetail: (item: ClassItem) => void
  onCreate: () => void
  onOpenClasses: () => void
  onOpenAssignments: () => void
  onOpenSchedule: () => void
  onOpenAdmin: () => void
  onOpenAccount: () => void
  onJoinNextSession: () => void
  onEnterSession: (sessionId: string) => void
}) {
  const [filter, setFilter] = useState<ClassFilter>('all')
  const [hour] = useState(() => new Date().getHours())
  const [studentReport, setStudentReport] = useState<StudentAttendanceReport | null>(null)
  const [recordingConsent, setRecordingConsent] = useState<boolean | null>(null)

  const isAdmin = user.role === 'ADMIN'
  const isStudent = user.role === 'STUDENT' || user.role === 'PARENT'
  const roleTheme = isAdmin ? 'admin' : isStudent ? 'student' : 'teacher'

  // Fetch real student attendance & BR-10 consent only for student dashboard.
  useEffect(() => {
    if (!isStudent) return
    let cancelled = false
    fetchStudentAttendanceReport(user.id)
      .then((report) => {
        if (!cancelled) setStudentReport(report)
      })
      .catch(() => {
        if (!cancelled) setStudentReport(null)
      })
    fetchMyConsents()
      .then((list) => {
        if (cancelled) return
        const globalRecording = list.find(
          (item) => item.purpose === 'RECORDING' && item.sessionId === null,
        )
        const latest = globalRecording ?? list.find((item) => item.purpose === 'RECORDING')
        setRecordingConsent(Boolean(latest?.granted))
      })
      .catch(() => {
        if (!cancelled) setRecordingConsent(false)
      })
    return () => {
      cancelled = true
    }
  }, [isStudent, user.id])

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
  const totalCapacity = classes.reduce((total, item) => total + item.capacity, 0)
  const avgProgress =
    classes.length > 0
      ? Math.round(classes.reduce((sum, item) => sum + item.progress, 0) / classes.length)
      : 0

  const gradingCount = assignments.filter((a) => a.status === 'grading').length
  const openAssignments = assignments.filter((a) => a.status === 'open')
  const lateSubmissionsTotal = assignments.reduce((sum, a) => sum + (a.lateCount ?? 0), 0)
  const weekPercent = weekTotal > 0 ? Math.round((weekCompleted / weekTotal) * 100) : 0
  const greeting = greetingForHour(hour)

  // =========================================================================
  // 1. STUDENT DASHBOARD — "Góc học tập"
  // =========================================================================
  if (isStudent) {
    const attendanceRateText =
      studentReport && studentReport.sessionCount > 0
        ? `${Math.round(studentReport.attendanceRate)}%`
        : '—'
    const attendanceNote =
      studentReport && studentReport.sessionCount > 0
        ? `${studentReport.present + studentReport.late}/${studentReport.sessionCount} buổi tham gia`
        : 'Chưa có dữ liệu điểm danh'

    return (
      <div className="page dashboard-page dashboard-student">
        <div className="page-heading dashboard-heading">
          <div>
            <div className="eyebrow-row">
              <span className="eyebrow">{todayFullLabel}</span>
              <span className="eyebrow-chip">
                <Icon name="auto_awesome" size={12}  />{' '}
                {todaySchedule.length > 0
                  ? `${todaySchedule.length} buổi học hôm nay`
                  : 'Hôm nay không có lịch học'}
              </span>
            </div>
            <h1>
              {greeting}, {user.fullName} <span className="wave">👋</span>
            </h1>
            <p>Góc học tập cá nhân — vào lớp đúng giờ, hoàn thành bài tập và theo dõi chuyên cần.</p>
          </div>
          <div className="heading-actions">
            <button type="button" className="button button-muted" onClick={onOpenSchedule}>
              <Icon name="calendar_month" size={16}  /> Thời khóa biểu
            </button>
            <button type="button" className="button button-primary" onClick={onOpenAssignments}>
              <Icon name="assignment_turned_in" size={16}  /> Bài tập của tôi
            </button>
          </div>
        </div>

        <UpcomingHero
          nextSession={nextSession}
          matchedClass={matchedNextClass}
          user={user}
          onJoin={onJoinNextSession}
          onOpenSchedule={onOpenSchedule}
        />

        <div className="stat-grid">
          <StatCard
            icon="menu_book"
            label="Lớp đang học"
            value={String(classes.length)}
            note={`${liveCount} lớp đang diễn ra`}
            tone="green"
          />
          <StatCard
            icon="person_check"
            label="Tỷ lệ chuyên cần"
            value={attendanceRateText}
            note={attendanceNote}
            tone="blue"
          />
          <StatCard
            icon="assignment_turned_in"
            label="Bài tập cần nộp"
            value={String(openAssignments.length)}
            note={`${assignments.length} bài tập tất cả`}
            tone="coral"
          />
          <StatCard
            icon="calendar_month"
            label="Buổi học hôm nay"
            value={String(todaySchedule.length)}
            note={`${weekCompleted}/${weekTotal} buổi tuần này`}
            tone="amber"
          />
        </div>

        <div className="dashboard-layout">
          <div className="dashboard-main">
            {/* Quick Homework Panel */}
            <section className="panel student-homework-panel">
              <div className="panel-head">
                <div>
                  <span className="panel-kicker">Ưu tiên hoàn thành</span>
                  <h2>Bài tập cần nộp</h2>
                </div>
                <button type="button" className="text-link" onClick={onOpenAssignments}>
                  Xem tất cả <Icon name="arrow_outward" size={14}  />
                </button>
              </div>

              {openAssignments.length === 0 ? (
                <div className="student-homework-empty">
                  <Icon name="check_circle" size={20}  />
                  <span>Tuyệt vời! Bạn không có bài tập nào đang chờ nộp.</span>
                </div>
              ) : (
                <div className="student-homework-list">
                  {openAssignments.slice(0, 4).map((item) => (
                    <div className="student-homework-row" key={item.id}>
                      <div className="student-homework-copy">
                        <strong>{item.title}</strong>
                        <span>
                          {item.className} • {item.type}
                        </span>
                        <small>
                          <Icon name="schedule" size={12}  /> Hạn nộp: {item.due}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="button button-primary student-homework-cta"
                        onClick={onOpenAssignments}
                      >
                        Nộp bài <Icon name="arrow_forward" size={14}  />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Student's Classes */}
            <section className="classes-section">
              <SectionHeading
                title="Lớp học của tôi"
                subtitle={search ? `Kết quả cho “${search}”` : 'Các lớp bạn đã ghi danh'}
                action={
                  <button type="button" className="text-link" onClick={onOpenClasses}>
                    Xem tất cả <Icon name="arrow_outward" size={14}  />
                  </button>
                }
              />

              {visibleClasses.length > 0 ? (
                <div className="class-grid">
                  {visibleClasses.slice(0, 4).map((item) => (
                    <ClassCard
                      key={item.id}
                      item={item}
                      roleTheme="student"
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
                  <h3>Chưa có lớp học nào</h3>
                  <p>Liên hệ giáo viên hoặc quản trị viên để được ghi danh vào lớp.</p>
                </div>
              )}
            </section>
          </div>

          {/* Student Right Rail: Today's Schedule + Personal Attendance + BR-10 Consent */}
          <aside className="dashboard-rail">
            <section className="panel schedule-mini">
              <div className="panel-head">
                <div>
                  <span className="panel-kicker">{todayLabel}</span>
                  <h2>Lịch học hôm nay</h2>
                </div>
                <button
                  type="button"
                  className="panel-head-link"
                  aria-label="Mở thời khóa biểu"
                  onClick={onOpenSchedule}
                >
                  <Icon name="chevron_right" size={17}  />
                </button>
              </div>

              <div className="mini-timeline">
                {todaySchedule.length === 0 && (
                  <div className="day-empty">Hôm nay không có buổi học.</div>
                )}
                {todaySchedule.map((item, index) => (
                  <div className="mini-event" key={item.id}>
                    <div className="mini-event-time">
                      <strong>{item.start}</strong>
                      <span>{item.end}</span>
                    </div>
                    <div className="mini-event-line">
                      <span style={{ background: item.color }} />
                      {index < todaySchedule.length - 1 && <i />}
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
                <Progress value={weekPercent} color="#059669" />
              </div>
            </section>

            {/* Personal Attendance Breakdown */}
            <section className="panel student-attendance-card">
              <div className="panel-head">
                <div>
                  <span className="panel-kicker">Thống kê thật</span>
                  <h2>Chuyên cần cá nhân</h2>
                </div>
                <span className="panel-count">{attendanceRateText}</span>
              </div>
              {studentReport && studentReport.sessionCount > 0 ? (
                <>
                  <Progress
                    value={Math.round(studentReport.attendanceRate)}
                    color="#059669"
                  />
                  <div className="attendance-breakdown-grid">
                    <div className="att-pill att-present">
                      <strong>{studentReport.present}</strong>
                      <span>Có mặt</span>
                    </div>
                    <div className="att-pill att-late">
                      <strong>{studentReport.late}</strong>
                      <span>Đi muộn</span>
                    </div>
                    <div className="att-pill att-absent">
                      <strong>{studentReport.absent}</strong>
                      <span>Vắng</span>
                    </div>
                  </div>
                  <p className="attendance-meta-note">
                    Tổng {studentReport.sessionCount} buổi • {studentReport.excused} có phép •{' '}
                    {studentReport.totalMinutes} phút học
                  </p>
                </>
              ) : (
                <div className="day-empty">
                  Chưa có bản ghi điểm danh nào trong kỳ hiện tại.
                </div>
              )}
            </section>

            {/* BR-10 Consent Status Card */}
            <section className="panel student-consent-card">
              <div className="student-consent-head">
                <span className="student-consent-icon">
                  <Icon name="videocam" size={17}  />
                </span>
                <div>
                  <strong>Đồng thuận ghi hình (BR-10)</strong>
                  <p>
                    {recordingConsent
                      ? 'Bạn đang cho phép ghi hình các buổi học tham gia.'
                      : 'Bạn chưa bật đồng thuận ghi hình buổi học.'}
                  </p>
                </div>
              </div>
              <div className="student-consent-foot">
                <span className={`consent-badge ${recordingConsent ? 'is-on' : 'is-off'}`}>
                  {recordingConsent ? 'Đã đồng ý' : 'Chưa đồng ý'}
                </span>
                <button type="button" className="text-link" onClick={onOpenAccount}>
                  Thay đổi <Icon name="chevron_right" size={14}  />
                </button>
              </div>
            </section>
          </aside>
        </div>
      </div>
    )
  }

  // =========================================================================
  // 2. ADMIN DASHBOARD — "Giám sát nhanh toàn trường"
  // =========================================================================
  if (isAdmin) {
    return (
      <div className="page dashboard-page dashboard-admin">
        <div className="page-heading dashboard-heading">
          <div>
            <div className="eyebrow-row">
              <span className="eyebrow">{todayFullLabel}</span>
              <span className="eyebrow-chip">
                <Icon name="domain" size={12}  /> {organizationName}
              </span>
            </div>
            <h1>
              {greeting}, {user.fullName}
            </h1>
            <p>Giám sát nhanh hoạt động toàn tổ chức và truy cập nhanh các phân hệ quản trị.</p>
          </div>
          <div className="heading-actions">
            <button type="button" className="button button-muted" onClick={onCreate}>
              <Icon name="add" size={16}  /> Tạo lớp học
            </button>
            <button type="button" className="button button-primary" onClick={onOpenAdmin}>
              <Icon name="verified_user" size={16}  /> Trung tâm điều hành
            </button>
          </div>
        </div>

        {/* Admin Quick Access Shortcuts */}
        <section className="admin-shortcuts-grid">
          <button type="button" className="admin-shortcut-card" onClick={onOpenAdmin}>
            <span className="shortcut-icon shortcut-indigo">
              <Icon name="group" size={19}  />
            </span>
            <div>
              <strong>Thành viên &amp; Vai trò</strong>
              <small>Mời giáo viên, học sinh, khóa/mở tài khoản</small>
            </div>
            <Icon name="arrow_outward" size={16}  />
          </button>
          <button type="button" className="admin-shortcut-card" onClick={onOpenAdmin}>
            <span className="shortcut-icon shortcut-blue">
              <Icon name="menu_book" size={19}  />
            </span>
            <div>
              <strong>Khóa học tổ chức</strong>
              <small>Quản lý danh mục môn và khóa học</small>
            </div>
            <Icon name="arrow_outward" size={16}  />
          </button>
          <button type="button" className="admin-shortcut-card" onClick={onOpenClasses}>
            <span className="shortcut-icon shortcut-emerald">
              <Icon name="school" size={19}  />
            </span>
            <div>
              <strong>Lớp học toàn trường</strong>
              <small>{classes.length} lớp • {studentCount} lượt ghi danh</small>
            </div>
            <Icon name="arrow_outward" size={16}  />
          </button>
          <button type="button" className="admin-shortcut-card" onClick={onOpenAdmin}>
            <span className="shortcut-icon shortcut-amber">
              <Icon name="monitoring" size={19}  />
            </span>
            <div>
              <strong>Nhật ký kiểm toán</strong>
              <small>Theo dõi thao tác hệ thống &amp; xuất CSV</small>
            </div>
            <Icon name="arrow_outward" size={16}  />
          </button>
        </section>

        <div className="stat-grid">
          <StatCard
            icon="group"
            label="Lớp học toàn trường"
            value={String(classes.length)}
            note={`${liveCount} lớp đang diễn ra`}
            tone="green"
          />
          <StatCard
            icon="school"
            label="Lượt học sinh"
            value={String(studentCount)}
            note={`Tổng sức chứa ${totalCapacity} chỗ`}
            tone="blue"
          />
          <StatCard
            icon="calendar_month"
            label="Buổi học tuần này"
            value={`${weekCompleted}/${weekTotal}`}
            note={`${todaySchedule.length} buổi trong hôm nay`}
            tone="amber"
          />
          <StatCard
            icon="assignment_turned_in"
            label="Bài tập hệ thống"
            value={String(assignments.length)}
            note={`${gradingCount} bài đang chờ chấm`}
            tone="coral"
          />
        </div>

        <div className="dashboard-layout">
          <div className="dashboard-main">
            <section className="classes-section">
              <SectionHeading
                title="Lớp học toàn trường"
                subtitle={search ? `Kết quả cho “${search}”` : 'Theo dõi trạng thái các lớp đang vận hành'}
                action={
                  <button type="button" className="text-link" onClick={onOpenClasses}>
                    Xem tất cả <Icon name="arrow_outward" size={14}  />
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
                      roleTheme="admin"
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
                  <p>Thử đổi bộ lọc hoặc tạo lớp học mới.</p>
                </div>
              )}
            </section>
          </div>

          <aside className="dashboard-rail">
            <section className="panel schedule-mini">
              <div className="panel-head">
                <div>
                  <span className="panel-kicker">{todayLabel}</span>
                  <h2>Lịch toàn trường hôm nay</h2>
                </div>
                <button
                  type="button"
                  className="panel-head-link"
                  aria-label="Mở lịch toàn trường"
                  onClick={onOpenSchedule}
                >
                  <Icon name="chevron_right" size={17}  />
                </button>
              </div>
              <div className="mini-timeline">
                {todaySchedule.length === 0 && (
                  <div className="day-empty">Hôm nay chưa có buổi học nào.</div>
                )}
                {todaySchedule.map((item, index) => (
                  <div className="mini-event" key={item.id}>
                    <div className="mini-event-time">
                      <strong>{item.start}</strong>
                      <span>{item.end}</span>
                    </div>
                    <div className="mini-event-line">
                      <span style={{ background: item.color }} />
                      {index < todaySchedule.length - 1 && <i />}
                    </div>
                    <div className="mini-event-copy">
                      <strong>{item.title}</strong>
                      <span>
                        {item.className} • {item.room}
                      </span>
                      {item.status === 'live' && (
                        <button type="button" onClick={() => onEnterSession(item.id)}>
                          <span className="live-dot" /> Giám sát lớp
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    )
  }

  // =========================================================================
  // 3. TEACHER / ASSISTANT DASHBOARD — "Không gian giảng dạy"
  // =========================================================================
  const todaySessionLabel =
    todaySchedule.length > 0
      ? `${todaySchedule.length} buổi dạy hôm nay`
      : 'Không có buổi dạy hôm nay'

  return (
    <div className="page dashboard-page dashboard-teacher">
      <div className="page-heading dashboard-heading">
        <div>
          <div className="eyebrow-row">
            <span className="eyebrow">{todayFullLabel}</span>
            <span className="eyebrow-chip">
              <Icon name="auto_awesome" size={12}  /> {todaySessionLabel}
            </span>
          </div>
          <h1>
            {greeting}, {user.fullName} <span className="wave">👋</span>
          </h1>
          <p>Quản lý lớp đang dạy, lên lịch buổi học và chấm bài tập nhanh gọn.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="button button-muted" onClick={onOpenSchedule}>
            <Icon name="calendar_month" size={16}  /> Lịch dạy
          </button>
          <button type="button" className="button button-muted" onClick={onOpenAssignments}>
            <Icon name="assignment_turned_in" size={16}  /> Giao bài tập
          </button>
          <button type="button" className="button button-primary" onClick={onCreate}>
            <Icon name="add" size={17}  /> Tạo lớp học
          </button>
        </div>
      </div>

      <UpcomingHero
        nextSession={nextSession}
        matchedClass={matchedNextClass}
        user={user}
        onJoin={onJoinNextSession}
        onOpenSchedule={onOpenSchedule}
      />

      <div className="stat-grid">
        <StatCard
          icon="group"
          label="Lớp đang dạy"
          value={String(classes.length)}
          note={`${liveCount} lớp đang diễn ra`}
          tone="green"
        />
        <StatCard
          icon="school"
          label="Tổng học sinh"
          value={String(studentCount)}
          note={`Tổng sức chứa ${totalCapacity} chỗ`}
          tone="blue"
        />
        <StatCard
          icon="assignment_turned_in"
          label="Bài cần chấm"
          value={String(gradingCount)}
          note={
            lateSubmissionsTotal > 0
              ? `${lateSubmissionsTotal} lượt nộp muộn`
              : `${assignments.length} bài tập tất cả`
          }
          tone="coral"
        />
        <StatCard
          icon="trending_up"
          label="Tiến độ trung bình"
          value={`${avgProgress}%`}
          note={`${weekCompleted}/${weekTotal} buổi tuần này`}
          tone="amber"
        />
      </div>

      <div className="dashboard-layout">
        <div className="dashboard-main">
          <section className="classes-section">
            <SectionHeading
              title="Lớp đang dạy"
              subtitle={search ? `Kết quả cho “${search}”` : 'Tiếp tục nơi bạn đã dừng lại'}
              action={
                <button type="button" className="text-link" onClick={onOpenClasses}>
                  Xem tất cả <Icon name="arrow_outward" size={14}  />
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
                <p>Thử đổi bộ lọc hoặc tìm kiếm với từ khóa khác.</p>
              </div>
            )}
          </section>
        </div>

        <TodoRail
          tasks={tasks}
          todayItems={todaySchedule}
          todayLabel={todayLabel}
          weekCompleted={weekCompleted}
          weekTotal={weekTotal}
          onToggle={onToggleTask}
          onAddTodo={onAddTodo}
          onDeleteTodo={onDeleteTodo}
          onViewAll={onOpenAssignments}
          onOpenSchedule={onOpenSchedule}
          onEnterSession={onEnterSession}
        />
      </div>
    </div>
  )
}
