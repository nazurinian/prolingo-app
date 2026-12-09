import React, { useMemo, useState } from 'react';
import { Download, ChevronDown, RefreshCcw, ShieldCheck } from 'lucide-react';
import { readBookOrdinaryRecorded } from '../../../../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { getBookRecordedProfileKey } from '../../../../domain/text/bookQaRecordedProfileDomain.js';
import { SHARED_CONTROL_TOKENS } from '../../presentation/sharedDesignTokens.js';
import { buildBookTargetHierarchy, collectAllTreeLeaves, formatChannelShort, getRoleListForBook, hasLeafContent } from './audioControlCenterUtils.js';

const channels = ['text', 'meaning'];
const bindingKey = ({ ownerUid, channel, representation }) => JSON.stringify([ownerUid, channel, representation]);
const classifyRow = targets => {
  if (!targets.length) return 'Not applicable';
  if (targets.some(target => target.status === 'repair')) return 'Needs attention';
  if (targets.some(target => target.status === 'unassigned')) return 'Not configured';
  const ready = targets.filter(target => target.status === 'ready').length;
  if (ready === targets.length) return 'Complete';
  return ready ? `Partial (${ready}/${targets.length})` : 'Not downloaded';
};

const statusBadgeClass = status => {
  if (status === 'Complete') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200';
  if (status.startsWith('Partial')) return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200';
  if (status === 'Needs attention') return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200';
  if (status === 'Not downloaded') return 'bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
  return 'bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400';
};

function projectLocalPlaybackCoverage(workspace, bank, inventory) {
  const blocks = new Map(workspace.blocks.map(block => [block.uid, block]));
  const roles = getRoleListForBook(workspace);
  const leaves = collectAllTreeLeaves(buildBookTargetHierarchy(workspace)).filter(leaf => leaf.roleKey);
  const verified = new Map(inventory.slots.map(slot => [bindingKey(slot), slot]));
  const runtime = { system: 'local', bank };
  return Object.fromEntries(channels.map(channel => {
    const grouped = new Map(roles.map(role => [role.key, { role, targets: [] }]));
    for (const leaf of leaves) {
      const role = grouped.get(leaf.roleKey);
      const block = blocks.get(leaf.owner.cardUid);
      if (!role || !hasLeafContent(workspace, leaf, channel, block)) continue;
      const { representation, ownerUid } = leaf;
      const precision = representation === 'split' ? 'split' : representation === 'full-paragraph' ? 'full' : 'heading';
      const segment = precision === 'split' ? block.segments.find(item => item.uid === leaf.owner.segmentUid) : null;
      const assigned = readBookOrdinaryRecorded(runtime, workspace, block, segment, channel, precision);
      const profile = assigned?.profile ?? null;
      const target = { ownerUid, channel, representation, role: leaf.roleKey, profile };
      const slot = verified.get(bindingKey(target));
      const key = profile && getBookRecordedProfileKey(profile);
      const match = key && slot?.stored.find(item => getBookRecordedProfileKey(item.profile) === key);
      const status = !assigned ? 'unassigned' : assigned.status !== 'compatible' ? 'repair'
        : match?.status === 'ready' ? 'ready'
          : match && match.status !== 'missing' ? 'repair' : 'missing';
      role.targets.push({ target, status });
    }
    return [channel, [...grouped.values()].map(row => ({ ...row, status: classifyRow(row.targets) }))];
  }));
}

