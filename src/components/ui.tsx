import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from './Icon'

const avatarColors = [
  '#ededf9',
  '#ffdad6',
  '#dcfce7',
  '#fef3c7',
  '#e0e1f4',
  '#ffc9b7',
  '#d9d9e5',
]

export function Avatar({
  name,
  size = 'md',
  online = false,
  className = '',
}: {
  name: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  online?: boolean
  className?: string
}) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  const colorIndex = name
    .split('')
    .reduce((total, char) => total + char.charCodeAt(0), 0) % avatarColors.length

  return (
    <span
      className={`avatar avatar-${size} ${className}`}
      style={{ background: avatarColors[colorIndex] }}
      title={name}
    >
      {initials}
      {online && <span className="avatar-online" />}
    </span>
  )
}

export function Progress({
  value,
  color,
  className = '',
}: {
  value: number
  color?: string
  className?: string
}) {
  return (
    <span className={`progress ${className}`}>
      <span
        className="progress-fill"
        style={{ width: `${Math.max(0, Math.min(value, 100))}%`, background: color }}
      />
    </span>
  )
}

export function Badge({
  children,
  tone = 'neutral',
  dot = false,
  className = '',
}: {
  children: ReactNode
  tone?: 'live' | 'upcoming' | 'done' | 'grading' | 'open' | 'closed' | 'urgent' | 'soft' | 'neutral'
  dot?: boolean
  className?: string
}) {
  return (
    <span className={`badge badge-${tone} ${className}`}>
      {dot && <span className="badge-dot" />}
      {children}
    </span>
  )
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  children: ReactNode
  active?: boolean
  tone?: 'default' | 'danger' | 'dark'
}

export function IconButton({
  label,
  children,
  active = false,
  tone = 'default',
  className = '',
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-button icon-button-${tone} ${active ? 'is-active' : ''} ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </button>
  )
}

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Toast({
  message,
  onClose,
}: {
  message: string
  onClose: () => void
}) {
  return (
    <div className="toast" role="status">
      <span className="toast-icon">
        <Icon name="check_circle" size={17}  />
      </span>
      <span>{message}</span>
      <button type="button" className="toast-close" onClick={onClose} aria-label="Đóng thông báo">
        <Icon name="close" size={15}  />
      </button>
    </div>
  )
}
