import { getBookRecordedProfileFromDescriptor } from '../domain/text/bookQaRecordedProfileDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { resolveTextLibraryDocumentTree } from '../domain/text/textLibraryDomain.js';
import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { captureBookContextualRequirement, describeBookPresetNavigation, narrowBookDownloadScope } from './bookQaPresetNavigationService.js';
import { bookDirectPresetScopes, bookDirectPresetSlotKey, buildBookDirectPresetRecipe } from './bookQaDirectPresetRecipeService.js';

const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };

export const createBookQaPresetDownloads = ({ audio, drafts, getSnapshot, getDurableSnapshot }) => {
  const direct = new WeakMap();
  const downloads = {
    previewPresets({ presets, scope, channels, representations, optionsByChannel, ...stamp }) {
      if (!Array.isArray(presets) || !presets.length || new Set(presets.map(preset => preset.packageId)).size !== presets.length) {
        fail('INVALID_AUDIO_PLAN', 'Select distinct saved presets and their revisions.');
      }
      return audio.previewGenerationBatch({ ...stamp, jobs: presets.map(({ packageId, revision }) => ({
        scope, channels, representations, optionsByChannel, packageContext: { workspaceUid: scope.workspaceUid, packageId, revision }
      })) });
    },
    async previewDirect({ arrangement, variants, channels, ...stamp }) {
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
      const preview = await audio.previewGenerationBatch({ ...stamp, jobs });
      const snapshot = getSnapshot();
      const slots = new Map();
      for (const job of preview.jobs) {
        const scopes = bookDirectPresetScopes(snapshot, job);
        for (const row of job.rows) {
          if (!row.request || row.action === 'blocked' || row.request.descriptor.engine !== 'edge'
            || !row.requested && row.reason === 'dependent-composition-blocked') continue;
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
      direct.set(plan, { snapshot, choices });
      return plan;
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
    async draftFromDirect(plan, { name, selections }) {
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
      const draft = drafts.open(doc.uid);
      return drafts.replace(draft, { ...draft.recipe, ...recipe, name, arrangement: plan.arrangement });
    }
  };
  return downloads;
};
