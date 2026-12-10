import type {
  AdminCourse,
  AdminMember,
  AdminMemberCreated,
  AdminMemberStatus,
  Assignment,
  AssignmentSubmission,
  AttendanceStatus,
  AuditLogItem,
  AuthSession,
  AuthUser,
  ChatMessage,
  ChatThread,
  ClassAttendanceReport,
  ClassItem,
  ClassStudent,
  ConsentItem,
  CreateAssignmentInput,
  CreateClassInput,
  CreateCourseInput,
  CreateMaterialInput,
  CreateMemberInput,
  CreatePollInput,
  CreateSessionInput,
  CreateTodoInput,
  EnrollStudentInput,
  LibraryFile,
  NotificationItem,
  OrganizationItem,
  PollItem,
  ScheduleItem,
  SessionAttendance,
  SessionItem,
  SessionParticipant,
  SessionState,
  StudentAttendanceReport,
  SubmitConsentInput,
  TodoItem,
  UpdateClassInput,
} from '../types'

/**
 * Client gọi REST API của backend Spring Boot (thư mục /backend).
 *
 * - Mặc định gọi qua proxy Vite `/api` (xem vite.config.ts). Đặt VITE_API_URL khi gọi trực tiếp.
 * - Access token + refresh token được lưu trong localStorage (nếu ghi nhớ đăng nhập) hoặc sessionStorage;
 *   khi access token hết hạn, client tự dùng refresh token để lấy cặp token mới và thử lại request một lần.
 */

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'
const ACCESS_KEY = 'eduroom_access_token'
const REFRESH_KEY = 'eduroom_refresh_token'
const SESSION_KEY = 'eduroom_session'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: Record<string, string> | null

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors: Record<string, string> | null = null,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

interface AuthResponse {
  accessToken: string
  refreshToken: string
  tokenType: string
  user: AuthUser
  organizations: OrganizationItem[]
}

interface PasswordResetResponse {
  message: string
  resetToken: string | null
  expiresInMinutes: number
}

function getStorageValue(key: string): string | null {
  return localStorage.getItem(key) ?? sessionStorage.getItem(key)
}

function activeStorage(): Storage {
  if (localStorage.getItem(ACCESS_KEY) || localStorage.getItem(REFRESH_KEY)) {
    return localStorage
  }
  if (sessionStorage.getItem(ACCESS_KEY) || sessionStorage.getItem(REFRESH_KEY)) {
    return sessionStorage
  }
  return localStorage
}

let accessToken: string | null = getStorageValue(ACCESS_KEY)
let refreshToken: string | null = getStorageValue(REFRESH_KEY)
let refreshPromise: Promise<boolean> | null = null

function readSession(): AuthSession | null {
  try {
    const raw = getStorageValue(SESSION_KEY)
    return raw ? (JSON.parse(raw) as AuthSession) : null
  } catch {
    return null
  }
}

/** Phiên đã lưu (dùng để hiện giao diện ngay khi tải lại trang trước khi gọi /auth/me). */
export function loadSession(): AuthSession | null {
  return readSession()
}

export function hasStoredSession(): boolean {
  return Boolean(accessToken || refreshToken)
}

function persistAuth(data: AuthResponse, remember?: boolean): AuthSession {
  accessToken = data.accessToken
  refreshToken = data.refreshToken
  const session: AuthSession = { user: data.user, organizations: data.organizations ?? [] }
  const useLocal =
    remember !== undefined ? remember : activeStorage() === localStorage
  const target = useLocal ? localStorage : sessionStorage
  const other = useLocal ? sessionStorage : localStorage
  other.removeItem(ACCESS_KEY)
  other.removeItem(REFRESH_KEY)
  other.removeItem(SESSION_KEY)
  target.setItem(ACCESS_KEY, data.accessToken)
  target.setItem(REFRESH_KEY, data.refreshToken)
  target.setItem(SESSION_KEY, JSON.stringify(session))
  return session
}

function updateStoredSession(patch: Partial<AuthSession>): AuthSession | null {
  const current = readSession()
  if (!current) return null
  const next: AuthSession = { ...current, ...patch }
  activeStorage().setItem(SESSION_KEY, JSON.stringify(next))
  return next
}

