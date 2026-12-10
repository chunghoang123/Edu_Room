export type UserRole = 'ADMIN' | 'TEACHER' | 'ASSISTANT' | 'STUDENT' | 'PARENT'

/** Người dùng đã đăng nhập (khớp UserDto của backend). */
export interface AuthUser {
  id: number
  email: string
  fullName: string
  role: UserRole
  enabled: boolean
  /** Ngày sinh ISO (yyyy-mm-dd) để xác định nhóm tuổi; null khi chưa bổ sung. */
  dateOfBirth: string | null
}

/** Tổ chức mà người dùng là thành viên (khớp OrgDto của backend). */
export interface OrganizationItem {
  id: number
  name: string
  slug: string
  type: string
  description: string | null
  memberCount: number
  classCount: number
  myRole: string
  enabled: boolean
  // Cờ vận hành của tổ chức (FR-ORG-11); optional để tương thích dữ liệu cũ.
  timezone?: string
  allowRecording?: boolean
  allowAi?: boolean
  recordingRetentionDays?: number
}

export interface AuthSession {
  user: AuthUser
  organizations: OrganizationItem[]
}

export type Page =
  | 'admin'
  | 'dashboard'
  | 'schedule'
  | 'classes'
  | 'assignments'
  | 'library'
  | 'messages'

export type AdminMemberRole = 'ADMIN' | 'TEACHER' | 'ASSISTANT' | 'STUDENT' | 'PARENT'
export type AdminMemberStatus = 'ACTIVE' | 'INVITED' | 'LOCKED' | 'DISABLED'

/** Thành viên trong phạm vi một tổ chức (khớp MemberDto của backend). */
export interface AdminMember {
  userId: number
  email: string
  fullName: string
  role: AdminMemberRole
  status: AdminMemberStatus
  joinedAt: string | null
  accountEnabled: boolean
}

export interface AdminMemberCreated {
  member: AdminMember
  temporaryPassword: string | null
}

export interface CreateMemberInput {
  email: string
  fullName: string
  role: Exclude<AdminMemberRole, 'ADMIN'>
}

export interface AdminCourse {
  id: number
  organizationId: number
  name: string
  subject: string
  grade: string | null
  description: string | null
  status: 'ACTIVE' | 'ARCHIVED'
  classCount: number
}

export interface CreateCourseInput {
  name: string
  subject: string
  grade: string
  description: string
}

export interface AuditLogItem {
  id: number
  actorName: string | null
  action: string
  entityType: string
  entityId: number | null
  details: string | null
  createdAt: string
}

export type ClassStatus = 'live' | 'upcoming' | 'done'
export type ClassMode = 'ONLINE' | 'HYBRID'

export type ClassIcon =
  | 'math'
  | 'physics'
  | 'english'
  | 'literature'
  | 'chemistry'
  | 'history'

export interface ClassItem {
  id: string
  title: string
  subject: string
  grade: string
  teacher: string
  schedule: string
  time: string
  students: number
  capacity: number
  progress: number
  todo: number
  status: ClassStatus
  gradient: string
  accent: string
  pattern: number
  icon: ClassIcon
  organizationId?: number
  organizationName?: string
  courseId?: number | null
  mode?: 'online' | 'hybrid'
  startsOn?: string | null
}

export interface ClassStudent {
  id: number
  fullName: string
  email: string
}

export interface CreateClassInput {
  title: string
  subject: string
  grade: string
  time: string
  schedule?: string
  capacity?: number
  organizationId?: number
  courseId?: number | null
  mode?: ClassMode | 'online' | 'hybrid'
  startsOn?: string | null
}

export interface UpdateClassInput {
  title?: string
  subject?: string
  grade?: string
  time?: string
  schedule?: string
  capacity?: number
  progress?: number
  status?: ClassStatus
  mode?: ClassMode | 'online' | 'hybrid'
  startsOn?: string | null
}

export interface EnrollStudentInput {
  studentId?: number
  studentEmail?: string
}

export type TodoType = 'grading' | 'attendance' | 'feedback' | 'planning'

export interface TodoItem {
  id: string
  title: string
  className: string
  due: string
  type: TodoType
  done: boolean
  urgent?: boolean
}

export interface CreateTodoInput {
  title: string
  classId?: number | null
  className?: string
  type?: TodoType
  dueAt?: string | null
  dueLabel?: string
  urgent?: boolean
}

export interface ScheduleItem {
  id: string
  title: string
  className: string
  start: string
  end: string
  day: number
  room: string
  color: string
  status?: 'live' | 'upcoming' | 'cancelled' | null
}

export type SessionStatus = 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED'
export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'

