import React, { useMemo, useState } from 'react';
import { readBookOrdinaryRecorded } from '../../../../domain/text/bookQaOrdinaryPlaybackDomain.js';
import { getBookRecordedProfileKey } from '../../../../domain/text/bookQaRecordedProfileDomain.js';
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
    <section data-d1-local-coverage="true" className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <strong>Local Audio Coverage</strong>
        <button type="button" data-d1-local-missing="true" aria-expanded={downloadChannels !== null} disabled={!coverage}
          className="font-semibold text-emerald-700 dark:text-emerald-300 disabled:opacity-50"
          onClick={() => setDownloadChannels(current => current === null ? [] : null)}>Download Missing</button>
      </div>
      {!coverage && <p role="status">{inventoryStatus === 'error' ? 'Coverage needs attention.' : 'Checking verified recordings…'}</p>}
      {inventoryStatus === 'error' && <button type="button" onClick={onReloadInventory}>Retry coverage check</button>}
      {coverage && <details>
        <summary>View configured coverage</summary>
        <div role="group" aria-label="Coverage language" className="flex gap-2 py-1">
          {channels.map(channel => <button type="button" key={channel} data-d1-coverage-channel={channel}
            aria-pressed={channel === inspectChannel} onClick={() => setInspectChannel(channel)}>{formatChannelShort(channel)}</button>)}
        </div>
        <dl>{coverage[inspectChannel].map(({ role, status }) => (
          <div key={role.key} data-d1-coverage-role={role.key} className="flex justify-between gap-2">
            <dt>{role.shortLabel}</dt><dd>{status}</dd>
          </div>
        ))}</dl>
      </details>}
      {coverage && downloadChannels !== null && <fieldset className="space-y-2">
        <legend>Download languages</legend>
        {channels.map(channel => <label key={channel} className="inline-flex gap-1 mr-3">
          <input type="checkbox" data-d1-missing-channel={channel} checked={downloadChannels.includes(channel)}
            onChange={event => setDownloadChannels(current => event.target.checked ? [...current, channel] : current.filter(value => value !== channel))} />
          {formatChannelShort(channel)}
        </label>)}
        {hasRepair && <p>Some recordings need attention. Check those recordings in Available Local Audio.</p>}
        {downloadChannels.length > 0 && !actionable.length && <p role="status">
          {hasRepair ? 'No verified missing work to review.' : selected.length ? 'Configured audio is complete for these languages.' : 'No applicable audio for these languages.'}
        </p>}
        <button type="button" data-d1-open-missing="true" disabled={!actionable.length}
          onClick={() => onOpenDownload(actionable.map(({ target }) => target))}>Open Audio Download</button>
      </fieldset>}
    </section>
  );
}
