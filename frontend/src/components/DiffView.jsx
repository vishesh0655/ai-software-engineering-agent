import React, { useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../api'

function parseDiffLines(diff) {
  const rawLines = (diff || '').split('\n')
  let oldLine = 0
  let newLine = 0

  return rawLines.map((line, index) => {
    if (line.startsWith('@@')) {
      const match = /@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line)
      if (match) {
        oldLine = Number.parseInt(match[1], 10)
        newLine = Number.parseInt(match[2], 10)
      }
      return { index, line, kind: 'hunk', oldNum: '···', newNum: '···' }
    }
    if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('diff --git') || line.startsWith('index ')) {
      return { index, line, kind: 'header', oldNum: '', newNum: '' }
    }
    if (line.startsWith('+')) {
      const currentNew = newLine || ''
      if (newLine) newLine += 1
      return { index, line, kind: 'added', oldNum: '', newNum: currentNew }
    }
    if (line.startsWith('-')) {
      const currentOld = oldLine || ''
      if (oldLine) oldLine += 1
      return { index, line, kind: 'removed', oldNum: currentOld, newNum: '' }
    }
    const currentOld = oldLine || ''
    const currentNew = newLine || ''
    if (oldLine) oldLine += 1
    if (newLine) newLine += 1
    return { index, line, kind: 'context', oldNum: currentOld, newNum: currentNew }
  })
}

export function DiffView({ diff, path, showCopy = false }) {
  const [copied, setCopied] = useState(false)
  const parsed = useMemo(() => parseDiffLines(diff), [diff])

  async function handleCopy() {
    if (await copyText(diff)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <div className="diff-wrapper">
      {showCopy && (
        <button
          type="button"
          className="diff-copy-btn"
          onClick={handleCopy}
          aria-label={`Copy diff for ${path}`}
          title="Copy unified diff"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      )}
      <pre className="diff-viewer" aria-label={`Unified diff for ${path}`}>
        <code>
          {parsed.map(row => (
            <span className={`diff-line diff-${row.kind}`} key={`${row.index}-${row.line}`}>
              <span className="diff-gutter" aria-hidden="true">
                <span>{row.oldNum}</span>
                <span>{row.newNum}</span>
              </span>
              <span className="diff-code">{row.line || ' '}</span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}