export interface SessionItem {
  id: number
  classId: number
  title: string
  startsAt: string
  endsAt: string
  room: string | null
  status: SessionStatus
  recording: boolean
}

export interface CreateSessionInput {
  classId: number
  title?: string
  startsAt: string
  endsAt: string
  room?: string
}

export interface SessionParticipant {
  id: string
  name: string
  role: 'teacher' | 'student'
  mic: boolean
  hand: boolean
  camera: boolean
  attendanceStatus: AttendanceStatus | string
  durationMinutes: number
}

export interface SessionAttendance {
  id: number
  sessionId: number
  userId: number
  mic: boolean
  camera: boolean
  hand: boolean
  status: AttendanceStatus | string
  durationSeconds: number
}

export interface PollOptionItem {
  id: number
  letter: string
  text: string
  votes: number
  selectedByMe: boolean
}

export interface PollItem {
  id: number
  question: string
  status: 'OPEN' | 'CLOSED' | string
  options: PollOptionItem[]
  totalVotes: number
  answeredCount: number
  totalStudents: number
}

export interface CreatePollInput {
  question: string
  options: string[]
}

export interface SessionState {
  session: SessionItem
  participants: SessionParticipant[]
  messages: ChatMessage[]
  poll: PollItem | null
}

export interface ConsentItem {
  id: number
  userId: number
  sessionId: number | null
  purpose: string
  granted: boolean
  decidedAt: string
  // Mô hình người giám hộ theo tổ chức (FR-ORG-10); optional để tương thích bản ghi cũ.
  organizationId?: number | null
  status?: string
  givenBy?: string
  guardianName?: string | null
  guardianRelation?: string | null
  guardianContact?: string | null
  guardianUserId?: number | null
  childAssent?: boolean
  evidenceFileKey?: string | null
  policyVersion?: string | null
}

export interface SubmitConsentInput {
  sessionId?: number | null
  purpose?: string
  granted: boolean
  /** Chỉ org-ADMIN gửi khác chủ thể để ghi hộ cho học sinh. */
  subjectUserId?: number
  givenBy?: 'SELF' | 'GUARDIAN' | string
  guardianName?: string
  guardianRelation?: string
  guardianContact?: string
  guardianUserId?: number
  childAssent?: boolean
  evidenceFileKey?: string
  policyVersion?: string
  organizationId?: number
}

/** Một thông báo trong ứng dụng của người dùng hiện tại (FR-ACA-11). */
export interface NotificationItem {
  id: number
  organizationId: number | null
  type: string
  title: string
  body: string | null
  entityType: string | null
  entityId: number | null
  channel: string
  read: boolean
  createdAt: string
}

export type AssignmentStatus = 'grading' | 'open' | 'closed'

export interface Assignment {
  id: string
  title: string
  className: string
  due: string
  submitted: number
  total: number
  status: AssignmentStatus
  type: string
  classId?: number
  maxScore?: number
  gradesPublished?: boolean
  dueAt?: string
  lateCount?: number
}

export interface CreateAssignmentInput {
  classId: number
  title: string
  type?: string
  description?: string
  dueAt: string
  maxScore?: number
}

export interface AssignmentSubmission {
  id: number
  assignmentId: number
  studentId: number
  studentName: string
  content: string
  score: number | null
  feedback: string | null
  submittedAt: string
  graded: boolean
  late: boolean
  published: boolean
}

export type FileType = 'pdf' | 'doc' | 'video' | 'slide' | 'image' | 'other'

export interface LibraryFile {
  id: string
  name: string
  type: FileType
  size: string
  modified: string
  owner: string
  color: string
}

export interface CreateMaterialInput {
  name: string
  type?: FileType
  sizeBytes?: number
  classId?: number | null
  color?: string
}

export interface ChatThread {
  id: string
  name: string
  preview: string
  time: string
  unread: number
  online?: boolean
  group?: boolean
}

export interface ChatMessage {
  id: string
  author: string
  text: string
  time: string
  mine?: boolean
}

export interface Participant {
  id: string
  name: string
  role: 'teacher' | 'student'
  mic: boolean
  hand?: boolean
  camera?: boolean
}

export interface StudentAttendanceSummary {
  studentId: number
  studentName: string
  email: string
  sessions: number
  present: number
  late: number
  absent: number
  excused: number
  totalMinutes: number
  attendanceRate: number
}

export interface ClassAttendanceReport {
  classId: number
  className: string
  from: string
  to: string
  sessionCount: number
  students: StudentAttendanceSummary[]
}

export interface StudentAttendanceReport {
  studentId: number
  studentName: string
  from: string
  to: string
  sessionCount: number
  present: number
  late: number
  absent: number
  excused: number
  totalMinutes: number
  attendanceRate: number
  byClass: ClassAttendanceReport[]
}
