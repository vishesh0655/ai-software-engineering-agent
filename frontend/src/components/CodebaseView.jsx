import React, { useState } from 'react'
import {
  Check, CheckCircle2, ChevronRight, Copy, FileCode2,
  LoaderCircle, MessageSquareText, Search, Sparkles, Trash2,
} from 'lucide-react'
import { copyText } from '../api'

const STARTER_QUESTIONS = [
  'How is this codebase structured and what are the main entry points?',
  'Where are API routes or external interfaces defined?',
  'How are errors and input validation handled?',
]

export function CodebaseView({
  question,
  setQuestion,
  qaHistory,
  onClearHistory,
  onAsk,
  busy,
}) {
  const [expandedSources, setExpandedSources] = useState({})
  const [copiedId, setCopiedId] = useState('')

  async function handleCopy(id, text) {
    if (await copyText(text)) {
      setCopiedId(id)
      setTimeout(() => setCopiedId(''), 1600)
    }
  }

  function handleKeyDown(event) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      if (!busy && question.trim()) {
        onAsk(event)
      }
    }
  }

  function toggleAllSources(entryIndex, sources, expand) {
    setExpandedSources(current => {
      const next = { ...current }
      sources.forEach((_, sIndex) => {
        next[`${entryIndex}-${sIndex}`] = expand
      })
      return next
    })
  }

  return (
    <section className="section-block question-section" aria-labelledby="question-title">
      <div className="section-heading">
        <div className="section-icon icon-violet">
          <MessageSquareText size={17} />
        </div>
        <div>
          <h2 id="question-title">Ask your codebase</h2>
          <p>Query indexed symbols and trace answers directly back to source files.</p>
        </div>
      </div>

      <form className="composer-card" onSubmit={onAsk}>
        <label className="sr-only" htmlFor="code-question">
          Question about the codebase
        </label>
        <textarea
          id="code-question"
          className="question-input"
          value={question}
          onChange={event => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Where is authentication handled, or how does data flow through…"
          rows={3}
          required
          disabled={!!busy}
        />
        <div className="input-actions">
          <span className="input-hint">
            <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to send · Answers cite file &amp; line ranges
          </span>
          <button className="button button-primary" disabled={!!busy || !question.trim()}>
            {busy === 'ask' ? (
              <>
                <LoaderCircle className="spin" size={15} />
                Searching codebase…
              </>
            ) : (
              <>
                <Search size={15} />
                Ask question
              </>
            )}
          </button>
        </div>
      </form>

      {busy === 'ask' && (
        <div className="progress-line" role="status">
          <span className="progress-dot" />
          Retrieving semantic chunks and synthesizing a grounded answer…
        </div>
      )}

      {qaHistory.length === 0 && !busy && (
        <div className="starter-chips" aria-label="Suggested questions">
          <span className="starter-label">
            <Sparkles size={12} aria-hidden="true" />
            Try asking:
          </span>
          <div className="chip-row">
            {STARTER_QUESTIONS.map(prompt => (
              <button
                key={prompt}
                type="button"
                className="prompt-chip"
                onClick={() => setQuestion(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {qaHistory.length > 0 && (
        <div className="qa-thread">
          <div className="qa-thread-header">
            <span>{qaHistory.length === 1 ? 'Latest answer' : `Session Q&A (${qaHistory.length})`}</span>
            {qaHistory.length > 1 && (
              <button type="button" className="text-button" onClick={onClearHistory}>
                <Trash2 size={12} />
                Clear thread
              </button>
            )}
          </div>

          {qaHistory.map((entry, entryIndex) => {
            const sources = entry.sources || []
            const allExpanded = sources.length > 0 && sources.every((_, sIndex) => !!expandedSources[`${entryIndex}-${sIndex}`])
            return (
              <article className="answer-panel" key={entry.id} aria-live={entryIndex === 0 ? 'polite' : 'off'}>
                <div className="answer-question-bar">
                  <span className="question-tag">Question</span>
                  <p>{entry.question}</p>
                </div>

                <div className="answer-header-row">
                  <div className="answer-title">
                    <CheckCircle2 size={15} />
                    <strong>Grounded Answer</strong>
                  </div>
                  <button
                    type="button"
                    className="copy-pill"
                    onClick={() => handleCopy(`ans-${entry.id}`, entry.answer)}
                    aria-label="Copy answer"
                  >
                    {copiedId === `ans-${entry.id}` ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedId === `ans-${entry.id}` ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="answer-text">{entry.answer}</div>

                <div className="sources-heading">
                  <span>Referenced sources ({sources.length})</span>
                  {sources.length > 1 && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => toggleAllSources(entryIndex, sources, !allExpanded)}
                    >
                      {allExpanded ? 'Collapse all' : 'Expand all'}
                    </button>
                  )}
                </div>

                {sources.length > 0 ? (
                  <div className="source-list">
                    {sources.map((source, sIndex) => {
                      const key = `${entryIndex}-${sIndex}`
                      const expanded = !!expandedSources[key]
                      const refText = `${source.file}:${source.start_line}-${source.end_line}`
                      return (
                        <details
                          className="source-row"
                          key={`${source.file}-${source.start_line}-${sIndex}`}
                          open={expanded}
                          onToggle={event =>
                            setExpandedSources(current => ({
                              ...current,
                              [key]: event.currentTarget.open,
                            }))
                          }
                        >
                          <summary>
                            <FileCode2 size={15} />
                            <code title={source.file}>{source.file}</code>
                            <span className="line-badge">
                              L{source.start_line}–{source.end_line}
                            </span>
                            <ChevronRight className="source-chevron" size={14} />
                          </summary>
                          <div className="source-details">
                            <div className="source-meta-info">
                              <strong>{source.symbol || 'Source excerpt'}</strong>
                              <span className="source-type-pill">{source.type || 'code'}</span>
                              {source.parent && <span className="source-parent">in {source.parent}</span>}
                            </div>
                            <button
                              type="button"
                              className="copy-pill"
                              onClick={() => handleCopy(`src-${key}`, refText)}
                              aria-label={`Copy reference ${refText}`}
                            >
                              {copiedId === `src-${key}` ? <Check size={11} /> : <Copy size={11} />}
                              <span>{copiedId === `src-${key}` ? 'Copied' : 'Copy ref'}</span>
                            </button>
                          </div>
                        </details>
                      )
                    })}
                  </div>
                ) : (
                  <div className="inline-empty">
                    <strong>No matching source excerpts found</strong>
                    <span>Try naming a specific module, function, or behavior.</span>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
