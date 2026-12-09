import type { ClassItem, CreateClassInput, TodoItem } from '../types'

/**
 * Client mỏng gọi REST API của backend (backend Spring Boot trong thư mục /backend).
 *
 * - Mặc định gọi qua proxy Vite `/api` → backend (xem vite.config.ts).
 *   Đặt biến môi trường VITE_API_URL (ví dụ http://localhost:8080/api) khi muốn gọi trực tiếp.
 * - Demo MVP: nếu chưa có token, client tự đăng nhập bằng tài khoản giáo viên mẫu
 *   do backend seed (chung@eduroom.vn) rồi lưu token vào localStorage.
 *   Khi có trang đăng nhập thật, thay bước này bằng luồng đăng nhập của người dùng.
 * - Mọi hàm đều ném lỗi khi backend không reachable để tầng trên dùng dữ liệu mẫu dự phòng.
 */

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api'
const TOKEN_KEY = 'eduroom_token'
const DEMO_EMAIL = 'chung@eduroom.vn'
const DEMO_PASSWORD = 'Teacher123!'

let cachedToken: string | null = localStorage.getItem(TOKEN_KEY)
let loginPromise: Promise<string | null> | null = null
let backendReachable = false

/** Đã từng kết nối thành công tới backend trong phiên này chưa (để điều khiển fallback). */
export function isBackendReachable() {
  return backendReachable
}

async function ensureToken(): Promise<string | null> {
  if (cachedToken) {
    return cachedToken
  }
  loginPromise ??= (async () => {
    try {
      const response = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
      })
      if (!response.ok) {
        return null
      }
      const data = (await response.json()) as { accessToken: string }
      cachedToken = data.accessToken
      localStorage.setItem(TOKEN_KEY, data.accessToken)
      backendReachable = true
      return cachedToken
    } catch {
      return null
    }
  })()
  return loginPromise
}

async function apiFetch<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
  const token = await ensureToken()
  if (!token) {
    throw new Error('backend-unavailable')
  }
  const response = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  })
  if (response.status === 401 && !retried) {
    // Token hết hạn/giữa phiên bị thu hồi: xóa cache, đăng nhập lại và thử một lần.
    cachedToken = null
    loginPromise = null
    localStorage.removeItem(TOKEN_KEY)
    return apiFetch<T>(path, init, true)
  }
  if (!response.ok) {
    throw new Error(`API ${response.status} ${path}`)
  }
  backendReachable = true
  return (await response.json()) as T
}

export function fetchClasses(): Promise<ClassItem[]> {
  return apiFetch<ClassItem[]>('/classes')
}

export function fetchTodos(): Promise<TodoItem[]> {
  return apiFetch<TodoItem[]>('/todos')
}

export function createClassRemote(input: CreateClassInput): Promise<ClassItem> {
  return apiFetch<ClassItem>('/classes', {
    method: 'POST',
    body: JSON.stringify({
      title: input.title,
      subject: input.subject,
      grade: input.grade,
      time: input.time,
    }),
  })
}

export function setTodoDoneRemote(id: string, done: boolean): Promise<TodoItem> {
  return apiFetch<TodoItem>(`/todos/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ done }),
  })
}
