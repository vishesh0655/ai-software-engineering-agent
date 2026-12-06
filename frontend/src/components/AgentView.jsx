import React from 'react'
import { Bug, FileSearch, LoaderCircle, ShieldAlert, Sparkles, Wrench } from 'lucide-react'
import { TaskResult } from './TaskResult'

const TASK_MODES = [
  { id: 'auto', label: 'Automatic', hint: 'Chooses investigation, review, or fix based on your prompt', icon: Sparkles },
  { id: 'investigate', label: 'Investigate', hint: 'Read-only root-cause analysis using tools', icon: FileSearch },
  { id: 'review', label: 'Code Review', hint: 'Audits bugs, security, and maintainability', icon: ShieldAlert },
  { id: 'change', label: 'Propose Fix', hint: 'Drafts an approval-gated patch with diffs', icon: Wrench },
]

const STARTER_TASKS = [
  'Review the error handling and edge cases in the core API endpoints',
  'Investigate how project indexing handles retries and failures',
  'Find potential bugs or missing test coverage and propose a fix',
]

export function AgentView({
  taskRequest,
  setTaskRequest,
  taskMode,
  setTaskMode,
  onStartTask,
  activeTask,
  busy,
  onTaskAction,
}) {
  const currentMode = TASK_MODES.find(item => item.id === taskMode) || TASK_MODES[0]

  function handleKeyDown(event) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      if (!busy && taskRequest.trim()) {
        onStartTask(event)
      }
    }
  }

  return (
    <>
      <section className="section-block task-section" aria-labelledby="task-title">
        <div className="section-heading">
          <div className="section-icon icon-blue">
            <Sparkles size={17} />
          </div>
          <div>
            <h2 id="task-title">Agent task</h2>
            <p>Investigate, review, or propose an approval-gated code change.</p>
          </div>
        </div>

        <form className="composer-card" onSubmit={onStartTask}>
          <div className="mode-pills" role="radiogroup" aria-label="Task mode">
            {TASK_MODES.map(mode => {
              const Icon = mode.icon
              const selected = taskMode === mode.id
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`mode-pill-btn ${selected ? 'is-selected' : ''}`}
                  onClick={() => setTaskMode(mode.id)}
                  disabled={!!busy}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{mode.label}</span>
                </button>
              )
            })}
          </div>
          <label className="sr-only" htmlFor="task-mode">
            Task mode
          </label>
          <select
            id="task-mode"
            className="sr-only"
            value={taskMode}
            onChange={event => setTaskMode(event.target.value)}
            disabled={!!busy}
            tabIndex={-1}
          >
            {TASK_MODES.map(mode => (
              <option key={mode.id} value={mode.id}>
                {mode.label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="task-request">
            Describe the agent task
          </label>
          <textarea
            id="task-request"
            className="task-input"
            value={taskRequest}
            onChange={event => setTaskRequest(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe what you want the agent to investigate, review, or fix…"
            rows={3}
            required
            disabled={!!busy}
          />

          <div className="input-actions">
            <span className="input-hint">
              {currentMode.hint} · <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to run
            </span>
            <button className="button button-primary" disabled={!!busy || !taskRequest.trim()}>
              {busy === 'start-task' ? (
                <>
                  <LoaderCircle className="spin" size={15} />
                  Starting task…
                </>
              ) : (
                <>
                  <Sparkles size={15} />
                  Start task
                </>
              )}
            </button>
          </div>
        </form>

        {busy === 'start-task' && (
          <div className="progress-line" role="status">
            <span className="progress-dot" />
            Starting bounded agent investigation…
          </div>
        )}

        {!activeTask && !busy && (
          <div className="starter-chips" aria-label="Example agent tasks">
            <span className="starter-label">
              <Bug size={12} aria-hidden="true" />
              Example tasks:
            </span>
            <div className="chip-row">
              {STARTER_TASKS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  className="prompt-chip"
                  onClick={() => setTaskRequest(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {activeTask && <TaskResult task={activeTask} busy={busy} onAction={onTaskAction} />}
    </>
  )
}
