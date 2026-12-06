import React from 'react'
import { ArrowUpRight, Code2, FolderGit2, LoaderCircle, MessageSquareText, ShieldCheck, Sparkles } from 'lucide-react'
import { StatusBadge } from './StatusBadge'

export function WelcomeScreen({
  projects,
  projectPath,
  setProjectPath,
  onIndexProject,
  onSelectProject,
  busy,
}) {
  return (
    <section className="welcome-panel" aria-labelledby="welcome-title">
      <div className="welcome-hero">
        <div className="welcome-mark">
          <Code2 size={24} />
        </div>
        <span className="eyebrow">UNDERSTAND · INVESTIGATE · VERIFY</span>
        <h2 id="welcome-title">Start with a codebase</h2>
        <p>
          Register a local repository to search with grounded citations, run bounded agent investigations, and review approval-gated patches.
        </p>

        <form className="welcome-form" onSubmit={onIndexProject}>
          <label className="sr-only" htmlFor="welcome-path">
            Project path
          </label>
          <input
            id="welcome-path"
            value={projectPath}
            onChange={event => setProjectPath(event.target.value)}
            placeholder="Local project path accessible to the backend (e.g. C:\repo or /workspace/app)"
            required
          />
          <button className="button button-primary" disabled={!!busy || !projectPath.trim()}>
            {busy === 'index' ? (
              <>
                <LoaderCircle className="spin" size={15} />
                Indexing…
              </>
            ) : (
              <>
                Register project
                <ArrowUpRight size={15} />
              </>
            )}
          </button>
        </form>
        {busy === 'index' && (
          <p className="progress-copy" role="status">
            Indexing project files and generating vector embeddings…
          </p>
        )}
      </div>

      {projects.length > 0 && (
        <div className="welcome-projects" aria-labelledby="recent-projects-heading">
          <div className="welcome-projects-header">
            <h3 id="recent-projects-heading">Registered projects</h3>
            <span>{projects.length} available</span>
          </div>
          <div className="welcome-project-grid">
            {projects.map(project => (
              <button
                key={project.id}
                type="button"
                className="welcome-project-card"
                onClick={() => onSelectProject(project.id)}
              >
                <div className="welcome-project-top">
                  <span className="welcome-project-icon">
                    <FolderGit2 size={16} />
                  </span>
                  <StatusBadge value={project.status} compact />
                </div>
                <strong>{project.name}</strong>
                <code title={project.path}>{project.path}</code>
                <div className="welcome-project-stats">
                  <span>{project.file_count} files</span>
                  <span aria-hidden="true">·</span>
                  <span>{project.chunk_count} chunks</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="welcome-pillars" aria-label="Buildmate capabilities">
        <div className="pillar-card">
          <MessageSquareText size={16} />
          <strong>Grounded Q&amp;A</strong>
          <span>Every answer cites exact file paths, symbols, and line numbers.</span>
        </div>
        <div className="pillar-card">
          <Sparkles size={16} />
          <strong>Bounded Agent</strong>
          <span>Investigates with read-only tools and proposes structured diffs.</span>
        </div>
        <div className="pillar-card">
          <ShieldCheck size={16} />
          <strong>Human Approval</strong>
          <span>Nothing touches disk until you review diffs, run tests, or roll back.</span>
        </div>
      </div>
    </section>
  )
}
