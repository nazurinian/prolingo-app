import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { evaluateConversationForHolder, evaluateSlotForProfile, formatChannelShort } from './audioControlCenterUtils.js';

/**
 * B7 §4.3 Hierarchical Target Selection Tree:
 * - Main Title, Headings, Narrator (Cards -> Sections -> Sentences + Full Paragraph), Speakers (Cards -> Turns -> Sentences)
 * - Stable IDs/UIDs, expand/collapse has ZERO selection side effect
 * - Parent checkbox cascades to eligible missing descendants and shows accurate partial (indeterminate) state
 * - Already verified ready leaves are green "Ready" and non-selectable
 * - When both EN and ID are enabled, a leaf ready in EN but missing in ID stays selectable for ID only!
 */
export default function DownloadTargetTree({
  workspace,
  hierarchy = [],
  channels = [],
  representations = [],
  arrangement = 'single',
  holderDraft,
  inventory,
  inventoryStatus,
  presetLeaves,
  presetHasUnselectedRequirements = false,
  selectedIds = [],
  readOnly = false,
  onChangeSelected
}) {
  const [expanded, setExpanded] = useState({});
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleExpand = id => setExpanded(prev => ({ ...prev, [id]: !prev[id] }));

  // Build slot lookup for fast authoritative readiness evaluation
  const slotMap = useMemo(() => {
    const map = new Map();
    if (presetLeaves) return map;
    for (const ch of channels) {
      for (const slot of inventory?.byChannel?.[ch]?.slots || []) {
        map.set(`${ch}|${slot.representation}|${slot.ownerUid}`, slot);
      }
    }
    return map;
  }, [inventory, channels, presetLeaves]);

  // Evaluate leaf status across enabled channels using exact profile(s)
  const leafStateMap = useMemo(() => {
    if (presetLeaves) return presetLeaves;
    const map = new Map();
    const evalLeaf = leaf => {
      if (!representations.includes(leaf.representation)) {
        return { visible: false, selectable: false, ready: false, repair: false, note: '' };
      }
      if (!channels.length) {
        return { visible: true, selectable: true, ready: false, repair: false, note: '' };
      }
      if (inventoryStatus === 'checking') {
        return { visible: true, selectable: true, ready: false, repair: false, note: 'Checking' };
      }
      let readyChannels = 0;
      let applicableChannels = 0;
      let hasRepair = false;
      const missingChannels = [];

      for (const ch of channels) {
        const slot = slotMap.get(`${ch}|${leaf.representation}|${leaf.ownerUid}`);
        if (!slot) continue;
        applicableChannels++;
        if (leaf.representation === 'full-conversation') {
          const status = evaluateConversationForHolder(slot, workspace, leaf, holderDraft, arrangement, ch);
          if (status === 'ready') readyChannels++;
          else if (status === 'repair') hasRepair = true;
          else missingChannels.push(ch);
          continue;
        }
        const cfg = arrangement === 'single'
          ? holderDraft?.singleByChannel?.[ch]
          : holderDraft?.comboByChannel?.[ch]?.[leaf.roleKey];
        if (!cfg?.voiceId) {
          missingChannels.push(ch);
          continue;
        }
        const status = evaluateSlotForProfile(slot, workspace, ch, cfg.voiceId, cfg.rate, cfg.pitch);
        if (status === 'ready') readyChannels++;
        else if (status === 'repair') hasRepair = true;
        else missingChannels.push(ch);
      }

      if (applicableChannels === 0) {
        return { visible: false, selectable: false, ready: false, repair: false, note: '' };
      }
      if (readyChannels === applicableChannels && !hasRepair) {
        return { visible: true, selectable: false, ready: true, repair: false, note: 'Ready' };
      }
      if (hasRepair && missingChannels.length === 0) {
        return { visible: true, selectable: false, ready: false, repair: true, note: 'Needs attention' };
      }
      const partialNote = channels.length === 2 && readyChannels === 1
        ? `${formatChannelShort(missingChannels[0])} only`
        : hasRepair ? 'Needs attention' : '';
      return { visible: true, selectable: true, ready: false, repair: hasRepair, note: partialNote };
    };

    const visit = list => {
      for (const g of list) {
        (g.leaves || []).forEach(l => map.set(l.id, evalLeaf(l)));
        (g.cards || []).forEach(c => {
          if (c.fullLeaf) map.set(c.fullLeaf.id, evalLeaf(c.fullLeaf));
          (c.units || []).forEach(u => (u.leaves || []).forEach(l => map.set(l.id, evalLeaf(l))));
        });
      }
    };
    visit(hierarchy);
    return map;
  }, [hierarchy, representations, channels, inventoryStatus, slotMap, arrangement, holderDraft, workspace, presetLeaves]);

  const getSelectableLeaves = leaves => leaves.filter(l => leafStateMap.get(l.id)?.selectable);
  const getVisibleLeaves = leaves => leaves.filter(l => leafStateMap.get(l.id)?.visible);

  const toggleLeafSet = leaves => {
    if (readOnly) return;
    const eligible = getSelectableLeaves(leaves);
    if (!eligible.length) return;
    const allChecked = eligible.every(l => selectedSet.has(l.id));
    const next = new Set(selectedSet);
    eligible.forEach(l => {
      if (allChecked) next.delete(l.id);
      else next.add(l.id);
    });
    onChangeSelected?.([...next]);
  };

  const renderParentCheckbox = (leaves, label) => {
    const eligible = getSelectableLeaves(leaves);
    const visible = getVisibleLeaves(leaves);
    const allReady = visible.length > 0 && eligible.length === 0 && visible.every(l => leafStateMap.get(l.id)?.ready);
    const checkedCount = eligible.filter(l => selectedSet.has(l.id)).length;
    const allChecked = eligible.length > 0 && checkedCount === eligible.length;
    const partial = checkedCount > 0 && checkedCount < eligible.length;

    return (
      <input
        type="checkbox"
        aria-label={label}
        disabled={readOnly || eligible.length === 0}
        checked={allChecked}
        ref={el => { if (el) el.indeterminate = partial; }}
        onChange={() => toggleLeafSet(leaves)}
        className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 disabled:opacity-45"
        title={allReady ? 'Ready' : undefined}
      />
    );
  };

  const renderLeafRow = leaf => {
    const st = leafStateMap.get(leaf.id);
    if (!st?.visible) return null;
    const checked = st.selectable && selectedSet.has(leaf.id);
    return (
      <label
        key={leaf.id}
        data-b7-tree-leaf={leaf.id}
        data-b7-tree-ready={st.ready ? 'true' : 'false'}
        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs ${
          st.ready
            ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/20'
            : st.live ? 'text-purple-800 dark:text-purple-300 bg-purple-50/50 dark:bg-purple-950/20'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <input
            type="checkbox"
            disabled={readOnly || !st.selectable}
            checked={checked}
            onChange={() => toggleLeafSet([leaf])}
            className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-indigo-600 focus:ring-indigo-500 disabled:opacity-45 shrink-0"
          />
          <span className="truncate">{leaf.label}</span>
        </span>
        {st.ready ? (
          <span className="shrink-0 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Ready</span>
        ) : st.note ? (
          <span className={`shrink-0 text-[11px] font-semibold ${st.repair ? 'text-amber-700 dark:text-amber-300' : st.live
            ? 'text-purple-700 dark:text-purple-300' : 'text-indigo-600 dark:text-indigo-300'}`}>
            {st.note}
          </span>
        ) : null}
      </label>
    );
  };

  const visibleGroups = hierarchy.filter(g => {
    const leaves = [
      ...(g.leaves || []),
      ...(g.cards || []).flatMap(c => [...(c.fullLeaf ? [c.fullLeaf] : []), ...(c.units || []).flatMap(u => u.leaves || [])])
    ];
    return getVisibleLeaves(leaves).length > 0;
  });

  if (!visibleGroups.length) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-xs text-slate-500 dark:text-slate-400">
        No targets match the selected representations.
      </div>
    );
  }

  return (
    <div data-b7-target-tree="true" className="space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 p-2.5">
      {presetLeaves && (() => {
        const eligible = [...presetLeaves].filter(([, state]) => state.selectable).map(([id]) => id);
        return <div className="flex flex-wrap justify-end gap-2 text-xs">
          <button type="button" disabled={readOnly || !presetHasUnselectedRequirements}
            onClick={() => onChangeSelected?.(eligible, 'all')} className="min-h-8 rounded-lg border px-2 font-semibold disabled:opacity-45">Select All</button>
          <button type="button" disabled={readOnly || !selectedSet.size} onClick={() => onChangeSelected?.([])}
            className="min-h-8 rounded-lg border px-2 font-semibold disabled:opacity-45">Clear All</button>
        </div>;
      })()}
      {visibleGroups.map(group => {
        const groupLeaves = [
          ...(group.leaves || []),
          ...(group.cards || []).flatMap(c => [...(c.fullLeaf ? [c.fullLeaf] : []), ...(c.units || []).flatMap(u => u.leaves || [])])
        ];
        const visibleLeaves = getVisibleLeaves(groupLeaves);
        const allReady = visibleLeaves.length > 0 && visibleLeaves.every(leaf => leafStateMap.get(leaf.id)?.ready);
        const isExp = Boolean(expanded[group.id]);

        return (
          <div key={group.id} className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30">
            <div className="flex items-center justify-between gap-2 px-2.5 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  aria-expanded={isExp}
                  aria-label={`${isExp ? 'Collapse' : 'Expand'} ${group.label}`}
                  onClick={() => toggleExpand(group.id)}
                  className="p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500"
                >
                  {isExp ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                {renderParentCheckbox(groupLeaves, `Select ${group.label}`)}
                <button
                  type="button"
                  onClick={() => toggleExpand(group.id)}
                  className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate text-left"
                >
                  {group.label}
                </button>
              </div>
              {allReady && <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">Ready</span>}
            </div>

            {isExp && (
              <div className="pl-7 pr-2 pb-2 space-y-1">
                {(group.leaves || []).map(renderLeafRow)}
                {(group.cards || []).map(card => {
                  const cardLeaves = [...(card.fullLeaf ? [card.fullLeaf] : []), ...(card.units || []).flatMap(u => u.leaves || [])];
                  if (!getVisibleLeaves(cardLeaves).length) return null;
                  const cardExp = Boolean(expanded[card.id]);
                  const cardAllReady = getSelectableLeaves(cardLeaves).length === 0;

                  return (
                    <div key={card.id} className="rounded-lg border border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50">
                      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            aria-expanded={cardExp}
                            aria-label={`${cardExp ? 'Collapse' : 'Expand'} ${card.label}`}
                            onClick={() => toggleExpand(card.id)}
                            className="p-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-500"
                          >
                            {cardExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          </button>
                          {renderParentCheckbox(cardLeaves, `Select ${card.label}`)}
                          <button
                            type="button"
                            onClick={() => toggleExpand(card.id)}
                            className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate text-left"
                          >
                            {card.label}
                          </button>
                        </div>
                        {cardAllReady && <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">Ready</span>}
                      </div>

                      {cardExp && (
                        <div className="pl-6 pr-2 pb-1.5 space-y-1">
                          {card.fullLeaf && renderLeafRow(card.fullLeaf)}
                          {(card.units || []).map(unit => {
                            const unitVisible = getVisibleLeaves(unit.leaves || []);
                            if (!unitVisible.length) return null;
                            const unitExp = Boolean(expanded[unit.id]);
                            const unitAllReady = getSelectableLeaves(unit.leaves || []).length === 0;
                            return (
                              <div key={unit.id} className="rounded-md border border-slate-100 dark:border-slate-800/80 px-1.5 py-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <button
                                      type="button"
                                      aria-expanded={unitExp}
                                      onClick={() => toggleExpand(unit.id)}
                                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                    >
                                      {unitExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                    </button>
                                    {renderParentCheckbox(unit.leaves || [], `Select ${unit.label}`)}
                                    <button
                                      type="button"
                                      onClick={() => toggleExpand(unit.id)}
                                      className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-300 truncate text-left"
                                    >
                                      {unit.label}
                                    </button>
                                  </div>
                                  {unitAllReady && <span className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">Ready</span>}
                                </div>
                                {unitExp && (
                                  <div className="pl-5 pt-1 space-y-0.5">
                                    {(unit.leaves || []).map(renderLeafRow)}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