export function clearSession(): void {
  const hadSession = Boolean(
    accessToken ||
      refreshToken ||
      localStorage.getItem(SESSION_KEY) ||
      sessionStorage.getItem(SESSION_KEY),
  )
  accessToken = null
  refreshToken = null
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
  localStorage.removeItem(SESSION_KEY)
  sessionStorage.removeItem(ACCESS_KEY)
  sessionStorage.removeItem(REFRESH_KEY)
  sessionStorage.removeItem(SESSION_KEY)
  // Chỉ phát sự kiện khi thực sự có phiên, tránh vòng lặp nếu listener dọn dẹp tiếp.
  if (hadSession) {
    window.dispatchEvent(new Event('eduroom:session-expired'))
  }
}

async function parseError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as {
      code?: string
      message?: string
      fieldErrors?: Record<string, string> | null
    }
    return new ApiError(
      response.status,
      body.code ?? `HTTP_${response.status}`,
      body.message ?? `Yêu cầu thất bại (${response.status})`,
      body.fieldErrors ?? null,
    )
  } catch {
    return new ApiError(
      response.status,
      `HTTP_${response.status}`,
      `Yêu cầu thất bại (${response.status})`,
    )
  }
}

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshToken) return false
  refreshPromise ??= (async () => {
    try {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      })
      if (!response.ok) {
        clearSession()
        return false
      }
      persistAuth((await response.json()) as AuthResponse)
      return true
    } catch {
      // Mất mạng: giữ phiên để người dùng thử lại, chỉ xóa khi token thực sự bị từ chối.
      return false
    } finally {
      refreshPromise = null
    }
  })()
  return refreshPromise
}

async function request<T>(path: string, init?: RequestInit, allowRetry = true): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const sentToken = accessToken
  if (sentToken) {
    headers.set('Authorization', `Bearer ${sentToken}`)
  }

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Không kết nối được tới máy chủ. Kiểm tra backend đã chạy chưa.',
    )
  }

  if (response.status === 401) {
    if (allowRetry && refreshToken) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        return request<T>(path, init, false)
      }
    } else if (sentToken || !refreshToken) {
      // Không có refreshToken (hoặc retry vẫn bị 401): xóa phiên để quay về trang đăng nhập.
      if (hasStoredSession()) {
        clearSession()
      }
    }
  }

  if (!response.ok) {
    throw await parseError(response)
  }
  if (response.status === 204) {
    return undefined as T
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

function buildDateQuery(from?: string, to?: string): string {
  const params = new URLSearchParams()
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

// ---------------------------------------------------------------------------
// Xác thực & Tổ chức
// ---------------------------------------------------------------------------

export async function login(
  email: string,
  password: string,
  remember = true,
): Promise<AuthSession> {
  const data = await request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  return persistAuth(data, remember)
}

export async function register(
  input: {
    email: string
    password: string
    fullName: string
    role: 'TEACHER' | 'STUDENT'
    organizationName?: string
    /** Ngày sinh yyyy-mm-dd; bắt buộc với STUDENT ở backend (FR-ORG-12). */
    dateOfBirth?: string
  },
  remember = true,
): Promise<AuthSession> {
  const data = await request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return persistAuth(data, remember)
}

export async function fetchMe(): Promise<AuthUser> {
  const user = await request<AuthUser>('/auth/me')
  updateStoredSession({ user })
  return user
}

export async function updateMyDateOfBirth(dateOfBirth: string): Promise<AuthUser> {
  const user = await request<AuthUser>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify({ dateOfBirth }),
  })
  updateStoredSession({ user })
  return user
}

export async function fetchMyOrganizations(): Promise<OrganizationItem[]> {
  const organizations = await request<OrganizationItem[]>('/organizations/mine')
  updateStoredSession({ organizations })
  return organizations
}

export async function logout(): Promise<void> {
  const token = refreshToken
  try {
    if (token) {
      await fetch(`${BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: token }),
      })
    }
  } catch {
    // Đăng xuất cục bộ vẫn phải thành công dù backend không phản hồi.
  } finally {
    clearSession()
  }
}

export function forgotPassword(email: string): Promise<PasswordResetResponse> {
  return request<PasswordResetResponse>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function resetPassword(token: string, newPassword: string): Promise<void> {
  return request<void>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  })
}

export function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return request<void>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}

// ---------------------------------------------------------------------------
// Lớp học & ghi danh
// ---------------------------------------------------------------------------

export function fetchClasses(): Promise<ClassItem[]> {
  return request<ClassItem[]>('/classes')
}

export function createClassRemote(input: CreateClassInput): Promise<ClassItem> {
  return request<ClassItem>('/classes', {
    method: 'POST',
    body: JSON.stringify({
      title: input.title,
      subject: input.subject,
      grade: input.grade,
      time: input.time,
      schedule: input.schedule,
      capacity: input.capacity,
      organizationId: input.organizationId,
      courseId: input.courseId,
      mode: input.mode ? input.mode.toUpperCase() : undefined,
      startsOn: input.startsOn ?? undefined,
    }),
  })
}

export function updateClass(id: string | number, input: UpdateClassInput): Promise<ClassItem> {
  return request<ClassItem>(`/classes/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...input,
      mode: input.mode ? input.mode.toUpperCase() : undefined,
    }),
  })
}