export default function BookLocalCoverage({ workspace, bank, inventory, inventoryStatus, onOpenDownload, onReloadInventory }) {
  const [inspectChannel, setInspectChannel] = useState('text');
  const [downloadChannels, setDownloadChannels] = useState(null);
  const coverage = useMemo(() => inventoryStatus === 'ready' && inventory?.workspaceUid === workspace.uid
    ? projectLocalPlaybackCoverage(workspace, bank, inventory) : null, [workspace, bank, inventory, inventoryStatus]);
  const selected = (downloadChannels ?? []).flatMap(channel => coverage?.[channel].flatMap(row => row.targets) ?? []);
  const actionable = selected.filter(({ status }) => status === 'missing' || status === 'unassigned');
  const hasRepair = selected.some(({ status }) => status === 'repair');

  return (
    <section
      data-d1-local-coverage="true"
      className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800/75 p-3 space-y-2.5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <strong className="text-slate-900 dark:text-white">Local Audio Coverage</strong>
        </div>
        <button
          type="button"
          data-d1-local-missing="true"
          aria-expanded={downloadChannels !== null}
          disabled={!coverage}
          onClick={() => setDownloadChannels(current => current === null ? [] : null)}
          className={`min-h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 transition-colors ${SHARED_CONTROL_TOKENS.focusRing}`}
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download Missing</span>
        </button>
      </div>

      {!coverage && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
          <p role="status">{inventoryStatus === 'error' ? 'Coverage needs attention.' : 'Checking verified recordings…'}</p>
          {inventoryStatus === 'error' && (
            <button
              type="button"
              onClick={onReloadInventory}
              className="min-h-7 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold text-indigo-600 dark:text-indigo-300 inline-flex items-center gap-1"
            >
              <RefreshCcw className="w-3 h-3" aria-hidden="true" />
              Retry coverage check
            </button>
          )}
        </div>
      )}

      {coverage && (
        <details className="group rounded-lg border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/45 px-2.5 py-2">
          <summary className="flex items-center justify-between gap-2 cursor-pointer select-none font-semibold text-slate-700 dark:text-slate-200 list-none">
            <span>View configured coverage</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>

          <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div
                role="group"
                aria-label="Coverage language"
                className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5"
              >
                {channels.map(channel => {
                  const active = channel === inspectChannel;
                  return (
                    <button
                      type="button"
                      key={channel}
                      data-d1-coverage-channel={channel}
                      aria-pressed={active}
                      onClick={() => setInspectChannel(channel)}
                      className={`min-h-7 px-2.5 rounded-md text-[11px] font-bold transition-colors ${SHARED_CONTROL_TOKENS.focusRing} ${
                        active
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {formatChannelShort(channel)}
                    </button>
                  );
                })}
              </div>
              <span className="text-[10.5px] text-slate-500 dark:text-slate-400">Read-only summary</span>
            </div>

            <dl className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
              {coverage[inspectChannel].map(({ role, status }) => (
                <div
                  key={role.key}
                  data-d1-coverage-role={role.key}
                  className="py-1.5 flex items-center justify-between gap-2"
                >
                  <dt className="font-semibold text-slate-700 dark:text-slate-200 truncate">{role.shortLabel}</dt>
                  <dd className={`shrink-0 rounded-md px-2 py-0.5 text-[10.5px] font-bold ${statusBadgeClass(status)}`}>
                    {status}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      )}

      {coverage && downloadChannels !== null && (
        <fieldset className="rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/25 p-2.5 space-y-2.5">
          <legend className="text-[11px] font-bold text-slate-700 dark:text-slate-200 px-1">
            Download languages
          </legend>
          <div className="flex flex-wrap items-center gap-2">
            {channels.map(channel => {
              const checked = downloadChannels.includes(channel);
              return (
                <label
                  key={channel}
                  className={`min-h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 font-bold cursor-pointer transition-colors ${
                    checked
                      ? 'border-emerald-500 bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    data-d1-missing-channel={channel}
                    checked={checked}
                    onChange={event => setDownloadChannels(current => (
                      event.target.checked ? [...current, channel] : current.filter(value => value !== channel)
                    ))}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>{formatChannelShort(channel)}</span>
                </label>
              );
            })}
          </div>

          {hasRepair && (
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
              Some recordings need attention. Check those recordings in Available Local Audio.
            </p>
          )}
          {downloadChannels.length > 0 && !actionable.length && (
            <p role="status" className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {hasRepair
                ? 'No verified missing work to review.'
                : selected.length
                  ? 'Configured audio is complete for these languages.'
                  : 'No applicable audio for these languages.'}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              data-d1-open-missing="true"
              disabled={!actionable.length}
              onClick={() => onOpenDownload(actionable.map(({ target }) => target))}
              className={`min-h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-45 ${SHARED_CONTROL_TOKENS.focusRing}`}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Audio Download</span>
            </button>
          </div>
        </fieldset>
      )}
    </section>
  );
}
