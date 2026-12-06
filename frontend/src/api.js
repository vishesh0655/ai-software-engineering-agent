export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '')

export const TERMINAL_STATUSES = new Set([
  'completed',
  'rejected',
  'tests_failed',
  'apply_failed',
  'rolled_back',
  'rollback_failed',
  'investigated',
  'failed',
])

export const ACTIVE_STATUSES = new Set([
  'indexing',
  'investigating',
  'generating_proposal',
  'applying',
  'testing',
  'analyzing_test_failure',
  'rolling_back',
  'running',
])

export async function api(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    })
  } catch {
    throw new Error('Buildmate could not connect to the backend. Make sure the FastAPI server is running on port 8001.')
  }

  let body = {}
  try {
    body = await response.json()
  } catch {
    /* Empty response */
  }

  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : body.detail?.message || ''
    const code = body.detail?.code
    const friendly = {
      OLLAMA_UNAVAILABLE: 'Could not reach Ollama. Make sure it is running, then retry indexing.',
      OLLAMA_TIMEOUT: 'Ollama took too long generating embeddings. The indexer retries automatically; please retry indexing.',
      EMBEDDING_FAILED: 'Ollama returned invalid embeddings. Check the configured embedding model and retry.',
      CHROMA_FAILED: 'The local vector index could not be updated. Check available disk space and backend logs, then retry.',
      PROJECT_PATH_INVALID: 'That project path is unavailable. Enter an existing folder accessible to the backend.',
    }
    if (code && friendly[code]) throw new Error(friendly[code])
    if (response.status === 404) throw new Error(detail || 'The requested project or task was not found.')
    if (response.status === 503) throw new Error(detail || 'A local AI service is unavailable. Check Ollama and the configured model.')
    if (response.status >= 500) throw new Error(detail || 'Buildmate could not complete the request. Try again or inspect the task details.')
    throw new Error(detail || `The request could not be completed (${response.status}).`)
  }
  return body
}

export function relativeTime(value) {
  if (!value) return 'Just now'
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000))
  if (Number.isNaN(seconds)) return 'Just now'
  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

export function statusLabel(value) {
  const normalized = (value || 'unknown').toLowerCase()
  const labels = {
    registered: 'Not indexed',
    empty: 'Not indexed',
    indexed: 'Indexed',
    indexing: 'Indexing',
    failed: 'Failed',
    awaiting_approval: 'Awaiting approval',
    applying: 'Applying',
    testing: 'Running tests',
    analyzing_test_failure: 'Analyzing failure',
    investigating: 'Investigating',
    generating_proposal: 'Drafting fix',
    investigated: 'Investigated',
    completed: 'Completed',
    tests_failed: 'Tests failed',
    apply_failed: 'Apply failed',
    rolling_back: 'Rolling back',
    rolled_back: 'Rolled back',
    rollback_failed: 'Rollback failed',
    rejected: 'Rejected',
    approved: 'Approved',
    pending: 'Pending',
    passed: 'Passed',
    connected: 'Connected',
  }
  return labels[normalized] || normalized.replaceAll('_', ' ')
}

export function statusTone(value) {
  const normalized = (value || 'unknown').toLowerCase()
  if (['indexed', 'connected', 'completed', 'passed', 'applied', 'approved', 'investigated'].includes(normalized)) {
    return 'good'
  }
  if ([
    'awaiting_approval',
    'pending',
    'indexing',
    'testing',
    'investigating',
    'generating_proposal',
    'applying',
    'analyzing_test_failure',
    'rolling_back',
    'running',
    'warning',
  ].includes(normalized)) {
    return 'waiting'
  }
  if (['failed', 'rejected', 'tests_failed', 'apply_failed', 'rollback_failed'].includes(normalized)) {
    return 'bad'
  }
  return 'neutral'
}

export function modeLabel(mode) {
  const labels = {
    auto: 'Automatic',
    investigate: 'Investigate',
    review: 'Code Review',
    change: 'Propose Fix',
  }
  return labels[mode] || mode || 'Auto'
}

export async function copyText(text) {
  if (!text) return false
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
