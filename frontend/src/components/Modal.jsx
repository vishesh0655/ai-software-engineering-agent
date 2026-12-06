import React, { useEffect, useRef } from 'react'
import { LoaderCircle, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react'

export function Modal({ modal, onClose, onConfirm, busy }) {
  const ref = useRef(null)
  const wasOpen = useRef(false)
  const returnFocus = useRef(null)

  useEffect(() => {
    if (!modal) {
      if (wasOpen.current) {
        if (returnFocus.current?.isConnected) returnFocus.current.focus()
        else document.querySelector('.page-heading h1')?.focus()
        returnFocus.current = null
      }
      wasOpen.current = false
      return
    }
    if (!wasOpen.current) returnFocus.current = document.activeElement
    wasOpen.current = true
    ref.current?.querySelector('.modal-confirm')?.focus() || ref.current?.querySelector('button')?.focus()

    const onKeyDown = event => {
      if (event.key === 'Escape' && !busy) onClose()
      if (event.key === 'Tab') {
        const nodes = [...ref.current.querySelectorAll('button:not(:disabled)')]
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
  }, [modal, busy, onClose])

  if (!modal) return null

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-describedby="modal-description"
        ref={ref}
      >
        <button className="icon-button modal-close" aria-label="Close dialog" onClick={onClose} disabled={busy}>
          <X size={16} />
        </button>
        <div className={`modal-symbol ${modal.danger ? 'symbol-danger' : ''}`}>
          {modal.danger ? <Trash2 size={20} /> : modal.rollback ? <RotateCcw size={20} /> : <ShieldCheck size={20} />}
        </div>
        <h2 id="modal-title">{modal.title}</h2>
        <p id="modal-description">{modal.description}</p>
        {modal.files?.length > 0 && (
          <div className="modal-files">
            <span>FILES AFFECTED ({modal.files.length})</span>
            {modal.files.map(file => (
              <code key={file}>{file}</code>
            ))}
          </div>
        )}
        {modal.note && <div className="modal-note">{modal.note}</div>}
        <div className="modal-actions">
          <button className="button button-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            className={`button modal-confirm ${modal.danger ? 'button-danger' : 'button-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <LoaderCircle className="spin" size={15} /> : null}
            {busy ? modal.busyLabel : modal.confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}
