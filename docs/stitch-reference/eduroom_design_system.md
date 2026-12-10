---
name: "EduRoom Studio"
description: "A crisp, cobalt-and-marigold light-first design system built for interactive online classrooms, collaborative whiteboards, and Vietnamese LMS workflows."
---

## Overview

EduRoom Studio is a modern, trustworthy, and studio-clean design system crafted for interactive digital classrooms, collaborative whiteboards, and academic management. It pairs a high-clarity **Deep Cobalt** primary with **Marigold** accents on airy slate-tinted paper surfaces so teachers and students can focus on live instruction, drawing, and discussion without visual fatigue.

## Colors

The palette anchors on **Deep Cobalt** (`#0037B0` / `#1D4ED8`) for primary actions, active tools, and academic authority, paired with **Marigold** (`#FEA619` / `#855300`) for classroom highlights, hand-raise cues, and participation rewards. Surfaces step cleanly from pure white whiteboard canvases (`#FFFFFF`) to soft cool-slate panels (`#F3F2FE` and `#EDEDF9`).

- **Primary:** Deep Cobalt for primary CTAs, active whiteboard tools, and selected navigation states.
- **Secondary:** Warm Marigold for poll highlights, raise-hand indicators, and student engagement cues.
- **Semantic Status:** Emerald green (`#15803D`) for active/connected/consented states, amber (`#B45309`) for pending/warning states, and crimson (`#BA1A1A`) for live recording indicators and mute/end-session controls.

```yaml
colors:
  accent: "#F59E0B"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#0037B0"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#855300"
    on-secondary: "#FFFFFF"
    secondary-container: "#FEA619"
    on-secondary-container: "#684000"
    tertiary: "#7F2500"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A73400"
    on-tertiary-container: "#FFC9B7"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF8FF"
    on-background: "#1A1B23"
    surface: "#FAF8FF"
    surface-dim: "#D9D9E5"
    surface-bright: "#FAF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F2FE"
    surface-container: "#EDEDF9"
    surface-container-high: "#E8E7F3"
    surface-container-highest: "#E2E1ED"
    on-surface: "#1A1B23"
    surface-variant: "#E0E1F4"
    on-surface-variant: "#434655"
    outline: "#747686"
    outline-variant: "#C4C5D7"
    inverse-surface: "#2E3039"
    inverse-on-surface: "#F0F0FB"
    inverse-primary: "#B7C4FF"
  dark:
    primary: "#B7C4FF"
    on-primary: "#002682"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#FFB95F"
    on-secondary: "#472A00"
    secondary-container: "#EE9800"
    on-secondary-container: "#5B3800"
    tertiary: "#FFB59C"
    on-tertiary: "#5C1900"
    tertiary-container: "#A73400"
    on-tertiary-container: "#FFC9B7"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#11131B"
    on-background: "#E2E1ED"
    surface: "#11131B"
    surface-dim: "#11131B"
    surface-bright: "#373942"
    surface-container-lowest: "#0C0E16"
    surface-container-low: "#1A1B23"
    surface-container: "#1E1F27"
    surface-container-high: "#282932"
    surface-container-highest: "#33343D"
    on-surface: "#E2E1ED"
    surface-variant: "#434655"
    on-surface-variant: "#C4C5D7"
    outline: "#8E90A0"
    outline-variant: "#434655"
    inverse-surface: "#E2E1ED"
    inverse-on-surface: "#2E3039"
    inverse-primary: "#2151DA"
```

## Typography

EduRoom Studio pairs **Plus Jakarta Sans** for crisp geometric headings, **Be Vietnam Pro** for native-grade Vietnamese body legibility and UI controls, and **JetBrains Mono** for session timers, attendance counts, and classroom codes. Every level above `32px` defines a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Be Vietnam Pro"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Be Vietnam Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Be Vietnam Pro"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop classroom views use a **split 70/30 canvas-first workspace**: the interactive whiteboard occupies ~68–70% of the horizontal stage with a floating PiP teacher video and left-docked drawing tools, while the right collaboration sidebar (~340px–360px) houses stacked participant video tiles above tabbed Chat, Poll, and Thành viên panels. Spacing follows a strict `4px` base grid.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies primarily on **tonal surface layering** (`surface` → `surface-container-low` → `surface-container-lowest`) paired with crisp `1px` `outline-variant` borders. Floating classroom controls (the whiteboard drawing dock, PiP video frame, and bottom media control pill) use soft ambient shadows (`0 8px 24px rgba(26, 27, 35, 0.08)`) to lift cleanly above the whiteboard without heavy drop-shadow clutter.

## Shapes

Panels and containers use generous `16px` (`lg`) corners, inner cards and chat bubbles use `12px` (`md`), interactive buttons and inputs use `10px` (`DEFAULT`), and floating media control docks, badges, and status chips use full `9999px` (`full`) pills.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and immediate so live classroom interactions never lag behind a teacher's cursor. Tool switches and button states complete within `100ms`, while drawers and poll cards enter smoothly over `200ms`. Respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and `color`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, encouraging, and academic in Vietnamese (Tiếng Việt chuẩn mực, thân thiện, trực diện). Avoid slang or overly stiff bureaucratic phrasing.
- **Capitalisation:** Sentence case for headings, buttons, and tabs (e.g., `Bắt đầu ghi hình`, `Tạo bình chọn mới`, `Giơ tay phát biểu`).
- **Terminology:** Use consistent SRS domain terms: `Buổi học`, `Bảng trắng`, `Điểm danh`, `Bình chọn (Poll)`, `Đồng thuận (Consent)`, `Giáo viên`, `Trợ giảng`, `Học sinh`.
- **Action labels:** Verb-first labels (`Chia sẻ màn hình`, `Gửi bình chọn`, `Kết thúc buổi học`).
- **Numbers & time:** Use `tabular-nums` for session timers (`00:42:18`), attendance ratios (`24/25`), and poll percentages (`75%`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Avatar** → `@components/avatar.html` — `avatar-image`, `avatar-editable`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
