import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 22, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    ...props,
  }
}

export function IconCompass(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.4 8.6l-1.8 5-5 1.8 1.8-5 5-1.8Z" />
    </svg>
  )
}

export function IconLayers(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M12 3.5 4 8l8 4.5L20 8l-8-4.5Z" />
      <path d="m4.6 12.2 7.4 4.2 7.4-4.2" />
      <path d="m4.6 16.3 7.4 4.2 7.4-4.2" />
    </svg>
  )
}

export function IconClock(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.4V12l3.2 2" />
    </svg>
  )
}

export function IconUser(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="8.4" r="3.6" />
      <path d="M4.8 20c.7-3.6 3.6-5.6 7.2-5.6s6.5 2 7.2 5.6" />
    </svg>
  )
}

export function IconPlus(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function IconCheck(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="m4.8 12.4 4.4 4.3L19.2 6.8" />
    </svg>
  )
}

export function IconChevronRight(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
    </svg>
  )
}

export function IconChevronDown(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="m5.5 9.5 6.5 6.5 6.5-6.5" />
    </svg>
  )
}

export function IconSearch(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.6 15.6 4.2 4.2" />
    </svg>
  )
}

export function IconClose(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

export function IconTrash(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M4.8 7h14.4M9.6 7V4.8h4.8V7M6.6 7l.9 12.2h9l.9-12.2" />
      <path d="M10.4 10.6v5.2M13.6 10.6v5.2" />
    </svg>
  )
}

export function IconEdit(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M4.8 19.2h4.3L19 9.3a2 2 0 0 0 0-2.8l-1.5-1.5a2 2 0 0 0-2.8 0L4.8 14.9v4.3Z" />
      <path d="m13.6 6.9 3.5 3.5" />
    </svg>
  )
}

export function IconDownload(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M12 3.8v11.4M7.6 11l4.4 4.4 4.4-4.4" />
      <path d="M4.6 19.4h14.8" />
    </svg>
  )
}

export function IconUpload(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M12 15.4V4M7.6 8.4 12 4l4.4 4.4" />
      <path d="M4.6 19.4h14.8" />
    </svg>
  )
}

export function IconRefresh(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M19.2 12a7.2 7.2 0 1 1-2.2-5.2" />
      <path d="M19.6 4.6v4.6h-4.6" />
    </svg>
  )
}

export function IconUndo(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M8.4 6.6 4.8 10.2l3.6 3.6" />
      <path d="M4.8 10.2h8.4a5.4 5.4 0 0 1 0 10.8H9.6" />
    </svg>
  )
}

export function IconPin(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M12 21s6.2-5.4 6.2-10.2A6.2 6.2 0 0 0 5.8 10.8C5.8 15.6 12 21 12 21Z" />
      <circle cx="12" cy="10.6" r="2.2" />
    </svg>
  )
}

export function IconGlobe(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.8" />
      <path d="M3.4 12h17.2M12 3.2c2.4 2.4 3.6 5.4 3.6 8.8s-1.2 6.4-3.6 8.8c-2.4-2.4-3.6-5.4-3.6-8.8S9.6 5.6 12 3.2Z" />
    </svg>
  )
}

export function IconChina(p: IconProps) {
  return (
    <svg {...base(p)}>
      <path d="M4.2 7.6 9 5.2l5.4 2.4 5.4-2.4v11.2L14.4 19 9 16.6l-4.8 2.4V7.6Z" />
      <path d="M9 5.2v11.4M14.4 7.6V19" />
    </svg>
  )
}

export function IconInfo(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="12" cy="12" r="8.8" />
      <path d="M12 10.8v5.4M12 7.8v.1" />
    </svg>
  )
}

export function IconShare(p: IconProps) {
  return (
    <svg {...base(p)}>
      <circle cx="17.5" cy="5.6" r="2.5" />
      <circle cx="6.5" cy="12" r="2.5" />
      <circle cx="17.5" cy="18.4" r="2.5" />
      <path d="m8.7 10.7 6.6-3.8M8.7 13.3l6.6 3.8" />
    </svg>
  )
}
