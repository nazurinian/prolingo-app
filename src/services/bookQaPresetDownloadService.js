import { getBookRecordedProfileFromDescriptor } from '../domain/text/bookQaRecordedProfileDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { resolveTextLibraryDocumentTree } from '../domain/text/textLibraryDomain.js';
import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { captureBookContextualRequirement, compileLocalDownloadJobs, describeBookPresetNavigation, narrowBookDownloadScope } from './bookQaPresetNavigationService.js';
import { bookDirectPresetScopes, bookDirectPresetSlotKey, buildBookDirectPresetRecipe } from './bookQaDirectPresetRecipeService.js';
import { BOOK_AUDIO_PACKAGES, bookPresetIncludesDownloadTarget, readBookAudioPackages } from '../domain/text/bookQaAudioPackageDomain.js';
import { listBookPortableTargets } from '../domain/text/bookPortableAudioDomain.js';
import { bookDownloadSlotKey, indexBookDownloadInventory, projectBookPresetDownloadRequirements,
  selectBookAudioTargets } from './audio/bookQaGenerateMissingService.js';

const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };

export const createBookQaPresetDownloads = ({ audio, drafts, getSnapshot, getDurableSnapshot }) => {
  const direct = new WeakMap();
  const routeTargets = (snapshot, route, allowed) => {
    const checked = describeBookPresetNavigation(snapshot, { ...route, action: 'download' });
    if (checked.view !== 'preset' || checked.scope.workspaceUid !== allowed.workspaceUid || checked.scope.workspaceId !== allowed.workspaceId) {
      fail('INVALID_PRESET_ROUTE', 'Open the linked preset download scope again.');
    }
    const { targets, union } = selectBookAudioTargets(snapshot, checked.scope, checked.representations, checked.channels);
    return new Set(targets.flatMap(target => [...union.get(target)].map(channel => bookDownloadSlotKey(target.representation, target.owner.uid, channel))));
  };
  const downloads = {
    projectPresets({ scope, inventory, edgeVoices, browserVoices, route, routes, packageId }) {
      const snapshot = getSnapshot();
      const targets = listBookPortableTargets(snapshot, scope.workspaceId);
      const doc = targets[0]?.doc;
      if (doc?.uid !== scope.workspaceUid) return new Map();
      const inventoryIndex = indexBookDownloadInventory(inventory?.workspaceUid === doc.uid ? inventory : null);
      const allowed = route ? routeTargets(snapshot, route, scope) : null;
      return new Map(readBookAudioPackages(doc).filter(recipe => !packageId || recipe.packageId === packageId).map(recipe => {
        const readModel = projectBookPresetDownloadRequirements({ targets, inventoryIndex, edgeVoices, browserVoices, recipe });
        const pinned = routes?.[recipe.packageId];
        let allowedForPreset;
        if (pinned) {
          try { allowedForPreset = routeTargets(snapshot, pinned, scope); }
          catch { return [recipe.packageId, { ...readModel, rows: [], scoped: true, staleScope: true }]; }
        }
        const rows = pinned ? readModel.rows.filter(row => allowedForPreset.has(bookDownloadSlotKey(row.representation, row.ownerUid, row.channel)))
          : route ? (route.packageContext.packageId === recipe.packageId ? readModel.rows.filter(row =>
          allowed.has(bookDownloadSlotKey(row.representation, row.ownerUid, row.channel))) : []) : readModel.rows;
        return [recipe.packageId, { ...readModel, rows, scoped: Boolean(pinned || route || recipe.downloadScope) }];
      }));
    },
    projectDraft({ scope, draft, inventory, edgeVoices, browserVoices }) {
      const targets = listBookPortableTargets(getSnapshot(), scope.workspaceId);
      const doc = targets[0]?.doc;
      if (doc?.uid !== scope.workspaceUid || draft.workspaceUid !== doc.uid) return null;
      const recipe = { ...draft.recipe, name: draft.recipe.name?.trim() || 'Untitled preset', workspaceUid: doc.uid,
        packageId: draft.packageId ?? '00000000-0000-0000-0000-000000000000', revision: draft.baseRevision ?? 1 };
      // This in-memory projection shares the exact fingerprint and scope rules with a saved recipe.
      const previewDoc = { ...doc, metadata: { ...doc.metadata, [BOOK_AUDIO_PACKAGES]: { schemaVersion: 2, packages: [recipe] } } };
      if (!readBookAudioPackages(previewDoc).length) return null;
      Object.freeze(previewDoc.metadata);
      return projectBookPresetDownloadRequirements({ targets: targets.map(target => ({ ...target, doc: previewDoc })),
        inventoryIndex: indexBookDownloadInventory(inventory?.workspaceUid === doc.uid ? inventory : null), edgeVoices, browserVoices, recipe });
    },
    previewPresets({ presets, scope, channels, representations, optionsByChannel, route, ...stamp }) {
      if (!Array.isArray(presets) || !presets.length || presets.length > 8 || new Set(presets.map(preset => preset.packageId)).size !== presets.length) {
        fail('INVALID_AUDIO_PLAN', 'Select distinct saved presets and their revisions.');
      }
      if (presets.some(preset => preset.targets !== undefined)) {
        const snapshot = getSnapshot();
        const { targets, union } = selectBookAudioTargets(snapshot, scope, representations, channels);
        const indexed = new Map(targets.flatMap(target => [...union.get(target)].map(channel =>
          [bookDownloadSlotKey(target.representation, target.owner.uid, channel), target])));
        const allowed = route ? routeTargets(snapshot, route, scope) : null;
        const recipes = readBookAudioPackages(targets[0]?.doc);
        const jobs = presets.flatMap(({ packageId, revision, targets: selected, route: pinned }) => {
          const recipe = recipes.find(row => row.packageId === packageId && row.revision === revision);
          const routeValid = context => !context || (packageId === context.packageContext?.packageId && revision === context.packageContext?.revision);
          if (!recipe || !routeValid(route) || !routeValid(pinned)
            || !Array.isArray(selected) || !selected.length) fail('INVALID_AUDIO_SCOPE', 'Review the current preset download selection.');
          const pinnedTargets = pinned ? routeTargets(snapshot, pinned, scope) : null;
          const owners = new Map();
          for (const { representation, ownerUid, channel } of selected) {
            const key = bookDownloadSlotKey(representation, ownerUid, channel);
            const target = indexed.get(key);
            if (!target || (allowed && !allowed.has(key)) || (pinnedTargets && !pinnedTargets.has(key)) || !bookPresetIncludesDownloadTarget(recipe, target, channel)) {
              fail('INVALID_AUDIO_SCOPE', 'Select requirements inside the saved or linked preset scope.');
            }
            const ownerKey = bookDownloadSlotKey(representation, ownerUid, null);
            const { cardId, cardUid, segmentId, segmentUid } = target.native;
            if (!owners.has(ownerKey)) owners.set(ownerKey, {
              ...(representation === 'main-title' ? { heading: 'main-title' } : { cardId, cardUid, ...(segmentId ? { segmentId, segmentUid } : {}) }),
              representations: [representation], channels: []
            });
            const owner = owners.get(ownerKey);
            if (!owner.channels.includes(channel)) owner.channels.push(channel);
          }
          const exactOwners = [...owners.values()];
          const exactChannels = [...new Set(exactOwners.flatMap(owner => owner.channels))];
          const exactRepresentations = [...new Set(exactOwners.flatMap(owner => owner.representations))];
          const chunks = [];
          for (let offset = 0; offset < exactOwners.length; offset += 256) {
            chunks.push({ scope: { workspaceId: scope.workspaceId, workspaceUid: scope.workspaceUid, selected: exactOwners.slice(offset, offset + 256) },
              channels: exactChannels, representations: exactRepresentations, optionsByChannel, packageContext: { workspaceUid: scope.workspaceUid, packageId, revision } });
          }
          return chunks;
        });
        return audio.previewHolderBatch({ ...stamp, jobs });
      }
      if (route !== undefined) {
        const checked = describeBookPresetNavigation(getSnapshot(), { ...route, action: 'download' });
        if (route.area !== 'audio-download' || !checked.packageContext || scope.workspaceUid !== checked.scope.workspaceUid
          || scope.workspaceId !== checked.scope.workspaceId || !channels.every(channel => checked.channels.includes(channel))) {
          fail('INVALID_PRESET_ROUTE', 'Review the linked preset download scope again.');
        }
        scope = narrowBookDownloadScope(checked.scope, channels, checked.representations);
        representations = checked.representations;
      }
      return audio.previewGenerationBatch({ ...stamp, jobs: presets.map(({ packageId, revision }) => ({
        scope, channels, representations, optionsByChannel, packageContext: { workspaceUid: scope.workspaceUid, packageId, revision }
      })) });
    },
    async previewHolders({ arrangement, holders, ...stamp }) {
      if (!Array.isArray(holders) || !holders.length || holders.length > 4
        || holders.some(holder => !Array.isArray(holder) || !holder.length)) {
        fail('INVALID_AUDIO_PLAN', 'Save one to four complete download configurations.');
      }
      const variants = holders.flatMap(holder => holder.flatMap(job => {
        const selected = job?.scope?.selected;
        if (!Array.isArray(selected) || selected.length <= 256) return [job];
        const chunks = [];
        for (let index = 0; index < selected.length; index += 256) {
          chunks.push({ ...job, scope: { ...job.scope, selected: selected.slice(index, index + 256) } });
        }
        return chunks;
      }));
      return captureDirect({ arrangement, variants, ...stamp }, audio.previewHolderBatch, holders.length === 1);
    },
    previewDirect: request => captureDirect(request, audio.previewGenerationBatch),
    previewLocalMissing(route, { choices, optionsByChannel, ...stamp }) {
      if (route?.view !== 'local-missing') fail('INVALID_PRESET_ROUTE', 'Open Local Audio Coverage again.');
      const jobs = compileLocalDownloadJobs(getSnapshot(), route, choices, optionsByChannel);
      return downloads.previewHolders({ arrangement: 'combination', holders: [jobs], ...stamp });
    },
    previewContext(route, { channels = route.channels, optionsByChannel, arrangement = 'combination', ...stamp } = {}) {
      if (route.area !== 'audio-download') fail('INVALID_PRESET_ROUTE', 'Open a Download route before reviewing it.');
      const checked = describeBookPresetNavigation(getSnapshot(), { ...route, action: 'download',
        packageContext: route.packageContext ?? undefined });
      if (!Array.isArray(channels) || !channels.length || channels.some(channel => !checked.channels.includes(channel))) {
        fail('INVALID_AUDIO_SCOPE', 'Select channels supplied by the contextual route.');
      }
      const scope = narrowBookDownloadScope(checked.scope, channels, checked.representations);
      if (checked.packageContext) return downloads.previewPresets({ ...stamp, scope, channels,
        representations: checked.representations, presets: [checked.packageContext], optionsByChannel });
      const variants = checked.requirements?.filter(requirement => channels.includes(requirement.channel))
        .map(requirement => captureBookContextualRequirement(scope, requirement))
        ?? (checked.profile ? checked.representations.flatMap(representation => {
          const selected = narrowBookDownloadScope(scope, channels, [representation]);
          if (selected.selected?.length === 0) return [];
          return [{ scope: selected, channels, representations: [representation], exactRequirement: { profile: checked.profile } }];
        }) : null);
      if (!variants) fail('INVALID_AUDIO_PLAN', 'Choose recording profiles before reviewing this Default Download.');
      return downloads.previewDirect({ ...stamp, arrangement, channels, variants: variants.map(job => ({ ...job, optionsByChannel })) });
    },
    confirm(approval, options) {
      return audio.executeGenerationBatch(direct.has(approval) ? approval.preview : approval, options);
    },
    draftFromDirect: (plan, { name, selections, scopeMode }) => draftFromDirect(plan, name, selections, scopeMode)
  };
  const captureDirect = async ({ arrangement, variants, channels, ...stamp }, previewBatch, singleHolder = false) => {
    if (!['single', 'combination'].includes(arrangement) || !Array.isArray(variants) || !variants.length
      || variants.some(job => !job?.exactRequirement && !job?.customProfilesByChannel || job.packageContext
        || arrangement === 'combination' && !job.exactRequirement && !['selected', 'role', 'heading', 'cardId'].some(key => job.scope?.[key]))) {
      fail('INVALID_AUDIO_PLAN', 'Select explicit render profiles and the eligible scope of each voice.');
    }
    if (channels !== undefined && (!Array.isArray(channels) || !channels.length || new Set(channels).size !== channels.length
      || channels.some(channel => !['text', 'meaning'].includes(channel)))) fail('INVALID_AUDIO_SCOPE', 'Select EN, ID or both download channels.');
    const jobs = channels === undefined ? variants : variants.flatMap(job => {
      const selected = job.channels?.filter(channel => channels.includes(channel)) ?? [];
      if (!selected.length) return [];
      const scope = narrowBookDownloadScope(job.scope, selected, job.representations);
      if (scope.selected?.length === 0) return [];
      const customProfilesByChannel = job.customProfilesByChannel
        && Object.fromEntries(selected.map(channel => [channel, job.customProfilesByChannel[channel]]));
      return [{ ...job, scope, channels: selected, customProfilesByChannel }];
    });
    if (channels?.some(channel => !jobs.some(job => job.channels.includes(channel)))) {
      fail('INVALID_AUDIO_PLAN', 'Choose an explicit profile for each download channel.');
    }
    const preview = await previewBatch({ ...stamp, jobs });
    const snapshot = getSnapshot();
    const slots = new Map();
    for (const job of preview.jobs) {
      const scopes = bookDirectPresetScopes(snapshot, job);
      for (const row of job.rows) {
        if (!row.request || row.request.descriptor.engine !== 'edge'
          || previewBatch !== audio.previewHolderBatch && (row.action === 'blocked'
            || !row.requested && row.reason === 'dependent-composition-blocked')) continue;
        const id = bookDirectPresetSlotKey(row.representation, row.request.target, row.channel);
        const slot = slots.get(id) ?? { id, channel: row.channel, representation: row.representation, target: row.request.target, variants: [] };
        const scope = scopes.get(id) ?? 'exact';
        const existing = slot.variants.find(variant => variant.fingerprint === row.fingerprint);
        if (!existing) {
          slot.variants.push({ fingerprint: row.fingerprint, profile: getBookRecordedProfileFromDescriptor(row.request.descriptor), scope });
        } else if (scope === 'base' || scope === 'card' && existing.scope === 'exact') {
          existing.scope = scope;
        }
        slots.set(id, slot);
      }
    }
    const choices = freezeTextManagementView([...slots.values()]);
    const plan = Object.freeze({ preview, arrangement, choices });
    direct.set(plan, { snapshot, choices, singleHolder });
    return plan;
  };
  const draftFromDirect = async (plan, name, selections, scopeMode) => {
    const captured = direct.get(plan);
    if (!captured) fail('INVALID_AUDIO_PLAN', 'Review the direct batch first.');
    const scope = plan.preview.jobs[0].scope;
    const snapshot = getSnapshot();
    if (snapshot !== captured.snapshot || canonicalJsonStringify(snapshot) !== (await getDurableSnapshot()).snapshotFingerprint
      || snapshot !== getSnapshot()) {
      fail('STALE_RESULT', 'Preview the current Book before saving its download choices.');
    }
    if (!Array.isArray(selections) || !selections.length || selections.length > captured.choices.length
      || new Set(selections.map(selection => selection.id)).size !== selections.length) {
      fail('INVALID_PRESET_SELECTION', 'Select the slots to include in this preset.');
    }
    const doc = resolveTextLibraryDocumentTree(snapshot, scope.workspaceId);
    if (drafts.get(doc.uid)) fail('PRESET_DRAFT_OPEN', 'Save or discard the current draft first.');
    const assignments = new Map();
    const choices = new Map(captured.choices.map(choice => [choice.id, choice]));
    for (const selection of selections) {
      const slot = choices.get(selection.id);
      if (!slot) fail('INVALID_PRESET_SELECTION', 'Select a slot from the approved preview.');
      const { primary, alternatives = [] } = selection;
      const primaryFingerprint = primary ?? (slot.variants.length === 1 ? slot.variants[0].fingerprint : null);
      const variant = slot.variants.find(variant => variant.fingerprint === primaryFingerprint);
      if (!variant || !Array.isArray(alternatives) || alternatives.length > 8 || new Set(alternatives).size !== alternatives.length
        || alternatives.includes(primaryFingerprint) || alternatives.some(rf => !slot.variants.some(variant => variant.fingerprint === rf))) {
        fail('INVALID_PRESET_SELECTION', 'Choose one primary and an ordered list of distinct alternatives for each included slot.');
      }
      const assignment = { source: 'recorded', profile: variant.profile, ...(alternatives.length ? { policy: 'alternative-local',
        alternatives: alternatives.map(rf => slot.variants.find(variant => variant.fingerprint === rf).profile) } : {}) };
      const ordered = ['exact', 'card', 'base'];
      const sources = [variant.scope, ...alternatives.map(rf => slot.variants.find(variant => variant.fingerprint === rf).scope)];
      const scope = ordered[Math.min(...sources.map(source => ordered.indexOf(source)))];
      assignments.set(slot.id, { assignment, scope });
    }
    const recipe = buildBookDirectPresetRecipe(snapshot, doc.id, plan.arrangement, assignments);
    if (recipe.exceptions.length > 256) fail('INVALID_PRESET_SELECTION', 'Select a smaller scope for the preset’s passage exceptions.');
    if (scopeMode !== undefined) {
      if (!captured.singleHolder || !['all', 'selected'].includes(scopeMode) || selections.length !== captured.choices.length) {
        fail('INVALID_PRESET_SELECTION', 'Save the complete reviewed holder to retain its download scope.');
      }
      const rows = plan.preview.jobs.flatMap(job => job.rows.filter(row => row.requested && row.status !== 'no-content'));
      if (rows.some(row => !row.request)) fail('INVALID_PRESET_SELECTION', 'A requested target has no recording intent to save.');
      recipe.downloadScope = Object.fromEntries(['text', 'meaning'].flatMap(channel => {
        const targets = rows.filter(row => row.channel === channel);
        if (!targets.length) return [];
        const unique = new Map(targets.map(({ representation, ownerUid }) =>
          [JSON.stringify([representation, ownerUid]), { representation, ownerUid }]));
        if (scopeMode === 'selected' && unique.size > 1024) fail('INVALID_PRESET_SELECTION', 'Select a smaller scope for this preset.');
        return [[channel, { representations: [...new Set(targets.map(row => row.representation))],
          ...(scopeMode === 'selected' ? { selected: [...unique.values()] } : {}) }]];
      }));
    }
    const draft = drafts.open(doc.uid);
    return drafts.replace(draft, { ...draft.recipe, ...recipe, name, arrangement: plan.arrangement });
  };
  return downloads;
};
