import type {
  AdminCourse,
  AdminMember,
  AdminMemberCreated,
  AdminMemberStatus,
  AdminUpdateUserInput,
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
  CreateConversationInput,
  CreateCourseInput,
  CreateExamInput,
  CreateMaterialInput,
  CreateMemberInput,
  CreateOrganizationInput,
  CreateParentLinkInput,
  CreatePollInput,
  CreateQuestionInput,
  CreateSessionInput,
  CreateSubjectInput,
  CreateTodoInput,
  EnrollStudentInput,
  ExamAnswerInput,
  ExamAttemptItem,
  ExamItem,
  ExamStatus,
  FileType,
  GradeExamAttemptInput,
  GradeReportDto,
  LibraryFile,
  NotificationItem,
  OrganizationItem,
  ParentLinkItem,
  ParentLinkStatus,
  PaymentItem,
  PlanItem,
  PollItem,
  QuestionItem,
  QuestionType,
  RecordingItem,
  RtcConfigDto,
  SaveWhiteboardInput,
  ScheduleItem,
  SessionAttendance,
  SessionItem,
  SessionParticipant,
  SessionState,
  StudentAttendanceReport,
  SubjectItem,
  SubmitConsentInput,
  SubscriptionStatusDto,
  TodoItem,
  UpdateAssignmentInput,
  UpdateClassInput,
  UpdateExamInput,
  UpdateOrganizationSettingsInput,
  UpdateProfileInput,
  UpdateQuestionInput,
  UpdateSessionInput,
  UpdateSubjectInput,
  UploadedFileDto,
  WhiteboardStateDto,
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

export function getAccessToken(): string | null {
  return accessToken
}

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

function normalizeApiPath(path: string): string {
  if (path.startsWith('/api/')) {
    return path.slice(4)
  }
  return path.startsWith('/') ? path : `/${path}`
}

async function request<T>(path: string, init?: RequestInit, allowRetry = true): Promise<T> {
  const headers = new Headers(init?.headers)
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData
  if (init?.body != null && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const sentToken = accessToken
  if (sentToken) {
    headers.set('Authorization', `Bearer ${sentToken}`)
  }

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${normalizeApiPath(path)}`, { ...init, headers })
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

async function requestFormData<T>(
  path: string,
  buildForm: () => FormData,
  method = 'POST',
  allowRetry = true,
): Promise<T> {
  return request<T>(
    path,
    {
      method,
      body: buildForm(),
    },
    allowRetry,
  )
}

function buildDateQuery(from?: string, to?: string): string {
  const params = new URLSearchParams()
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

// ---------------------------------------------------------------------------
// Helpers lưu trữ tệp nhị phân (Binary Storage & Authenticated Media URLs)
// ---------------------------------------------------------------------------

/**
 * Tạo URL tải/xem tệp hoặc luồng video có đính kèm `?token=` / `&token=` để dùng
 * trực tiếp trong `<img src>`, `<video src>`, `<iframe src>` hoặc mở tab mới.
 */
export function buildAuthenticatedFileUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return ''
  if (pathOrUrl.startsWith('blob:') || pathOrUrl.startsWith('data:')) {
    return pathOrUrl
  }
  let resolved: string
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    resolved = pathOrUrl
  } else if (pathOrUrl.startsWith('/api/')) {
    resolved =
      BASE_URL === '/api'
        ? pathOrUrl
        : `${BASE_URL.replace(/\/$/, '')}${pathOrUrl.slice(4)}`
  } else if (pathOrUrl.startsWith('/')) {
    resolved = `${BASE_URL.replace(/\/$/, '')}${pathOrUrl}`
  } else {
    resolved = `${BASE_URL.replace(/\/$/, '')}/files/download?key=${encodeURIComponent(pathOrUrl)}`
  }

  if (!accessToken || /[?&]token=/.test(resolved)) {
    return resolved
  }
  const separator = resolved.includes('?') ? '&' : '?'
  return `${resolved}${separator}token=${encodeURIComponent(accessToken)}`
}

export function uploadMultipartFile(file: File, folder?: string): Promise<UploadedFileDto> {
  return requestFormData<UploadedFileDto>('/files/upload', () => {
    const form = new FormData()
    form.append('file', file)
    if (folder) {
      form.append('folder', folder)
    }
    return form
  })
}

export async function downloadAuthenticatedBlob(
  path: string,
  filename: string,
  allowRetry = true,
): Promise<void> {
  const headers = new Headers()
  const sentToken = accessToken
  if (sentToken) {
    headers.set('Authorization', `Bearer ${sentToken}`)
  }

  const targetUrl =
    path.startsWith('http://') || path.startsWith('https://')
      ? path
      : `${BASE_URL}${normalizeApiPath(path)}`

  let response: Response
  try {
    response = await fetch(targetUrl, { method: 'GET', headers })
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Không kết nối được tới máy chủ để tải tệp.',
    )
  }

  if (response.status === 401 && allowRetry && refreshToken) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      return downloadAuthenticatedBlob(path, filename, false)
    }
  }

  if (!response.ok) {
    throw await parseError(response)
  }

  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  try {
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  }
}

// ---------------------------------------------------------------------------
// Xác thực, Hồ sơ cá nhân & Quản trị người dùng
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
    role: 'TEACHER' | 'STUDENT' | 'PARENT'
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

export async function updateMyProfile(payload: UpdateProfileInput): Promise<AuthUser> {
  const user = await request<AuthUser>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify({
      fullName: payload.fullName?.trim() || undefined,
      dateOfBirth: payload.dateOfBirth || undefined,
      phone: payload.phone !== undefined ? payload.phone : undefined,
      bio: payload.bio !== undefined ? payload.bio : undefined,
      avatarKey: payload.avatarKey !== undefined ? payload.avatarKey : undefined,
    }),
  })
  updateStoredSession({ user })
  return user
}

export async function updateMyDateOfBirth(dateOfBirth: string): Promise<AuthUser> {
  return updateMyProfile({ dateOfBirth })
}

export function fetchAdminUsers(): Promise<AuthUser[]> {
  return request<AuthUser[]>('/admin/users')
}

export function updateAdminUser(
  id: number,
  payload: AdminUpdateUserInput,
): Promise<AuthUser> {
  return request<AuthUser>(`/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export async function fetchMyOrganizations(): Promise<OrganizationItem[]> {
  const organizations = await request<OrganizationItem[]>('/organizations/mine')
  updateStoredSession({ organizations })
  return organizations
}

export async function createOrganization(
  payload: CreateOrganizationInput,
): Promise<OrganizationItem> {
  const created = await request<OrganizationItem>('/organizations', {
    method: 'POST',
    body: JSON.stringify({
      name: payload.name.trim(),
      type: payload.type ?? 'SCHOOL',
      description: payload.description?.trim() || null,
    }),
  })
  const current = readSession()
  if (current) {
    const exists = current.organizations.some((org) => org.id === created.id)
    updateStoredSession({
      organizations: exists
        ? current.organizations.map((org) => (org.id === created.id ? created : org))
        : [...current.organizations, created],
    })
  }
  return created
}

export async function updateOrganizationSettings(
  orgId: number,
  payload: UpdateOrganizationSettingsInput,
): Promise<OrganizationItem> {
  const updated = await request<OrganizationItem>(`/organizations/${orgId}/settings`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
  const current = readSession()
  if (current) {
    updateStoredSession({
      organizations: current.organizations.map((org) =>
        org.id === updated.id ? updated : org,
      ),
    })
  }
  return updated
}

export function fetchSubjects(orgId: number): Promise<SubjectItem[]> {
  return request<SubjectItem[]>(`/organizations/${orgId}/subjects`)
}

export function createSubject(
  orgId: number,
  payload: CreateSubjectInput,
): Promise<SubjectItem> {
  return request<SubjectItem>(`/organizations/${orgId}/subjects`, {
    method: 'POST',
    body: JSON.stringify({
      code: payload.code?.trim() || undefined,
      name: payload.name.trim(),
      gradeLevel: payload.gradeLevel?.trim() || payload.grade?.trim() || null,
      grade: payload.grade?.trim() || payload.gradeLevel?.trim() || null,
      description: payload.description?.trim() || null,
      active: payload.active ?? true,
    }),
  })
}

export async function updateSubject(
  subjectId: number,
  payload: UpdateSubjectInput,
): Promise<SubjectItem> {
  const body = JSON.stringify(payload)
  try {
    return await request<SubjectItem>(`/subjects/${subjectId}`, {
      method: 'PATCH',
      body,
    })
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
      return request<SubjectItem>(`/organizations/subjects/${subjectId}`, {
        method: 'PATCH',
        body,
      })
    }
    throw error
  }
}

export async function deleteSubject(subjectId: number): Promise<void> {
  try {
    await request<void>(`/subjects/${subjectId}`, { method: 'DELETE' })
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
      await request<void>(`/organizations/subjects/${subjectId}`, { method: 'DELETE' })
      return
    }
    throw error
  }
}

// ---------------------------------------------------------------------------
// Liên kết Phụ huynh – Học sinh (Parent Links - FR-ORG-08)
// ---------------------------------------------------------------------------

export function fetchMyParentLinks(): Promise<ParentLinkItem[]> {
  return request<ParentLinkItem[]>('/parent-links/mine')
}

export function createParentLink(
  payload: CreateParentLinkInput,
): Promise<ParentLinkItem> {
  return request<ParentLinkItem>('/parent-links', {
    method: 'POST',
    body: JSON.stringify({
      studentEmail: payload.studentEmail?.trim() || undefined,
      studentId: payload.studentId ?? undefined,
      parentEmail: payload.parentEmail?.trim() || undefined,
      parentId: payload.parentId ?? undefined,
      relation: payload.relation?.trim() || 'PHỤ HUYNH',
      organizationId: payload.organizationId ?? undefined,
    }),
  })
}

export function updateParentLinkStatus(
  id: number,
  status: ParentLinkStatus,
): Promise<ParentLinkItem> {
  return request<ParentLinkItem>(`/parent-links/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function fetchOrgParentLinks(orgId: number): Promise<ParentLinkItem[]> {
  return request<ParentLinkItem[]>(
    `/parent-links?organizationId=${encodeURIComponent(String(orgId))}`,
  )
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
// Lịch dạy, Buổi học trực tuyến, Bảng trắng & Bản ghi hình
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

export function updateSession(
  id: string | number,
  payload: UpdateSessionInput,
): Promise<SessionItem> {
  return request<SessionItem>(`/sessions/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...payload,
      title: payload.title?.trim() || undefined,
      room: payload.room === null ? null : payload.room?.trim() || undefined,
    }),
  })
}

