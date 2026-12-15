interface SegmentedProps<T extends string | number> {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  ariaLabel?: string
  compact?: boolean
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  ariaLabel,
  compact,
}: SegmentedProps<T>) {
  return (
    <div className={`segmented ${compact ? 'segmented--compact' : ''}`} role="tablist" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={`segmented__item ${value === option.value ? 'is-active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
