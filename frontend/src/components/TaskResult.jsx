import React, { useMemo, useState } from 'react'
import {
  AlertCircle, Check, ChevronDown, ChevronRight, Copy,
  FileCode2, LoaderCircle, Minus, Plus, RotateCcw, ShieldCheck, X,
} from 'lucide-react'
import { copyText, modeLabel, relativeTime, statusLabel } from '../api'
import { DiffView } from './DiffView'
import { StatusBadge } from './StatusBadge'

function countDiffStats(diff) {
  let added = 0
  let removed = 0
  for (const line of (diff || '').split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++')) added += 1
    else if (line.startsWith('-') && !line.startsWith('---')) removed += 1
  }
  return { added, removed }
}

export function TaskResult({ task, busy, onAction }) {
  const [collapsedFiles, setCollapsedFiles] = useState({})
  const [copiedKey, setCopiedKey] = useState('')

  const pendingChanges = task.proposed_changes?.filter(change => change.approval_status === 'pending') || []
  const canApprove = task.status === 'awaiting_approval' && pendingChanges.length > 0
  const hasAppliedChanges =
    task.applications?.length > 0
    || (task.attempts || 0) > 0
    || (task.actions || []).some(action => action.action === 'approved')
  const canRollback =
    hasAppliedChanges
    && !['rolled_back', 'rolling_back', 'apply_failed'].includes(task.status)

  const fileStats = useMemo(
    () => (task.proposed_changes || []).map(change => countDiffStats(change.diff)),
    [task.proposed_changes]
  )

  const totalCounts = useMemo(
    () =>
      fileStats.reduce(
        (acc, item) => ({ added: acc.added + item.added, removed: acc.removed + item.removed }),
        { added: 0, removed: 0 }
      ),
    [fileStats]
  )

  async function handleCopy(key, value) {
    if (await copyText(value)) {
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(''), 1600)
    }
  }

  function toggleFile(index) {
    setCollapsedFiles(current => ({ ...current, [index]: !current[index] }))
  }

  return (
    <section className="section-block result-section" aria-labelledby="result-title">
      <div className="result-header-bar">
        <div className="section-heading">
          <div className="section-icon icon-amber">
            <FileCode2 size={17} />
          </div>
          <div>
            <h2 id="result-title">Task result</h2>
            <div className="result-meta-row">
              <StatusBadge value={task.status}>{statusLabel(task.status)}</StatusBadge>
              <span className="mode-pill">{modeLabel(task.mode)}</span>
              {task.updated_at && <time dateTime={task.updated_at}>{relativeTime(task.updated_at)}</time>}
            </div>
          </div>
        </div>
        {task.answer && (
          <button
            type="button"
            className="copy-pill"
            onClick={() => handleCopy('summary', task.answer)}
            aria-label="Copy agent summary"
          >
            {copiedKey === 'summary' ? <Check size={12} /> : <Copy size={12} />}
            <span>{copiedKey === 'summary' ? 'Copied' : 'Copy summary'}</span>
          </button>
        )}
      </div>

      {task.request && (
        <div className="task-request">
          <strong>Request</strong>
          <p>{task.request}</p>
        </div>
      )}

      {task.answer && (
        <div className="task-answer">
          <strong>
            {task.mode === 'review' ? 'Review findings' : task.mode === 'investigate' ? 'Investigation' : 'Agent summary'}
          </strong>
          <p>{task.answer}</p>
        </div>
      )}

      {task.diagnosis && task.diagnosis !== task.answer && (
        <div className="task-answer">
          <strong>Diagnosis</strong>
          <p>{task.diagnosis}</p>
        </div>
      )}

      {task.proposed_changes?.length > 0 && (
        <div className="changes-review">
          <div className="changes-header">
            <div>
              <strong>Proposed changes</strong>
              <span>
                {task.proposed_changes.length} {task.proposed_changes.length === 1 ? 'file' : 'files'} touched
              </span>
            </div>
            <div className="diff-counts">
              <span className="added-count">
                <Plus size={12} />
                {totalCounts.added}
              </span>
              <span className="removed-count">
                <Minus size={12} />
                {totalCounts.removed}
              </span>
            </div>
          </div>

          {task.proposed_changes.map((change, index) => {
            const collapsed = !!collapsedFiles[index]
            const stats = fileStats[index] || { added: 0, removed: 0 }
            return (
              <article className="change-file" key={`${change.path}-${index}`}>
                <header className="change-file-header">
                  <button
                    type="button"
                    className="change-file-toggle"
                    onClick={() => toggleFile(index)}
                    aria-expanded={!collapsed}
                  >
                    {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                    <FileCode2 size={14} />
                    <code title={change.path}>{change.path}</code>
                  </button>
                  <div className="change-file-meta">
                    <span className="file-diff-stat">
                      <span className="added-count">+{stats.added}</span>
                      <span className="removed-count">-{stats.removed}</span>
                    </span>
                    <StatusBadge value={change.approval_status} compact />
                  </div>
                </header>
                {change.reason && <p className="change-reason">{change.reason}</p>}
                {!collapsed && <DiffView diff={change.diff} path={change.path} showCopy />}
              </article>
            )
          })}

          {canApprove && (
            <div className="approval-callout">
              <ShieldCheck size={16} />
              <span>
                Review the diff carefully before applying. Your explicit approval is required to modify files on disk.
              </span>
            </div>
          )}
        </div>
      )}

      {task.status === 'investigating' && (
        <div className="progress-line" role="status">
          <LoaderCircle className="spin" size={14} />
          Agent is reading files and investigating the selected project…
        </div>
      )}
      {task.status === 'generating_proposal' && (
        <div className="progress-line" role="status">
          <LoaderCircle className="spin" size={14} />
          Drafting structured code changes…
        </div>
      )}
      {task.status === 'testing' && (
        <div className="progress-line" role="status">
          <LoaderCircle className="spin" size={14} />
          Applying approved changes and running registered tests…
        </div>
      )}

      {task.test_results?.map((result, index) => {
        const couldNotRun = !result.success || result.exit_code == null
        const testLabel = result.passed ? 'Tests passed' : couldNotRun ? 'Tests could not run' : 'Tests failed'
        const passedCount = result.passed_count ?? 0
        const failedCount = result.failed_count ?? (couldNotRun || result.passed ? 0 : 1)
        const skippedCount = result.skipped_count ?? 0
        const totalTests = passedCount + failedCount + skippedCount
        const passPct = totalTests > 0 ? Math.round((passedCount / totalTests) * 100) : result.passed ? 100 : 0

        return (
          <div
            className={`test-summary ${result.passed ? 'test-passed' : couldNotRun ? '' : 'test-failed'}`}
            key={`${result.attempt}-${index}`}
          >
            <div className="test-summary-top">
              <StatusBadge value={result.passed ? 'passed' : couldNotRun ? 'unknown' : 'failed'}>
                {testLabel}
              </StatusBadge>
              <span>
                Attempt {result.attempt} · {passedCount} passed · {failedCount} failed · {skippedCount} skipped ·{' '}
                {result.duration_seconds ?? '?'}s
              </span>
            </div>
            {totalTests > 0 && (
              <div className="test-ratio-bar" aria-hidden="true">
                <div className="test-ratio-pass" style={{ width: `${passPct}%` }} />
              </div>
            )}
            {!result.passed && (
              <p className="test-failure-note">
                {couldNotRun
                  ? 'Changes were applied, but Buildmate could not run the registered test suite.'
                  : 'Changes were applied, but the registered tests failed. Inspect output below before approving any follow-up fix.'}
              </p>
            )}
            <details>
              <summary>
                <span>Test output</span>
                <button
                  type="button"
                  className="copy-pill"
                  onClick={event => {
                    event.preventDefault()
                    handleCopy(`test-${index}`, result.output || '')
                  }}
                >
                  {copiedKey === `test-${index}` ? <Check size={11} /> : <Copy size={11} />}
                  <span>{copiedKey === `test-${index}` ? 'Copied' : 'Copy'}</span>
                </button>
                <ChevronDown size={13} />
              </summary>
              <pre>{result.output || 'No test output was returned.'}</pre>
            </details>
          </div>
        )
      })}

      {task.error?.message ? (
        <div className="notice notice-error task-error" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>
            <strong>{task.error.stage === 'proposal' ? 'Proposal generation failed' : 'Investigation failed'}:</strong>{' '}
            {task.error.message}
            {task.error.cause_message && <small>Diagnostic: {task.error.cause_message}</small>}
          </span>
        </div>
      ) : (
        task.result && <p className="final-result">{task.result}</p>
      )}

      {(canApprove || canRollback || busy === 'approve' || busy === 'rollback') && (
        <div className="task-actions">
          {canApprove && (
            <>
              <button className="button button-secondary" disabled={!!busy} onClick={() => onAction('reject')}>
                <X size={14} />
                Reject
              </button>
              <button className="button button-primary" disabled={!!busy} onClick={() => onAction('approve')}>
                <Check size={14} />
                Approve &amp; apply
              </button>
            </>
          )}
          {canRollback && (
            <button className="button button-secondary" disabled={!!busy} onClick={() => onAction('rollback')}>
              <RotateCcw size={14} />
              Roll back
            </button>
          )}
          {busy === 'approve' && (
            <span className="action-progress" role="status">
              <LoaderCircle className="spin" size={14} />
              Applying changes and running tests…
            </span>
          )}
          {busy === 'rollback' && (
            <span className="action-progress" role="status">
              <LoaderCircle className="spin" size={14} />
              Restoring verified backups…
            </span>
          )}
        </div>
      )}
    </section>
  )
}
