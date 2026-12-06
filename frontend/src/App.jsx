import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity, AlertCircle, Check, CheckCircle2, Copy, LoaderCircle,
  Menu, MessageSquareText, RotateCcw, ShieldCheck, Sparkles, Trash2, X,
} from 'lucide-react'
import { api, copyText, statusLabel, TERMINAL_STATUSES } from './api'
import { ActivityTimeline } from './components/ActivityTimeline'
import { AgentView } from './components/AgentView'
import { CodebaseView } from './components/CodebaseView'
import { GitPanel } from './components/GitPanel'
import { Modal } from './components/Modal'
import { Sidebar } from './components/Sidebar'
import { StatusBadge } from './components/StatusBadge'
import { WelcomeScreen } from './components/WelcomeScreen'

const THEME_ORDER = ['system', 'dark', 'light']

export function App() {
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState('')
  const [tasks, setTasks] = useState([])
  const [task, setTask] = useState(null)
  const [question, setQuestion] = useState('')
  const [taskRequest, setTaskRequest] = useState('')
  const [qaByProject, setQaByProject] = useState({})
  const [taskMode, setTaskMode] = useState('auto')
  const [workspaceTab, setWorkspaceTab] = useState('codebase')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [git, setGit] = useState(null)
  const [projectPath, setProjectPath] = useState('')
  const [modal, setModal] = useState(null)
  const [mobileNav, setMobileNav] = useState(false)
  const [backendConnected, setBackendConnected] = useState(false)
  const [copiedPath, setCopiedPath] = useState(false)
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('buildmate-theme')
      return THEME_ORDER.includes(saved) ? saved : 'system'
    } catch {
      return 'system'
    }
  })

  const closeModal = useCallback(() => setModal(null), [])
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia('(max-width: 720px)').matches)
  const sidebarRef = useRef(null)
  const mobileTriggerRef = useRef(null)
  const mobileNavWasOpen = useRef(false)

  const selected = projects.find(project => project.id === projectId)
  const qaHistory = qaByProject[projectId] || []
  const activeTask = task || tasks[0]
  const pendingApprovalCount = tasks.filter(item => item.status === 'awaiting_approval').length

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('buildmate-theme', theme)
    } catch {
      /* Ignore storage errors */
    }
  }, [theme])

  function cycleTheme() {
    setTheme(current => THEME_ORDER[(THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length])
  }

  const refresh = useCallback(async () => {
    try {
      const projectData = await api('/projects')
      setProjects(projectData.projects)
      setBackendConnected(true)
      if (projectId) {
        const history = await api(`/tasks?project_id=${encodeURIComponent(projectId)}`)
        setTasks(history.tasks)
      } else {
        setTasks([])
      }
    } catch (cause) {
      setBackendConnected(false)
      setError(cause.message)
    }
  }, [projectId])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (!selected || selected.status !== 'indexing') return
    const timer = setInterval(() => {
      api(`/projects/${encodeURIComponent(selected.id)}`)
        .then(latest =>
          setProjects(current => current.map(item => (item.id === latest.id ? latest : item)))
        )
        .catch(() => {})
    }, 1000)
    return () => clearInterval(timer)
  }, [selected?.id, selected?.status])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 720px)')
    const update = event => setIsNarrow(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (mobileNavWasOpen.current && !mobileNav && isNarrow) {
      mobileTriggerRef.current?.focus()
    }
    mobileNavWasOpen.current = mobileNav
  }, [mobileNav, isNarrow])

  useEffect(() => {
    if (!mobileNav) return
    sidebarRef.current?.querySelector('.nav-close')?.focus()
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        setMobileNav(false)
        mobileTriggerRef.current?.focus()
      }
      if (event.key === 'Tab') {
        const nodes = [
          ...sidebarRef.current.querySelectorAll(
            'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled)'
          ),
        ]
        if (!nodes.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileNav])

  useEffect(() => {
    if (!projectId) return
    let active = true
    api(`/projects/${encodeURIComponent(projectId)}/git`)
      .then(result => {
        if (active) setGit(result)
      })
      .catch(() => {
        if (active) setGit(null)
      })
    return () => {
      active = false
    }
  }, [projectId])

  useEffect(() => {
    if (!task?.task_id || TERMINAL_STATUSES.has(task.status) || (task.status === 'awaiting_approval' && !busy)) return
    const timer = setInterval(async () => {
      try {
        const latest = await api(`/tasks/${task.task_id}`)
        setTask(latest)
        await refresh()
      } catch (cause) {
        setError(cause.message)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [task?.task_id, task?.status, refresh, busy])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  async function perform(label, action, successMessage) {
    setError('')
    setBusy(label)
    try {
      const result = await action()
      if (successMessage) setToast(successMessage)
      return result
    } catch (cause) {
      setError(cause.message || 'The action could not be completed. Try again.')
      return null
    } finally {
      setBusy('')
    }
  }

  async function runProjectIndex(path) {
    const project = await api('/projects/index?background=true', {
      method: 'POST',
      body: JSON.stringify({ project_path: path }),
    })
    if (project.id !== projectId) {
      setTask(null)
      setGit(null)
      setTasks([])
    }
    setProjectId(project.id)
    setProjects(current =>
      current.some(item => item.id === project.id)
        ? current.map(item => (item.id === project.id ? project : item))
        : [project, ...current]
    )
    let latest = project
    const deadline = Date.now() + 30 * 60 * 1000
    while (latest.status === 'indexing' && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 1000))
      latest = await api(`/projects/${encodeURIComponent(project.id)}`)
      setProjects(current => current.map(item => (item.id === latest.id ? latest : item)))
    }
    if (latest.status === 'indexing') {
      throw new Error('Indexing is taking longer than expected. Check the project progress and backend logs before retrying.')
    }
    if (latest.status !== 'indexed') {
      throw new Error(latest.indexing_error || 'Indexing did not complete. Check Ollama and retry.')
    }
    await refresh()
    return latest
  }

  async function indexProject(event) {
    event.preventDefault()
    const path = projectPath.trim()
    if (!path) return
    await perform(
      'index',
      async () => {
        const project = await runProjectIndex(path)
        setTask(null)
        setGit(null)
        setProjectPath('')
        return project
      },
      'Project indexed successfully'
    )
  }

  async function reindexProject() {
    if (!selected?.path) return
    await perform('index', () => runProjectIndex(selected.path), 'Project reindexed successfully')
  }

  async function askQuestion(event) {
    event.preventDefault()
    const trimmed = question.trim()
    if (!projectId || !trimmed) return
    const result = await perform(
      'ask',
      async () =>
        api('/ask', {
          method: 'POST',
          body: JSON.stringify({ project_id: projectId, question: trimmed }),
        }),
      'Answer ready'
    )
    if (result) {
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        question: trimmed,
        answer: result.answer,
        sources: result.sources || [],
      }
      setQaByProject(current => ({
        ...current,
        [projectId]: [entry, ...(current[projectId] || [])],
      }))
      setQuestion('')
    }
  }

  async function startTask(event) {
    event.preventDefault()
    const trimmed = taskRequest.trim()
    if (!projectId || !trimmed) return
    const result = await perform(
      'start-task',
      async () =>
        api('/tasks?background=true', {
          method: 'POST',
          body: JSON.stringify({ project_id: projectId, request: trimmed, mode: taskMode }),
        }),
      'Task started'
    )
    if (result) {
      setTask(result)
      setTasks(current => [result, ...current])
      setTaskRequest('')
    }
  }

  function selectProject(id) {
    setProjectId(id)
    setTask(null)
    setGit(null)
    setTasks([])
    setError('')
    setMobileNav(false)
    setWorkspaceTab('codebase')
  }

  async function removeProject() {
    const projectName = selected?.name || 'Project'
    const removedId = projectId
    const result = await perform(
      'remove',
      async () => api(`/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' }),
      `${projectName} removed`
    )
    setModal(null)
    if (result) {
      setProjects(current => current.filter(project => project.id !== removedId))
      setProjectId('')
      setTasks([])
      setTask(null)
      setGit(null)
      try {
        const projectData = await api('/projects')
        setProjects(projectData.projects)
        setBackendConnected(true)
      } catch (cause) {
        setError(cause.message)
      }
    }
  }

  async function inspectGit() {
    const result = await perform('git', async () => api(`/projects/${encodeURIComponent(projectId)}/git`))
    if (result) setGit(result)
  }

  async function executeTaskAction(action) {
    if (!activeTask?.task_id) return
    const messages = {
      approve: 'Approval submitted',
      reject: 'Proposal rejected',
      rollback: 'Rollback completed',
    }
    const result = await perform(
      action,
      async () => api(`/tasks/${activeTask.task_id}/${action}`, { method: 'POST' }),
      messages[action]
    )
    setModal(null)
    if (result) {
      setTask(result)
      await refresh()
    }
  }

  function handleTaskAction(action) {
    if (!activeTask) return
    if (action === 'reject') {
      executeTaskAction(action)
      return
    }
    const changes = activeTask.proposed_changes || []
    setModal(
      action === 'rollback'
        ? {
            rollback: true,
            title: 'Roll back these changes?',
            description:
              'Buildmate will restore the verified backups for these files. Files modified manually after approval will be left untouched and the rollback will be refused.',
            files: changes.map(change => change.path),
            confirmLabel: 'Roll back changes',
            busyLabel: 'Rolling back…',
          }
        : {
            title: 'Approve and apply changes?',
            description:
              'Review the unified diff before applying. Buildmate will update the listed files, save backups, and run the registered test suite.',
            files: changes.map(change => change.path),
            note: 'Changes are strictly scoped to the selected project. Tests execute automatically after the approved diff is applied.',
            confirmLabel: 'Approve & apply',
            busyLabel: 'Applying changes…',
          }
    )
  }

  async function handleCopyPath() {
    if (!selected?.path) return
    if (await copyText(selected.path)) {
      setCopiedPath(true)
      setTimeout(() => setCopiedPath(false), 1600)
    }
  }

  return (
    <div className="app-shell">
      <div
        className={`mobile-scrim ${mobileNav ? 'visible' : ''}`}
        onClick={() => setMobileNav(false)}
        aria-hidden="true"
      />

      <Sidebar
        projects={projects}
        projectId={projectId}
        selected={selected}
        tasks={tasks}
        activeTask={activeTask}
        projectPath={projectPath}
        setProjectPath={setProjectPath}
        onSelectProject={selectProject}
        onIndexProject={indexProject}
        onSelectTask={item => {
          setTask(item)
          setWorkspaceTab('agent')
          setMobileNav(false)
        }}
        onRefresh={refresh}
        busy={busy}
        backendConnected={backendConnected}
        mobileNav={mobileNav}
        setMobileNav={setMobileNav}
        sidebarRef={sidebarRef}
        isNarrow={isNarrow}
        theme={theme}
        onCycleTheme={cycleTheme}
      />

      <main className="workspace" id="workspace">
        <header className="page-header">
          <button
            ref={mobileTriggerRef}
            className="icon-button mobile-menu"
            aria-label="Open workspace navigation"
            aria-expanded={mobileNav}
            onClick={() => setMobileNav(true)}
          >
            <Menu size={19} />
          </button>

          <div className="page-heading">
            <div className="eyebrow">ENGINEERING WORKSPACE</div>
            <h1 tabIndex={-1}>{selected?.name || 'Your codebase, understood'}</h1>
          </div>

          {selected && (
            <div className="project-header-meta">
              <StatusBadge value={selected.status}>{statusLabel(selected.status)}</StatusBadge>
              <span className="meta-chip">{selected.file_count} files</span>
              <span className="meta-chip">{selected.chunk_count} chunks</span>
              {git?.is_git_repository && (
                <StatusBadge value={git.changed_files?.length ? 'warning' : 'passed'}>
                  {git.changed_files?.length ? `${git.changed_files.length} changed` : 'Git clean'}
                </StatusBadge>
              )}
            </div>
          )}

          {selected && (
            <div className="header-actions">
              <button
                className="button button-secondary reindex-button"
                onClick={reindexProject}
                disabled={!!busy}
                aria-label={`Reindex ${selected.name}`}
              >
                {busy === 'index' ? (
                  <>
                    <LoaderCircle className="spin" size={14} />
                    Reindexing…
                  </>
                ) : (
                  <>
                    <RotateCcw size={14} />
                    Reindex
                  </>
                )}
              </button>
              <button
                className="remove-project-button"
                onClick={() =>
                  setModal({
                    danger: true,
                    title: 'Remove from Buildmate?',
                    description:
                      'This unregisters the project from Buildmate and removes its local vector index. Your source files will not be deleted.',
                    note: 'Task history and verified rollback backups remain preserved.',
                    confirmLabel: 'Remove project',
                    busyLabel: 'Removing…',
                  })
                }
              >
                <Trash2 size={14} />
                <span>Remove</span>
              </button>
            </div>
          )}
        </header>

        {error && (
          <div className="notice notice-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button className="icon-button" aria-label="Dismiss error" onClick={() => setError('')}>
              <X size={15} />
            </button>
          </div>
        )}

        {!selected ? (
          <WelcomeScreen
            projects={projects}
            projectPath={projectPath}
            setProjectPath={setProjectPath}
            onIndexProject={indexProject}
            onSelectProject={selectProject}
            busy={busy}
          />
        ) : (
          <>
            <section className="workspace-intro">
              <div className="workspace-overview">
                <div className="intro-kicker">
                  <span className={`connection-dot ${selected.status === 'indexed' ? 'is-connected' : ''}`} />
                  {statusLabel(selected.status).toUpperCase()}
                </div>
                <h2>{workspaceTab === 'codebase' ? 'Understand your codebase' : 'Run an engineering task'}</h2>
                <p>
                  {workspaceTab === 'codebase'
                    ? 'Ask questions grounded in your indexed symbols and trace answers to exact lines.'
                    : 'Investigate bugs, audit code quality, or review approval-gated patches.'}
                </p>
                <div className="project-location-row">
                  <code className="project-location" title={selected.path}>
                    {selected.path}
                  </code>
                  <button
                    type="button"
                    className="copy-pill"
                    onClick={handleCopyPath}
                    aria-label="Copy project path"
                  >
                    {copiedPath ? <Check size={11} /> : <Copy size={11} />}
                    <span>{copiedPath ? 'Copied' : 'Copy path'}</span>
                  </button>
                </div>
              </div>

              <div
                className="workspace-switch"
                role="tablist"
                aria-label="Project workspace"
                onKeyDown={event => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                  event.preventDefault()
                  const next =
                    event.key === 'Home'
                      ? 'codebase'
                      : event.key === 'End'
                        ? 'agent'
                        : event.key === 'ArrowRight'
                          ? 'agent'
                          : 'codebase'
                  setWorkspaceTab(next)
                  document.getElementById(next === 'codebase' ? 'tab-codebase' : 'tab-agent')?.focus()
                }}
              >
                <button
                  id="tab-codebase"
                  role="tab"
                  tabIndex={workspaceTab === 'codebase' ? 0 : -1}
                  aria-selected={workspaceTab === 'codebase'}
                  aria-controls="workspace-panel"
                  className={workspaceTab === 'codebase' ? 'active' : ''}
                  onClick={() => setWorkspaceTab('codebase')}
                >
                  <MessageSquareText size={15} />
                  Codebase Q&amp;A
                </button>
                <button
                  id="tab-agent"
                  role="tab"
                  tabIndex={workspaceTab === 'agent' ? 0 : -1}
                  aria-selected={workspaceTab === 'agent'}
                  aria-controls="workspace-panel"
                  className={workspaceTab === 'agent' ? 'active' : ''}
                  onClick={() => setWorkspaceTab('agent')}
                >
                  <Sparkles size={15} />
                  Agent Tasks
                  {tasks.length > 0 && (
                    <span className={`tab-count ${pendingApprovalCount > 0 ? 'has-pending' : ''}`}>
                      {tasks.length}
                    </span>
                  )}
                </button>
              </div>
            </section>

            <div
              className={`content-grid workspace-${workspaceTab}`}
              id="workspace-panel"
              role="tabpanel"
              aria-labelledby={workspaceTab === 'codebase' ? 'tab-codebase' : 'tab-agent'}
            >
              <div className="primary-column">
                {workspaceTab === 'codebase' && (
                  <CodebaseView
                    question={question}
                    setQuestion={setQuestion}
                    qaHistory={qaHistory}
                    onClearHistory={() => setQaByProject(current => ({ ...current, [projectId]: [] }))}
                    onAsk={askQuestion}
                    busy={busy}
                  />
                )}

                {workspaceTab === 'agent' && (
                  <AgentView
                    taskRequest={taskRequest}
                    setTaskRequest={setTaskRequest}
                    taskMode={taskMode}
                    setTaskMode={setTaskMode}
                    onStartTask={startTask}
                    activeTask={activeTask}
                    busy={busy}
                    onTaskAction={handleTaskAction}
                  />
                )}
              </div>

              <aside className="secondary-column" aria-label="Project and agent details">
                {workspaceTab === 'agent' && (
                  <section className="side-panel activity-panel" aria-labelledby="activity-title">
                    <div className="panel-heading">
                      <div>
                        <h2 id="activity-title">Agent activity</h2>
                        <p>{activeTask ? `Task · ${statusLabel(activeTask.status)}` : 'Tool events & progress'}</p>
                      </div>
                      <Activity size={16} aria-hidden="true" />
                    </div>
                    {activeTask ? (
                      <ActivityTimeline task={activeTask} />
                    ) : (
                      <div className="panel-empty">
                        <Activity size={18} />
                        <strong>No activity yet</strong>
                        <span>Start a task to trace tool calls and progress here.</span>
                      </div>
                    )}
                  </section>
                )}

                <GitPanel git={git} busy={busy} onInspect={inspectGit} />

                {workspaceTab === 'agent' && (
                  <div className="trust-note">
                    <ShieldCheck size={15} />
                    <span>Proposed diffs always require your explicit review before any file is written.</span>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}

        <footer className="page-footer">
          <span>Buildmate</span>
          <span aria-hidden="true">·</span>
          <span>Understand. Investigate. Verify.</span>
        </footer>
      </main>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
          <button className="icon-button" aria-label="Dismiss notification" onClick={() => setToast('')}>
            <X size={14} />
          </button>
        </div>
      )}

      <Modal
        modal={modal}
        busy={!!busy}
        onClose={closeModal}
        onConfirm={() => (modal?.danger ? removeProject() : executeTaskAction(modal?.rollback ? 'rollback' : 'approve'))}
      />
    </div>
  )
}
