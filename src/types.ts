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
  phone?: string | null
  bio?: string | null
  avatarKey?: string | null
  avatarUrl?: string | null
  createdAt?: string | null
}

export type User = AuthUser

export interface UpdateProfileInput {
  fullName?: string
  dateOfBirth?: string | null
  phone?: string | null
  bio?: string | null
  avatarKey?: string | null
}

export interface AdminUpdateUserInput {
  fullName?: string
  role?: UserRole
  enabled?: boolean
  dateOfBirth?: string | null
  phone?: string | null
  bio?: string | null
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
  myStatus?: string
  enabled: boolean
  // Cờ vận hành của tổ chức (FR-ORG-11); optional để tương thích dữ liệu cũ.
  timezone?: string
  allowRecording?: boolean
  allowAi?: boolean
  recordingRetentionDays?: number
}

export interface CreateOrganizationInput {
  name: string
  type?: 'SCHOOL' | 'CENTER' | 'INDIVIDUAL' | string
  description?: string | null
}

export interface UpdateOrganizationSettingsInput {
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
  | 'exams'
  | 'library'
  | 'messages'

export type NavKey = Page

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

export interface SubjectItem {
  id: number
  organizationId: number
  code: string
  name: string
  gradeLevel?: string | null
  grade?: string | null
  description?: string | null
  active?: boolean
  courseCount?: number
  createdAt?: string
}

export interface CreateSubjectInput {
  code?: string
  name: string
  gradeLevel?: string | null
  grade?: string | null
  description?: string | null
  active?: boolean
}

export type UpdateSubjectInput = Partial<CreateSubjectInput>

export interface AdminCourse {
  id: number
  organizationId: number
  subjectId?: number | null
  code?: string | null
  name: string
  subject: string
  grade: string | null
  description: string | null
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
  classCount: number
}

export interface CreateCourseInput {
  name: string
  subject: string
  subjectId?: number | null
  code?: string
  grade: string
  description: string
}

export interface AuditLogItem {
  id: number
  organizationId?: number | null
  actorName: string | null
  action: string
  entityType: string
  entityId: number | null
  details: string | null
  oldValue?: string | null
  newValue?: string | null
  ipAddress?: string | null
  createdAt: string
}

export type ParentLinkStatus = 'PENDING' | 'ACTIVE' | 'APPROVED' | 'REVOKED' | 'REJECTED' | string

export interface ParentLinkItem {
  id: number
  organizationId?: number | null
  parentId: number
  parentName?: string
  parentEmail?: string
  studentId: number
  studentName: string
  studentEmail: string
  studentDateOfBirth?: string | null
  relation: string
  status: ParentLinkStatus
  verifiedAt?: string | null
  createdAt?: string
}

export interface CreateParentLinkInput {
  studentEmail?: string
  studentId?: number
  parentEmail?: string
  parentId?: number
  relation?: string
  organizationId?: number | null
}

export interface UploadedFileDto {
  storageKey: string
  fileName: string
  contentType: string | null
  sizeBytes: number
  downloadUrl: string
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
  courseId?: number | null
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
  classId?: number | null
  start: string
  end: string
  startsAt?: string
  endsAt?: string
  day: number
  room: string
  color: string
  recording?: boolean
  status?: 'live' | 'upcoming' | 'ended' | 'cancelled' | null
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

export interface UpdateSessionInput {
  classId?: number
  title?: string
  startsAt?: string
  endsAt?: string
  room?: string | null
  status?: SessionStatus
  recording?: boolean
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
  canDraw?: boolean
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
  correct?: boolean
}

export interface PollItem {
  id: number
  question: string
  status: 'OPEN' | 'CLOSED' | string
  options: PollOptionItem[]
  correctOptionIndex?: number | null
  totalVotes: number
  answeredCount: number
  totalStudents: number
}

export interface CreatePollInput {
  question: string
  options: string[]
  correctOptionIndex?: number | null
}

export interface SessionState {
  session: SessionItem
  participants: SessionParticipant[]
  messages: ChatMessage[]
  poll: PollItem | null
}

export interface WhiteboardStateDto {
  id?: number | null
  sessionId: number
  pagesJson: string
  currentPage?: number
  allowStudentDraw?: boolean
  allowedStudentIds?: number[]
  snapshotKey?: string | null
  snapshotUrl?: string | null
  updatedAt?: string | null
}

export interface SaveWhiteboardInput {
  pagesJson: string
  currentPage?: number
  allowStudentDraw?: boolean
  allowedStudentIds?: number[]
}

export interface RtcIceServerDto {
  urls: string | string[]
  username?: string | null
  credential?: string | null
}

export interface RtcConfigDto {
  sessionId?: number
  sfuProvider?: 'p2p' | 'livekit' | string
  wsUrl?: string
  iceServers: RtcIceServerDto[]
  livekitUrl?: string | null
  livekitToken?: string | null
  recordingAllowed?: boolean
  recordingBlockedReason?: string | null
}

export interface RecordingItem {
  id: number
  sessionId: number
  sessionTitle?: string | null
  classId?: number | null
  className?: string | null
  organizationId?: number | null
  title?: string | null
  storageKey?: string | null
  fileName?: string | null
  contentType?: string | null
  sizeBytes?: number | null
  durationSeconds?: number | null
  status?: 'PROCESSING' | 'READY' | 'FAILED' | 'EXPIRED' | string
  streamUrl?: string | null
  downloadUrl?: string | null
  recordedBy?: string | null
  expiresAt?: string | null
  createdAt: string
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
  /** Org-ADMIN hoặc Phụ huynh đã liên kết gửi khác chủ thể để ghi hộ cho học sinh. */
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
  description?: string | null
  attachmentKey?: string | null
  attachmentName?: string | null
  downloadUrl?: string | null
  closed?: boolean
}

export interface CreateAssignmentInput {
  classId: number
  title: string
  type?: string
  description?: string | null
  dueAt: string
  maxScore?: number
  attachmentKey?: string | null
  attachmentName?: string | null
}

export interface UpdateAssignmentInput {
  title?: string
  type?: string
  description?: string | null
  dueAt?: string
  maxScore?: number
  attachmentKey?: string | null
  attachmentName?: string | null
  closed?: boolean
  gradesPublished?: boolean
  status?: AssignmentStatus | string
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
  fileKey?: string | null
  fileName?: string | null
  fileSizeBytes?: number | null
  contentType?: string | null
  downloadUrl?: string | null
}

export type SubmissionItem = AssignmentSubmission

export type FileType = 'pdf' | 'doc' | 'video' | 'slide' | 'image' | 'other'

export interface LibraryFile {
  id: string
  name: string
  type: FileType
  size: string
  sizeBytes?: number | null
  modified: string
  owner: string
  color: string
  storageKey?: string | null
  contentType?: string | null
  folderPath?: string | null
  classId?: string | null
  className?: string | null
  organizationId?: number | null
  downloadUrl?: string | null
}

export type Material = LibraryFile

export interface CreateMaterialInput {
  name: string
  type?: FileType
  sizeBytes?: number
  classId?: number | string | null
  color?: string
  storageKey?: string | null
  contentType?: string | null
  folderPath?: string | null
}

export interface ChatThread {
  id: string
  name: string
  preview: string
  time: string
  unread: number
  online?: boolean
  group?: boolean
  channelType?: string | null
  classId?: number | null
  participantIds?: number[]
}

export interface CreateConversationInput {
  name?: string
  participantEmail?: string
  participantId?: number
  participantIds?: number[]
  classId?: number | null
  group?: boolean
  initialMessage?: string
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

export interface GradeColumnDto {
  id: number
  title: string
  kind: 'ASSIGNMENT' | 'EXAM' | string
  maxScore: number
  dueAt?: string | null
}

export interface StudentGradeRowDto {
  studentId: number
  studentName: string
  email: string
  assignmentScores?: Record<string, number | null>
  examScores?: Record<string, number | null>
  submittedCount?: number
  gradedCount?: number
  averageAssignmentScore?: number | null
  averageExamScore?: number | null
  overallAverage?: number | null
  averageScore?: number | null
}

export interface GradeReportDto {
  classId: number
  className: string
  columns?: GradeColumnDto[]
  assignments?: GradeColumnDto[]
  exams?: GradeColumnDto[]
  students: StudentGradeRowDto[]
  classAverage?: number | null
}

// ---------------------------------------------------------------------------
// Thi trực tuyến & Ngân hàng câu hỏi (FR-LMS-05..09)
// ---------------------------------------------------------------------------

export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_BLANK'
  | 'ESSAY'

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | string

export interface QuestionItem {
  id: number
  organizationId?: number | null
  classId?: number | null
  subject?: string | null
  grade?: string | null
  topic?: string | null
  type: QuestionType
  difficulty?: QuestionDifficulty
  content: string
  prompt?: string
  options?: string[]
  correctAnswer?: string | null
  correctAnswers?: string[] | null
  explanation?: string | null
  points: number
  createdBy?: string | null
  createdAt?: string
}

export interface CreateQuestionInput {
  organizationId?: number | null
  classId?: number | null
  subject?: string | null
  grade?: string | null
  topic?: string | null
  type: QuestionType
  difficulty?: QuestionDifficulty
  content?: string
  prompt?: string
  options?: string[]
  correctAnswer?: string | null
  correctAnswers?: string[] | null
  explanation?: string | null
  points?: number
}

export type UpdateQuestionInput = Partial<CreateQuestionInput>

export type ExamStatus =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'OPEN'
  | 'CLOSED'
  | 'RESULTS_PUBLISHED'
  | 'ARCHIVED'

export interface ExamQuestionItem {
  id?: number
  questionId: number
  orderIndex?: number
  points: number
  question?: QuestionItem
  type?: QuestionType
  content?: string
  prompt?: string
  options?: string[]
  correctAnswer?: string | null
  correctAnswers?: string[] | null
  explanation?: string | null
}

export type ExamAttemptStatus =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'AUTO_SUBMITTED'
  | 'GRADED'
  | 'PUBLISHED'
  | string

export interface ExamAnswerInput {
  questionId: number
  answer?: string | null
  selectedOptions?: string[] | null
  textAnswer?: string | null
}

export interface ExamAnswerItem {
  id?: number
  questionId: number
  answer?: string | null
  selectedOptions?: string[] | null
  textAnswer?: string | null
  isCorrect?: boolean | null
  score?: number | null
  maxPoints?: number | null
  feedback?: string | null
}

export interface ExamAttemptItem {
  id: number
  examId: number
  examTitle?: string
  studentId: number
  studentName?: string
  studentEmail?: string
  status: ExamAttemptStatus
  startedAt: string
  expiresAt?: string | null
  submittedAt?: string | null
  remainingSeconds?: number | null
  objectiveScore?: number | null
  essayScore?: number | null
  totalScore?: number | null
  score?: number | null
  maxScore?: number | null
  graded?: boolean
  published?: boolean
  feedback?: string | null
  answers?: ExamAnswerItem[]
  questions?: ExamQuestionItem[]
}

export interface ExamItem {
  id: number
  organizationId?: number | null
  classId: number
  className?: string
  title: string
  description?: string | null
  durationMinutes: number
  startsAt?: string | null
  endsAt?: string | null
  totalPoints?: number
  maxAttempts?: number
  shuffleQuestions?: boolean
  status: ExamStatus
  resultsPublished?: boolean
  questionCount?: number
  attemptCount?: number
  questions?: ExamQuestionItem[]
  myAttempt?: ExamAttemptItem | null
  createdAt?: string
}

export interface CreateExamInput {
  organizationId?: number | null
  classId: number
  title: string
  description?: string | null
  durationMinutes: number
  startsAt?: string | null
  endsAt?: string | null
  maxAttempts?: number
  shuffleQuestions?: boolean
  status?: ExamStatus
  questionIds?: number[]
  questions?: { questionId: number; points?: number; orderIndex?: number }[]
}

export type UpdateExamInput = Partial<CreateExamInput> & {
  resultsPublished?: boolean
}

export interface GradeExamAttemptInput {
  essayScores?: Record<number, number>
  grades?: { questionId: number; score: number; feedback?: string | null }[]
  feedback?: string | null
  publish?: boolean
}

// ---------------------------------------------------------------------------
// Gói dịch vụ, Thuê bao & Thanh toán (FR-BIL-01..03)
// ---------------------------------------------------------------------------

export interface PlanItem {
  id: number
  code: string
  name: string
  description?: string | null
  priceMonthly: number
  priceYearly?: number | null
  currency?: string
  maxStudentsPerClass: number
  maxClasses?: number | null
  storageGb: number
  storageLimitBytes?: number
  allowRecording: boolean
  allowBreakout?: boolean
  allowAi?: boolean
  allowLivestream?: boolean
  active?: boolean
}

export interface SubscriptionStatusDto {
  id?: number | null
  organizationId: number
  planCode: string
  planName: string
  status: 'TRIAL' | 'ACTIVE' | 'PENDING' | 'PAST_DUE' | 'EXPIRED' | 'CANCELLED' | string
  billingCycle?: 'MONTHLY' | 'YEARLY' | string
  startsAt?: string | null
  expiresAt?: string | null
  readOnlyMode?: boolean
  usedStorageBytes?: number
  maxStorageBytes?: number
  storageGb?: number
  activeClassCount?: number
  maxClasses?: number | null
  maxStudentsPerClass?: number
  allowRecording?: boolean
  allowAi?: boolean
  plan?: PlanItem | null
}

export interface PaymentItem {
  id: number
  organizationId: number
  subscriptionId?: number | null
  planCode?: string
  planName?: string
  amount: number
  currency: string
  provider: 'SANDBOX' | 'VNPAY' | 'MOMO' | 'STRIPE' | 'MANUAL' | string
  status: 'PENDING' | 'SUCCEEDED' | 'PAID' | 'FAILED' | 'REFUNDED' | string
  transactionRef?: string | null
  checkoutUrl?: string | null
  paidAt?: string | null
  createdAt: string
}
