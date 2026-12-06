import React from 'react'
import { ChevronDown, GitBranch, LoaderCircle, RefreshCw } from 'lucide-react'
import { DiffView } from './DiffView'
import { StatusBadge } from './StatusBadge'

function fileStatusTone(status) {
  const code = (status || '').trim().toUpperCase()
  if (code.includes('A') || code === '??') return 'added'
  if (code.includes('D')) return 'removed'
  return 'modified'
}

export function GitPanel({ git, busy, onInspect }) {
  return (
    <section className="side-panel git-panel" aria-labelledby="git-title">
      <div className="panel-heading">
        <div>
          <h2 id="git-title">Git status</h2>
          <p>Read-only repository inspection</p>
        </div>
        <button
          type="button"
          className="icon-button panel-refresh-btn"
          onClick={onInspect}
          disabled={!!busy}
          aria-label="Refresh Git status"
          title="Refresh Git status"
        >
          {busy === 'git' ? <LoaderCircle className="spin" size={14} /> : <RefreshCw size={14} />}
        </button>
      </div>

      {!git && (
        <div className="git-empty-action">
          <p className="git-placeholder">Inspect the repository to view its current branch and working tree diff.</p>
          <button className="button button-secondary git-refresh" onClick={onInspect} disabled={!!busy}>
            <GitBranch size={14} />
            Inspect repository
          </button>
        </div>
      )}

      {git && !git.is_git_repository && (
        <div className="panel-empty">
          <GitBranch size={18} />
          <strong>Not a Git repository</strong>
          <span>Git branch and diff details appear when the project contains a `.git` folder.</span>
        </div>
      )}

      {git && git.is_git_repository && (
        <div className="git-summary">
          <div className="git-branch">
            <span className="branch-pill">
              <GitBranch size={13} aria-hidden="true" />
              <code>{git.branch || 'Detached HEAD'}</code>
            </span>
            <StatusBadge value={git.changed_files?.length ? 'warning' : 'passed'} compact>
              {git.changed_files?.length ? `${git.changed_files.length} changed` : 'Clean'}
            </StatusBadge>
          </div>

          {git.changed_files?.length > 0 && (
            <details className="git-files" open={git.changed_files.length <= 6}>
              <summary>
                <span>Changed files ({git.changed_files.length})</span>
                <ChevronDown size={13} />
              </summary>
              <ul>
                {git.changed_files.map((file, index) => (
                  <li key={`${file.path}-${index}`}>
                    <span className={`git-badge git-${fileStatusTone(file.status)}`}>{file.status || 'M'}</span>
                    <code title={file.path}>{file.path}</code>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {git.diff && (
            <details className="git-diff-details">
              <summary>
                <span>Working tree diff</span>
                <ChevronDown size={13} />
              </summary>
              <DiffView
                diff={`${git.diff}${git.diff_truncated ? '\n… diff truncated' : ''}`}
                path="Git working tree"
                showCopy
              />
            </details>
          )}
        </div>
      )}
    </section>
  )
}