export function deleteSession(id: string | number): Promise<void> {
  return request<void>(`/sessions/${id}`, {
    method: 'DELETE',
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

export function toggleSessionRecording(
  id: string | number,
  recording: boolean,
): Promise<SessionItem> {
  return request<SessionItem>(`/sessions/${id}/recording`, {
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

export function fetchSessionRtcConfig(id: string | number): Promise<RtcConfigDto> {
  return request<RtcConfigDto>(`/sessions/${id}/rtc-config`)
}

export function fetchWhiteboardState(
  sessionId: string | number,
): Promise<WhiteboardStateDto> {
  return request<WhiteboardStateDto>(`/sessions/${sessionId}/whiteboard`)
}

export function saveWhiteboardState(
  sessionId: string | number,
  payload: SaveWhiteboardInput,
): Promise<WhiteboardStateDto> {
  return request<WhiteboardStateDto>(`/sessions/${sessionId}/whiteboard`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function saveWhiteboardSnapshot(
  sessionId: string | number,
  file: File | Blob,
): Promise<WhiteboardStateDto> {
  return requestFormData<WhiteboardStateDto>(
    `/sessions/${sessionId}/whiteboard/snapshot`,
    () => {
      const form = new FormData()
      const fileObj =
        file instanceof File
          ? file
          : new File([file], `whiteboard-${sessionId}.png`, {
              type: file.type || 'image/png',
            })
      form.append('file', fileObj)
      return form
    },
  )
}

export function fetchRecordings(params?: {
  classId?: string | number
  sessionId?: string | number
  organizationId?: number
}): Promise<RecordingItem[]> {
  const qs = new URLSearchParams()
  if (params?.classId != null) qs.set('classId', String(params.classId))
  if (params?.sessionId != null) qs.set('sessionId', String(params.sessionId))
  if (params?.organizationId != null) qs.set('organizationId', String(params.organizationId))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return request<RecordingItem[]>(`/recordings${suffix}`)
}

export function uploadSessionRecording(
  sessionId: string | number,
  file: File | Blob,
  meta?: { title?: string; durationSeconds?: number; fileName?: string },
): Promise<RecordingItem> {
  return requestFormData<RecordingItem>(`/sessions/${sessionId}/recordings`, () => {
    const form = new FormData()
    const fileObj =
      file instanceof File
        ? file
        : new File([file], meta?.fileName ?? `session-${sessionId}.webm`, {
            type: file.type || 'video/webm',
          })
    form.append('file', fileObj)
    if (meta?.title) form.append('title', meta.title)
    if (meta?.durationSeconds != null) {
      form.append('durationSeconds', String(Math.max(0, Math.round(meta.durationSeconds))))
    }
    return form
  })
}

export function deleteRecording(id: string | number): Promise<void> {
  return request<void>(`/recordings/${id}`, {
    method: 'DELETE',
  })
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
      correctOptionIndex: input.correctOptionIndex ?? undefined,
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
// Đồng thuận ghi hình & xử lý dữ liệu (Consents - FR-ORG-10 / BR-10)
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
      attachmentKey: input.attachmentKey ?? undefined,
      attachmentName: input.attachmentName ?? undefined,
    }),
  })
}

export function updateAssignment(
  id: string | number,
  payload: UpdateAssignmentInput,
): Promise<Assignment> {
  return request<Assignment>(`/assignments/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteAssignment(id: string | number): Promise<void> {
  return request<void>(`/assignments/${id}`, {
    method: 'DELETE',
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

export function uploadSubmissionFile(
  assignmentId: string | number,
  file: File,
  content = '',
): Promise<AssignmentSubmission> {
  return requestFormData<AssignmentSubmission>(
    `/assignments/${assignmentId}/submissions/upload`,
    () => {
      const form = new FormData()
      form.append('file', file)
      if (content !== undefined) {
        form.append('content', content)
      }
      return form
    },
  )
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
      storageKey: input.storageKey ?? undefined,
      contentType: input.contentType ?? undefined,
      folderPath: input.folderPath ?? undefined,
    }),
  })
}

export function uploadMaterialFile(
  file: File,
  meta?: {
    name?: string
    type?: FileType
    classId?: number | string | null
    folderPath?: string
    color?: string
    organizationId?: number | null
  },
): Promise<LibraryFile> {
  return requestFormData<LibraryFile>('/materials/upload', () => {
    const form = new FormData()
    form.append('file', file)
    if (meta?.name) form.append('name', meta.name.trim())
    if (meta?.type) form.append('type', meta.type)
    if (meta?.classId != null && meta.classId !== '') {
      form.append('classId', String(meta.classId))
    }
    if (meta?.folderPath) form.append('folderPath', meta.folderPath)
    if (meta?.color) form.append('color', meta.color)
    if (meta?.organizationId != null) {
      form.append('organizationId', String(meta.organizationId))
    }
    return form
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

export function createConversation(payload: CreateConversationInput): Promise<ChatThread> {
  return request<ChatThread>('/conversations', {
    method: 'POST',
    body: JSON.stringify({
      name: payload.name?.trim() || undefined,
      participantEmail: payload.participantEmail?.trim() || undefined,
      participantId: payload.participantId ?? undefined,
      participantIds: payload.participantIds ?? undefined,
      classId: payload.classId ?? undefined,
      group: payload.group ?? undefined,
      initialMessage: payload.initialMessage?.trim() || undefined,
    }),
  })
}

export function markConversationRead(id: string | number): Promise<ChatThread | void> {
  return request<ChatThread | void>(`/conversations/${id}/read`, {
    method: 'PATCH',
  })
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
// Báo cáo điểm danh, Bảng điểm & Xuất CSV (Reports & Audit Export)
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

export function exportClassAttendanceCsv(
  classId: string | number,
  from?: string,
  to?: string,
): Promise<void> {
  return downloadAuthenticatedBlob(
    `/reports/attendance/classes/${classId}/export${buildDateQuery(from, to)}`,
    `diem-danh-lop-${classId}.csv`,
  )
}

export function fetchClassGradeReport(
  classId: string | number,
): Promise<GradeReportDto> {
  return request<GradeReportDto>(`/reports/grades/classes/${classId}`)
}

export function exportClassGradesCsv(classId: string | number): Promise<void> {
  return downloadAuthenticatedBlob(
    `/reports/grades/classes/${classId}/export`,
    `bang-diem-lop-${classId}.csv`,
  )
}

export function exportAuditLogsCsv(organizationId?: number | null): Promise<void> {
  const suffix = organizationId != null ? `?organizationId=${organizationId}` : ''
  return downloadAuthenticatedBlob(`/audit-logs/export${suffix}`, 'nhat-ky-kiem-toan.csv')
}

// ---------------------------------------------------------------------------
// Thi trực tuyến & Ngân hàng câu hỏi (Online Exams - FR-LMS-05..09)
// ---------------------------------------------------------------------------

function normalizeQuestion(raw: QuestionItem): QuestionItem {
  const text = raw.content ?? raw.prompt ?? ''
  return {
    ...raw,
    content: text,
    prompt: raw.prompt ?? text,
  }
}

export async function fetchQuestions(params?: {
  classId?: number | string
  organizationId?: number
  subject?: string
  type?: QuestionType
}): Promise<QuestionItem[]> {
  const qs = new URLSearchParams()
  if (params?.classId != null && params.classId !== '') qs.set('classId', String(params.classId))
  if (params?.organizationId != null) qs.set('organizationId', String(params.organizationId))
  if (params?.subject) qs.set('subject', params.subject)
  if (params?.type) qs.set('type', params.type)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  const items = await request<QuestionItem[]>(`/questions${suffix}`)
  return items.map(normalizeQuestion)
}

export async function createQuestion(payload: CreateQuestionInput): Promise<QuestionItem> {
  const text = (payload.content ?? payload.prompt ?? '').trim()
  const created = await request<QuestionItem>('/questions', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      content: text,
      prompt: text,
      points: payload.points ?? 1,
    }),
  })
  return normalizeQuestion(created)
}

export async function updateQuestion(
  id: number,
  payload: UpdateQuestionInput,
): Promise<QuestionItem> {
  const text =
    payload.content !== undefined || payload.prompt !== undefined
      ? (payload.content ?? payload.prompt ?? '').trim()
      : undefined
  const updated = await request<QuestionItem>(`/questions/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      ...payload,
      ...(text !== undefined ? { content: text, prompt: text } : {}),
    }),
  })
  return normalizeQuestion(updated)
}

export function deleteQuestion(id: number): Promise<void> {
  return request<void>(`/questions/${id}`, {
    method: 'DELETE',
  })
}

export function fetchExams(params?: {
  classId?: number | string
  organizationId?: number
}): Promise<ExamItem[]> {
  const qs = new URLSearchParams()
  if (params?.classId != null && params.classId !== '') qs.set('classId', String(params.classId))
  if (params?.organizationId != null) qs.set('organizationId', String(params.organizationId))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return request<ExamItem[]>(`/exams${suffix}`)
}

export function fetchExamDetail(examId: number | string): Promise<ExamItem> {
  return request<ExamItem>(`/exams/${examId}`)
}

export function createExam(payload: CreateExamInput): Promise<ExamItem> {
  return request<ExamItem>('/exams', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
    }),
  })
}