export function deleteClass(id: string | number): Promise<void> {
  return request<void>(`/classes/${id}`, {
    method: 'DELETE',
  })
}

export function fetchClassStudents(classId: string | number): Promise<ClassStudent[]> {
  return request<ClassStudent[]>(`/classes/${classId}/students`)
}

export function enrollStudent(
  classId: string | number,
  input: EnrollStudentInput,
): Promise<ClassStudent> {
  return request<ClassStudent>(`/classes/${classId}/enrollments`, {
    method: 'POST',
    body: JSON.stringify({
      studentId: input.studentId ?? undefined,
      studentEmail: input.studentEmail?.trim() || undefined,
    }),
  })
}

export function unenrollStudent(classId: string | number, studentId: number): Promise<void> {
  return request<void>(`/classes/${classId}/enrollments/${studentId}`, {
    method: 'DELETE',
  })
}

// ---------------------------------------------------------------------------
// Việc cần làm (Todos)
// ---------------------------------------------------------------------------

export function fetchTodos(): Promise<TodoItem[]> {
  return request<TodoItem[]>('/todos')
}

export function createTodo(input: CreateTodoInput): Promise<TodoItem> {
  return request<TodoItem>('/todos', {
    method: 'POST',
    body: JSON.stringify({
      title: input.title.trim(),
      classId: input.classId ?? undefined,
      className: input.className?.trim() || undefined,
      type: input.type ?? 'planning',
      dueAt: input.dueAt ?? undefined,
      dueLabel: input.dueLabel?.trim() || undefined,
      urgent: Boolean(input.urgent),
    }),
  })
}

