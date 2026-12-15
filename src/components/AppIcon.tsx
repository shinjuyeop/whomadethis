interface AppIconProps {
  name:
    | 'map'
    | 'feed'
    | 'user'
    | 'search'
    | 'location'
    | 'arrow'
    | 'external'
    | 'x'
    | 'camera'
    | 'plus'
    | 'star'
    | 'pin'
}

export function AppIcon({ name }: AppIconProps) {
  if (name === 'external') {
    return (
      <svg className="app-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 19 19 5M6 5h13v13" />
      </svg>
    )
  }
  if (name === 'star') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        <path d="M10.94 3.06a1.18 1.18 0 0 1 2.12 0l2.56 5.16 5.7.83a1.18 1.18 0 0 1 .66 2.02l-4.13 4.02.98 5.68a1.18 1.18 0 0 1-1.72 1.25L12 19.34l-5.11 2.68a1.18 1.18 0 0 1-1.72-1.25l.98-5.68-4.13-4.02a1.18 1.18 0 0 1 .66-2.02l5.7-.83Z" />
      </svg>
    )
  }
  if (name === 'pin') {
    return (
      <svg className="app-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 10c0 5.3-8 12-8 12S4 15.3 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.75" />
      </svg>
    )
  }
  if (name === 'map') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m9 18-6 3V6l6-3 6 3 6-3v15l-6 3-6-3Z" />
        <path d="M9 3v15M15 6v15" />
      </svg>
    )
  }
  if (name === 'feed') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" />
      </svg>
    )
  }
  if (name === 'user') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
      </svg>
    )
  }
  if (name === 'search') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m16 16 5 5" />
      </svg>
    )
  }
  if (name === 'location') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <circle cx="12" cy="12" r="8" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
      </svg>
    )
  }
  if (name === 'x') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    )
  }
  if (name === 'camera') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 8h3l1.5-2h7L17 8h3v11H4z" />
        <circle cx="12" cy="13" r="3.5" />
      </svg>
    )
  }
  if (name === 'plus') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  )
}
