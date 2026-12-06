import React from 'react'
import { AlertCircle, CheckCircle2, Circle, Clock3, LoaderCircle } from 'lucide-react'
import { ACTIVE_STATUSES, statusLabel, statusTone } from '../api'

export function StatusBadge({ value, children, compact = false }) {
  const normalized = (value || 'unknown').toLowerCase()
  const tone = statusTone(normalized)
  const active = ACTIVE_STATUSES.has(normalized)
  const label = children || statusLabel(normalized)

  const Icon = active
    ? LoaderCircle
    : tone === 'good'
      ? CheckCircle2
      : tone === 'waiting'
        ? Clock3
        : tone === 'bad'
          ? AlertCircle
          : Circle

  return (
    <span
      className={`status status-${tone} ${compact ? 'status-compact' : ''}`}
      aria-label={`Status: ${label}`}
    >
      <Icon size={12} className={active ? 'spin' : undefined} aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}