export function updateExam(
  examId: number | string,
  payload: UpdateExamInput,
): Promise<ExamItem> {
  return request<ExamItem>(`/exams/${examId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function updateExamStatus(
  examId: number | string,
  status: ExamStatus,
): Promise<ExamItem> {
  return request<ExamItem>(`/exams/${examId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function deleteExam(examId: number | string): Promise<void> {
  return request<void>(`/exams/${examId}`, {
    method: 'DELETE',
  })
}

export function startExamAttempt(examId: number | string): Promise<ExamAttemptItem> {
  return request<ExamAttemptItem>(`/exams/${examId}/attempts`, {
    method: 'POST',
  })
}

export function saveExamAnswers(
  attemptId: number | string,
  answers: ExamAnswerInput[],
): Promise<ExamAttemptItem> {
  return request<ExamAttemptItem>(`/exam-attempts/${attemptId}/answers`, {
    method: 'PUT',
    body: JSON.stringify({ answers }),
  })
}

export function submitExamAttempt(
  attemptId: number | string,
  answers?: ExamAnswerInput[],
): Promise<ExamAttemptItem> {
  return request<ExamAttemptItem>(`/exam-attempts/${attemptId}/submit`, {
    method: 'POST',
    body: answers ? JSON.stringify({ answers }) : undefined,
  })
}

export function fetchExamAttempts(examId: number | string): Promise<ExamAttemptItem[]> {
  return request<ExamAttemptItem[]>(`/exams/${examId}/attempts`)
}

export function fetchExamAttemptDetail(
  attemptId: number | string,
): Promise<ExamAttemptItem> {
  return request<ExamAttemptItem>(`/exam-attempts/${attemptId}`)
}

export function gradeExamAttempt(
  attemptId: number | string,
  payload: GradeExamAttemptInput,
): Promise<ExamAttemptItem> {
  return request<ExamAttemptItem>(`/exam-attempts/${attemptId}/grade`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

// ---------------------------------------------------------------------------
// Gói dịch vụ, Thuê bao & Thanh toán (Billing - FR-BIL-01..03)
// ---------------------------------------------------------------------------

export function fetchPlans(): Promise<PlanItem[]> {
  return request<PlanItem[]>('/plans')
}

export function fetchOrgSubscription(orgId: number): Promise<SubscriptionStatusDto> {
  return request<SubscriptionStatusDto>(`/organizations/${orgId}/subscription`)
}

export function checkoutSubscription(
  orgId: number,
  payload: {
    planCode: string
    billingCycle?: 'MONTHLY' | 'YEARLY' | string
    provider?: string
  },
): Promise<PaymentItem> {
  return request<PaymentItem>(`/organizations/${orgId}/subscription/checkout`, {
    method: 'POST',
    body: JSON.stringify({
      planCode: payload.planCode,
      billingCycle: payload.billingCycle ?? 'MONTHLY',
      provider: payload.provider ?? 'SANDBOX',
    }),
  })
}

export function confirmSandboxPayment(
  paymentId: number,
  success = true,
): Promise<PaymentItem> {
  return request<PaymentItem>(`/payments/${paymentId}/sandbox-confirm`, {
    method: 'POST',
    body: JSON.stringify({ success }),
  })
}

export function adminActivateSubscription(
  orgId: number,
  payload: { planCode: string; durationMonths?: number; expiresAt?: string },
): Promise<SubscriptionStatusDto> {
  return request<SubscriptionStatusDto>(`/organizations/${orgId}/subscription/activate`, {
    method: 'POST',
    body: JSON.stringify({
      planCode: payload.planCode,
      durationMonths: payload.durationMonths ?? 12,
      expiresAt: payload.expiresAt ?? undefined,
    }),
  })
}

export function fetchOrgPayments(orgId: number): Promise<PaymentItem[]> {
  return request<PaymentItem[]>(`/organizations/${orgId}/payments`)
}

// ---------------------------------------------------------------------------
// Quản trị tổ chức (chỉ vai trò ADMIN ở frontend; backend kiểm tra quyền ở API)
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
      subjectId: input.subjectId ?? undefined,
      code: input.code?.trim() || undefined,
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

export function fetchAuditLogs(page = 0, size = 100, organizationId?: number | null): Promise<AuditLogItem[]> {
  const orgSuffix = organizationId != null ? `&organizationId=${organizationId}` : ''
  return request<AuditLogItem[]>(`/audit-logs?page=${page}&size=${size}${orgSuffix}`)
}

/** Danh sách consent thuộc một tổ chức cho trang quản trị tổ chức (org-ADMIN hoặc ADMIN hệ thống). */
export function fetchOrgConsents(organizationId: number): Promise<ConsentItem[]> {
  return request<ConsentItem[]>(`/consents/organization/${organizationId}`)
}
