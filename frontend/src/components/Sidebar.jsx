import React, { useMemo, useState } from 'react'
import {
  AlertCircle, ChevronDown, Code2, FolderPlus, History, LoaderCircle,
  Monitor, Moon, Plus, RefreshCw, Search, Sun, X,
} from 'lucide-react'
import { modeLabel, relativeTime, statusLabel, statusTone } from '../api'
import { StatusBadge } from './StatusBadge'

function computeIndexProgress(progress) {
  if (!progress) return null
  const filesTotal = progress.files_discovered || 0
  const filesDone = progress.files_processed || 0
  const batchesTotal = progress.total_embedding_batches || 0
  const batchesDone = progress.embedding_batches_completed || 0
  if (batchesTotal > 0) {
    return Math.min(100, Math.round((batchesDone / batchesTotal) * 100))
  }
  if (filesTotal > 0) {
    return Math.min(100, Math.round((filesDone / filesTotal) * 50))
  }
  return null
}

export function Sidebar({
  projects,
  projectId,
  selected,
  tasks,
  activeTask,
  projectPath,
  setProjectPath,
  onSelectProject,
  onIndexProject,
  onSelectTask,
  onRefresh,
  busy,
  backendConnected,
  mobileNav,
  setMobileNav,
  sidebarRef,
  isNarrow,
  theme,
  onCycleTheme,
}) {
  const [showRegister, setShowRegister] = useState(false)
  const [taskQuery, setTaskQuery] = useState('')

  const registerOpen = showRegister || projects.length === 0
  const filteredTasks = useMemo(() => {
    const query = taskQuery.trim().toLowerCase()
    if (!query) return tasks
    return tasks.filter(item =>
      (item.request || '').toLowerCase().includes(query)
      || (item.status || '').toLowerCase().includes(query)
      || (item.mode || '').toLowerCase().includes(query)
    )
  }, [tasks, taskQuery])

  const progressPct = computeIndexProgress(selected?.indexing_progress)
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor
  const themeLabel = theme === 'dark' ? 'Dark' : theme === 'light' ? 'Light' : 'System'

  async function handleSubmit(event) {
    await onIndexProject(event)
    setShowRegister(false)
  }

  return (
    <aside
      className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}
      aria-label="Workspace navigation"
      ref={sidebarRef}
      inert={isNarrow && !mobileNav}
    >
      <div className="sidebar-top">
        <a className="brand" href="#workspace" aria-label="Buildmate workspace">
          <span className="brand-mark">
            <Code2 size={18} strokeWidth={2.2} />
          </span>
          <span className="brand-copy">
            <strong>Buildmate</strong>
            <small>ENGINEERING AGENT</small>
          </span>
        </a>
        <button
          className="icon-button nav-close"
          aria-label="Close workspace navigation"
          onClick={() => setMobileNav(false)}
        >
          <X size={17} />
        </button>
      </div>

      <div className="sidebar-section">
        <div className="sidebar-section-header">
          <span className="sidebar-section-label">WORKSPACE</span>
          {projects.length > 0 && (
            <button
              type="button"
              className="sidebar-action-link"
              onClick={() => setShowRegister(open => !open)}
              aria-expanded={registerOpen}
            >
              {registerOpen ? <X size={12} /> : <FolderPlus size={12} />}
              <span>{registerOpen ? 'Close' : 'Add project'}</span>
            </button>
          )}
        </div>

        <label className="field-label" htmlFor="project-select">
          Active project
        </label>
        <div className="select-wrap">
          <select
            id="project-select"
            value={projectId}
            onChange={event => onSelectProject(event.target.value)}
            aria-label="Select a registered project"
          >
            <option value="">Select a project…</option>
            {projects.map(project => (
              <option key={project.id} value={project.id}>
                {project.name} · {statusLabel(project.status)} ({project.file_count} files)
              </option>
            ))}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </div>

        {selected && (
          <div className="selected-project-card" aria-live="polite">
            <div className="selected-project-title">
              <strong title={selected.name}>{selected.name}</strong>
              <StatusBadge value={selected.status} compact />
            </div>
            <div className="project-counts">
              <span><b>{selected.file_count}</b> files</span>
              <span aria-hidden="true">·</span>
              <span><b>{selected.chunk_count}</b> chunks</span>
            </div>
          </div>
        )}

        {registerOpen && (
          <form className="index-form" onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="project-path">
              Register local codebase
            </label>
            <input
              id="project-path"
              value={projectPath}
              onChange={event => setProjectPath(event.target.value)}
              placeholder="/path/to/repository"
              autoComplete="off"
              required
              aria-describedby="path-help"
            />
            <span id="path-help" className="sr-only">
              Enter a local folder path accessible from the backend host.
            </span>
            <button
              className="button button-secondary index-button"
              disabled={!!busy || !projectPath.trim()}
            >
              {busy === 'index' ? (
                <>
                  <LoaderCircle className="spin" size={14} />
                  Indexing…
                </>
              ) : (
                <>
                  <Plus size={14} />
                  Register &amp; index
                </>
              )}
            </button>
          </form>
        )}

        {selected?.status === 'indexing' && (
          <div className="index-progress" role="status" aria-live="polite">
            <div className="index-progress-head">
              <LoaderCircle className="spin" size={14} />
              <strong>{selected.indexing_progress?.stage || 'Indexing'}</strong>
              {progressPct !== null && <span className="index-pct">{progressPct}%</span>}
            </div>
            <div className="progress-track" aria-hidden="true">
              <div
                className={`progress-fill ${progressPct === null ? 'is-indeterminate' : ''}`}
                style={progressPct !== null ? { width: `${Math.max(8, progressPct)}%` } : undefined}
              />
            </div>
            <small>
              {selected.indexing_progress?.files_processed || 0}/{selected.indexing_progress?.files_discovered || 0} files ·{' '}
              {selected.indexing_progress?.chunks_created || 0} chunks ·{' '}
              {selected.indexing_progress?.embedding_batches_completed || 0}/{selected.indexing_progress?.total_embedding_batches || 0} batches
            </small>
          </div>
        )}

        {selected?.status === 'failed' && selected.indexing_error && (
          <div className="index-error" role="status">
            <AlertCircle size={14} />
            <span>{selected.indexing_error} Use Reindex to retry.</span>
          </div>
        )}
      </div>

      <div className="sidebar-divider" />

      <div className="history-section">
        <div className="history-heading">
          <span className="sidebar-section-label">
            RECENT TASKS {tasks.length > 0 ? `(${tasks.length})` : ''}
          </span>
          <History size={14} aria-hidden="true" />
        </div>

        {tasks.length > 3 && (
          <div className="history-search">
            <Search size={13} aria-hidden="true" />
            <input
              type="search"
              value={taskQuery}
              onChange={event => setTaskQuery(event.target.value)}
              placeholder="Filter tasks…"
              aria-label="Filter recent tasks"
            />
          </div>
        )}

        <nav className="history-list" aria-label="Recent tasks">
          {filteredTasks.map(item => {
            const isSelected = activeTask?.task_id === item.task_id
            const tone = statusTone(item.status)
            return (
              <button
                key={item.task_id}
                type="button"
                className={`history-item ${isSelected ? 'history-selected' : ''}`}
                onClick={() => onSelectTask(item)}
              >
                <span className={`history-indicator tone-${tone}`} aria-hidden="true" />
                <span className="history-content">
                  <span className="history-title">{item.request}</span>
                  <span className="history-meta">
                    <span className="history-mode">{modeLabel(item.mode)}</span>
                    <StatusBadge value={item.status} compact />
                    <time dateTime={item.updated_at}>{relativeTime(item.updated_at)}</time>
                  </span>
                </span>
              </button>
            )
          })}
          {!tasks.length && (
            <div className="history-empty">
              <strong>No tasks yet</strong>
              <span>Run an agent task to see its investigation history here.</span>
            </div>
          )}
          {tasks.length > 0 && filteredTasks.length === 0 && (
            <div className="history-empty">
              <strong>No matching tasks</strong>
              <span>Try a different filter keyword.</span>
            </div>
          )}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <div className="connection-status">
          <span className={`connection-dot ${backendConnected ? 'is-connected' : 'is-offline'}`} aria-hidden="true" />
          <span>{backendConnected ? 'Backend online' : 'Backend offline'}</span>
          {!backendConnected && (
            <button
              type="button"
              className="retry-conn-btn"
              onClick={onRefresh}
              aria-label="Retry backend connection"
              title="Retry connection"
            >
              <RefreshCw size={12} />
            </button>
          )}
        </div>
        <button
          type="button"
          className="theme-toggle-btn"
          onClick={onCycleTheme}
          aria-label={`Theme: ${themeLabel}. Click to switch theme.`}
          title={`Theme: ${themeLabel}`}
        >
          <ThemeIcon size={13} aria-hidden="true" />
          <span>{themeLabel}</span>
        </button>
      </div>
    </aside>
  )
}
