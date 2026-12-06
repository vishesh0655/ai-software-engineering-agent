import React from 'react'
import { Activity, AlertCircle, Check, ChevronRight, Clock3, LoaderCircle } from 'lucide-react'
import { relativeTime } from '../api'

const TOOL_LABELS = {
  search_code: 'Searching code',
  read_file: 'Reading source file',
  find_symbol: 'Finding symbol',
  inspect_project: 'Inspecting project',
  run_tests: 'Running test suite',
}

const ACTION_LABELS = {
  investigation_started: 'Agent started',
  investigated: 'Investigation complete',
  change_proposed: 'Changes proposed',
  approved: 'Changes approved',
  tests_passed: 'Tests passed',
  tests_failed: 'Tests failed',
  fix_proposed: 'Follow-up fix proposed',
  rejected: 'Changes rejected',
  rolled_back: 'Rollback completed',
  apply_failed: 'Apply failed',
}

const ACTIVE_LABELS = {
  investigating: 'Investigating request',
  generating_proposal: 'Drafting structured changes',
  testing: 'Running registered tests',
  analyzing_test_failure: 'Reviewing test failure',
  rolling_back: 'Rolling back changes',
}

function formatToolDetail(call) {
  const args = call.arguments || {}
  const target = args.file_path || args.symbol || args.query
  if (target) return target
  return call.success ? 'Completed' : 'Could not complete'
}

export function ActivityTimeline({ task }) {
  const events = [
    ...(task.actions || [])
      .filter(action => action.action !== 'tool_call')
      .map((action, index) => ({
        id: `a-${index}`,
        type: action.action,
        label: ACTION_LABELS[action.action] || action.action.replaceAll('_', ' '),
        detail: action.summary,
        time: action.at,
      })),
    ...(task.tool_calls || []).map((call, index) => ({
      id: `t-${index}`,
      type: call.tool,
      isTool: true,
      success: call.success !== false,
      label: TOOL_LABELS[call.tool] || call.tool?.replaceAll('_', ' ') || 'Using tool',
      detail: formatToolDetail(call),
      time: call.at,
      duration: call.elapsed_ms,
    })),
  ].sort((first, second) => (first.time || '').localeCompare(second.time || '') || first.id.localeCompare(second.id))

  if (ACTIVE_LABELS[task.status]) {
    events.push({
      id: 'active',
      type: 'active',
      label: ACTIVE_LABELS[task.status],
      detail: 'In progress…',
    })
  }

  if (task.status === 'awaiting_approval') {
    events.push({
      id: 'approval',
      type: 'awaiting_approval',
      label: 'Awaiting human approval',
      detail: 'Review the proposed diff before applying.',
    })
  }

  if (!events.length) {
    return (
      <div className="panel-empty">
        <Activity size={18} />
        <strong>No activity yet</strong>
        <span>Tool calls and state transitions will appear here.</span>
      </div>
    )
  }

  return (
    <ol className="timeline">
      {events.map(event => {
        const isActive = event.type === 'active'
        const isBad =
          ['failed', 'tests_failed', 'apply_failed', 'rollback_failed'].includes(event.type)
          || (event.isTool && !event.success)
        const Icon = isActive
          ? LoaderCircle
          : isBad
            ? AlertCircle
            : event.type === 'awaiting_approval'
              ? Clock3
              : event.isTool
                ? ChevronRight
                : Check

        return (
          <li
            key={event.id}
            className={`timeline-event ${isActive ? 'event-active' : ''} ${isBad ? 'event-failed' : ''}`}
          >
            <span className="timeline-icon">
              <Icon size={12} className={isActive ? 'spin' : undefined} />
            </span>
            <div className="timeline-copy">
              <div className="timeline-top">
                <strong>{event.label}</strong>
                {event.duration != null && <span className="duration-pill">{event.duration} ms</span>}
              </div>
              {event.detail && <span className="timeline-detail">{event.detail}</span>}
              {event.time && <small>{relativeTime(event.time)}</small>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