export function setTodoDoneRemote(id: string, done: boolean): Promise<TodoItem> {
  return request<TodoItem>(`/todos/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ done }),
  })
}

export function deleteTodo(id: string | number): Promise<void> {
  return request<void>(`/todos/${id}`, {
    method: 'DELETE',
  })
}

// ---------------------------------------------------------------------------
// Lịch dạy & Buổi học trực tuyến (Sessions)
// ---------------------------------------------------------------------------

export function fetchWeekSchedule(date?: string): Promise<ScheduleItem[]> {
  const query = date ? `?date=${encodeURIComponent(date)}` : ''
  return request<ScheduleItem[]>(`/sessions/week${query}`)
}

export function fetchClassSessions(classId: string | number): Promise<SessionItem[]> {
  return request<SessionItem[]>(`/sessions?classId=${encodeURIComponent(String(classId))}`)
}

export function createSession(input: CreateSessionInput): Promise<SessionItem> {
  return request<SessionItem>('/sessions', {
    method: 'POST',
    body: JSON.stringify({
      classId: input.classId,
      title: input.title?.trim() || undefined,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      room: input.room?.trim() || undefined,
    }),
  })
}

export function startSession(
  sessionId: string | number,
  recording = false,
): Promise<SessionItem> {
  return request<SessionItem>(`/sessions/${sessionId}/start`, {
    method: 'POST',
    body: JSON.stringify({ recording }),
  })
}

export function endSession(sessionId: string | number): Promise<SessionItem> {
  return request<SessionItem>(`/sessions/${sessionId}/end`, {
    method: 'POST',
  })
}

export function cancelSession(sessionId: string | number): Promise<SessionItem> {
  return request<SessionItem>(`/sessions/${sessionId}/cancel`, {
    method: 'POST',
  })
}

export function joinSession(sessionId: string | number): Promise<SessionAttendance> {
  return request<SessionAttendance>(`/sessions/${sessionId}/join`, {
    method: 'POST',
  })
}

export function leaveSession(sessionId: string | number): Promise<SessionAttendance> {
  return request<SessionAttendance>(`/sessions/${sessionId}/leave`, {
    method: 'POST',
  })
}

export function fetchSessionState(sessionId: string | number): Promise<SessionState> {
  return request<SessionState>(`/sessions/${sessionId}/state`)
}

export function fetchSessionAttendances(
  sessionId: string | number,
): Promise<SessionParticipant[]> {
  return request<SessionParticipant[]>(`/sessions/${sessionId}/attendances`)
}

export function updateMyAttendance(
  sessionId: string | number,
  patch: { mic?: boolean; camera?: boolean; hand?: boolean },
): Promise<SessionAttendance> {
  return request<SessionAttendance>(`/sessions/${sessionId}/attendance/me`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export function markStudentAttendance(
  sessionId: string | number,
  userId: number,
  status: AttendanceStatus,
): Promise<SessionAttendance> {
  return request<SessionAttendance>(`/sessions/${sessionId}/attendances/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function fetchSessionMessages(sessionId: string | number): Promise<ChatMessage[]> {
  return request<ChatMessage[]>(`/sessions/${sessionId}/messages`)
}

export function sendSessionMessage(
  sessionId: string | number,
  body: string,
): Promise<ChatMessage> {
  return request<ChatMessage>(`/sessions/${sessionId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
}

// ---------------------------------------------------------------------------
// Khảo sát (Polls)
// ---------------------------------------------------------------------------

export function createPoll(
  sessionId: string | number,
  input: CreatePollInput,
): Promise<PollItem> {
  return request<PollItem>(`/sessions/${sessionId}/polls`, {
    method: 'POST',
    body: JSON.stringify({
      question: input.question.trim(),
      options: input.options.map((opt) => opt.trim()).filter(Boolean),
    }),
  })
}

export function votePoll(pollId: number, optionId: number): Promise<PollItem> {
  return request<PollItem>(`/polls/${pollId}/votes`, {
    method: 'POST',
    body: JSON.stringify({ optionId }),
  })
}

export function closePoll(pollId: number): Promise<PollItem> {
  return request<PollItem>(`/polls/${pollId}/close`, {
    method: 'POST',
  })
}

// ---------------------------------------------------------------------------
// Đồng thuận ghi hình (Consents - BR-10)
// ---------------------------------------------------------------------------

export function fetchMyConsents(): Promise<ConsentItem[]> {
  return request<ConsentItem[]>('/consents/mine')
}

export function submitConsent(input: SubmitConsentInput): Promise<ConsentItem> {
  return request<ConsentItem>('/consents', {
    method: 'POST',
    body: JSON.stringify({
      sessionId: input.sessionId ?? null,
      purpose: input.purpose ?? 'RECORDING',
      granted: input.granted,
      // Các trường undefined sẽ bị JSON.stringify bỏ qua.
      subjectUserId: input.subjectUserId,
      givenBy: input.givenBy,
      guardianName: input.guardianName,
      guardianRelation: input.guardianRelation,
      guardianContact: input.guardianContact,
      guardianUserId: input.guardianUserId,
      childAssent: input.childAssent,
      evidenceFileKey: input.evidenceFileKey,
      policyVersion: input.policyVersion,
      organizationId: input.organizationId,
    }),
  })
}

// ---------------------------------------------------------------------------
// Thông báo in-app (Notifications - FR-ACA-11)
// ---------------------------------------------------------------------------

export function fetchNotifications(unreadOnly = false): Promise<NotificationItem[]> {
  return request<NotificationItem[]>(`/notifications${unreadOnly ? '?unreadOnly=true' : ''}`)
}

export async function fetchUnreadNotificationCount(): Promise<number> {
  const data = await request<{ count: number }>('/notifications/unread-count')
  return data.count
}

export function markNotificationRead(id: number): Promise<NotificationItem> {
  return request<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' })
}

export function markAllNotificationsRead(): Promise<number> {
  return request<number>('/notifications/read-all', { method: 'PATCH' })
}

// ---------------------------------------------------------------------------
// Bài tập & bài nộp (Assignments)
// ---------------------------------------------------------------------------

export function fetchAssignments(): Promise<Assignment[]> {
  return request<Assignment[]>('/assignments')
}

export function createAssignment(input: CreateAssignmentInput): Promise<Assignment> {
  return request<Assignment>('/assignments', {
    method: 'POST',
    body: JSON.stringify({
      classId: input.classId,
      title: input.title.trim(),
      type: input.type?.trim() || undefined,
      description: input.description?.trim() || undefined,
      dueAt: input.dueAt,
      maxScore: input.maxScore ?? 10,
    }),
  })
}

export function fetchSubmissions(
  assignmentId: string | number,
): Promise<AssignmentSubmission[]> {
  return request<AssignmentSubmission[]>(`/assignments/${assignmentId}/submissions`)
}

export function submitAssignment(
  assignmentId: string | number,
  content: string,
): Promise<AssignmentSubmission> {
  return request<AssignmentSubmission>(`/assignments/${assignmentId}/submissions`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

export function gradeSubmission(
  submissionId: number,
  score: number,
  feedback?: string,
): Promise<AssignmentSubmission> {
  return request<AssignmentSubmission>(`/assignments/submissions/${submissionId}/grade`, {
    method: 'PATCH',
    body: JSON.stringify({ score, feedback: feedback ?? '' }),
  })
}

export function publishAssignmentGrades(
  assignmentId: string | number,
  published: boolean,
): Promise<Assignment> {
  return request<Assignment>(`/assignments/${assignmentId}/publish`, {
    method: 'PATCH',
    body: JSON.stringify({ published }),
  })
}

// ---------------------------------------------------------------------------
// Kho tài liệu (Materials)
// ---------------------------------------------------------------------------

export function fetchMaterials(): Promise<LibraryFile[]> {
  return request<LibraryFile[]>('/materials')
}

export function createMaterial(input: CreateMaterialInput): Promise<LibraryFile> {
  return request<LibraryFile>('/materials', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name.trim(),
      type: input.type ?? 'pdf',
      sizeBytes: input.sizeBytes ?? 0,
      classId: input.classId ?? undefined,
      color: input.color ?? undefined,
    }),
  })
}

export function deleteMaterial(id: string | number): Promise<void> {
  return request<void>(`/materials/${id}`, {
    method: 'DELETE',
  })
}

// ---------------------------------------------------------------------------
// Tin nhắn (Conversations)
// ---------------------------------------------------------------------------

export function fetchThreads(): Promise<ChatThread[]> {
  return request<ChatThread[]>('/conversations')
}

export function fetchMessages(threadId: string): Promise<ChatMessage[]> {
  return request<ChatMessage[]>(`/conversations/${threadId}/messages`)
}

export function sendThreadMessage(threadId: string, body: string): Promise<ChatMessage> {
  return request<ChatMessage>(`/conversations/${threadId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  })
}

// ---------------------------------------------------------------------------
// Báo cáo điểm danh (Reports)
// ---------------------------------------------------------------------------

export function fetchClassAttendanceReport(
  classId: string | number,
  from?: string,
  to?: string,
): Promise<ClassAttendanceReport> {
  return request<ClassAttendanceReport>(
    `/reports/attendance/classes/${classId}${buildDateQuery(from, to)}`,
  )
}

export function fetchStudentAttendanceReport(
  studentId: number,
  from?: string,
  to?: string,
): Promise<StudentAttendanceReport> {
  return request<StudentAttendanceReport>(
    `/reports/attendance/students/${studentId}${buildDateQuery(from, to)}`,
  )
}

// ---------------------------------------------------------------------------
// Quản trị (chỉ vai trò ADMIN ở frontend; backend vẫn kiểm tra quyền ở API)
// ---------------------------------------------------------------------------

export function fetchOrganizationMembers(organizationId: number): Promise<AdminMember[]> {
  return request<AdminMember[]>(`/organizations/${organizationId}/members`)
}

export function createOrganizationMember(
  organizationId: number,
  input: CreateMemberInput,
): Promise<AdminMemberCreated> {
  return request<AdminMemberCreated>(`/organizations/${organizationId}/members`, {
    method: 'POST',
    body: JSON.stringify({
      email: input.email.trim(),
      fullName: input.fullName.trim() || null,
      role: input.role,
    }),
  })
}

export function updateOrganizationMemberStatus(
  organizationId: number,
  userId: number,
  status: AdminMemberStatus,
): Promise<AdminMember> {
  return request<AdminMember>(
    `/organizations/${organizationId}/members/${userId}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  )
}

export function fetchOrganizationCourses(organizationId: number): Promise<AdminCourse[]> {
  return request<AdminCourse[]>(`/organizations/${organizationId}/courses`)
}

export function createOrganizationCourse(
  organizationId: number,
  input: CreateCourseInput,
): Promise<AdminCourse> {
  return request<AdminCourse>(`/organizations/${organizationId}/courses`, {
    method: 'POST',
    body: JSON.stringify({
      name: input.name.trim(),
      subject: input.subject.trim(),
      grade: input.grade.trim() || null,
      description: input.description.trim() || null,
    }),
  })
}

export function updateOrganizationCourse(
  courseId: number,
  patch: Partial<CreateCourseInput> & { status?: AdminCourse['status'] },
): Promise<AdminCourse> {
  return request<AdminCourse>(`/organizations/courses/${courseId}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export function fetchAuditLogs(page = 0, size = 100): Promise<AuditLogItem[]> {
  return request<AuditLogItem[]>(`/audit-logs?page=${page}&size=${size}`)
}
