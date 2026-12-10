import type { CSSProperties } from 'react'

/**
 * Icon Material Symbols Outlined theo hệ thiết kế Stitch.
 * `name` là tên ligature của Material Symbols (ví dụ "notifications", "calendar_month").
 */
export function Icon({
  name,
  size = 20,
  className,
  style,
}: {
  name: string
  size?: number
  className?: string
  style?: CSSProperties
}) {
  return (
    <span
      className={className ? `material-symbols-outlined ${className}` : 'material-symbols-outlined'}
      style={{ fontSize: size, ...style }}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}
