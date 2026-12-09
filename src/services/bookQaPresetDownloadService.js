import { BOOK_PORTABLE_KINDS } from '../domain/text/bookPortableAudioManifestDomain.js';
import { getBookRecordedProfileFromDescriptor } from '../domain/text/bookQaRecordedProfileDomain.js';
import { canonicalJsonStringify } from '../domain/text/textCanonicalFingerprintDomain.js';
import { resolveTextLibraryDocumentTree } from '../domain/text/textLibraryDomain.js';
import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';

const fail = (code, message) => { throw Object.assign(new Error(message), { code }); };
const slotKey = row => canonicalJsonStringify([row.representation, row.request.target, row.channel]);

export const createBookQaPresetDownloads = ({ audio, drafts, getSnapshot, getDurableSnapshot }) => {
  const direct = new WeakMap();
  return {
    previewPresets({ presets, scope, channels, representations, optionsByChannel, ...stamp }) {
      if (!Array.isArray(presets) || !presets.length || new Set(presets.map(preset => preset.packageId)).size !== presets.length) {
        fail('INVALID_AUDIO_PLAN', 'Select distinct saved presets and their revisions.');
      }
      return audio.previewGenerationBatch({ ...stamp, jobs: presets.map(({ packageId, revision }) => ({
        scope, channels, representations, optionsByChannel, packageContext: { workspaceUid: scope.workspaceUid, packageId, revision }
      })) });
    },
    async previewDirect({ arrangement, variants, ...stamp }) {
      if (!['single', 'combination'].includes(arrangement) || !Array.isArray(variants) || !variants.length
        || variants.some(job => !job.customProfilesByChannel || job.packageContext
          || arrangement === 'combination' && !['selected', 'role', 'heading', 'cardId'].some(key => job.scope?.[key]))) {
        fail('INVALID_AUDIO_PLAN', 'Select explicit render profiles and the eligible scope of each voice.');
      }
      const preview = await audio.previewGenerationBatch({ ...stamp, jobs: variants });
      const snapshot = getSnapshot();
      const slots = new Map();
      for (const job of preview.jobs) for (const row of job.rows) {
        if (!row.request || row.action === 'blocked' || row.request.descriptor.engine !== 'edge'
          || !row.requested && row.reason === 'dependent-composition-blocked') continue;
        const id = slotKey(row);
        const slot = slots.get(id) ?? { id, channel: row.channel, representation: row.representation, target: row.request.target, variants: [] };
        if (!slot.variants.some(variant => variant.fingerprint === row.fingerprint)) {
          slot.variants.push({ fingerprint: row.fingerprint, profile: getBookRecordedProfileFromDescriptor(row.request.descriptor) });
        }
        slots.set(id, slot);
      }
      const choices = freezeTextManagementView([...slots.values()]);
      const plan = Object.freeze({ preview, arrangement, choices });
      direct.set(plan, { snapshot, choices });
      return plan;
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
      if (!Array.isArray(selections) || !selections.length || selections.length > 256
        || new Set(selections.map(selection => selection.id)).size !== selections.length) {
        fail('INVALID_PRESET_SELECTION', 'Select the slots to include in this preset.');
      }
      const doc = resolveTextLibraryDocumentTree(snapshot, scope.workspaceId);
      if (drafts.get(doc.uid)) fail('PRESET_DRAFT_OPEN', 'Save or discard the current draft first.');
      const mainTitle = {}, exceptions = [];
      for (const selection of selections) {
        const slot = captured.choices.find(value => value.id === selection.id);
        if (!slot) fail('INVALID_PRESET_SELECTION', 'Select a slot from the approved preview.');
        const { primary, alternatives = [] } = selection;
        const primaryFingerprint = primary ?? (slot.variants.length === 1 ? slot.variants[0].fingerprint : null);
        const profile = slot.variants.find(variant => variant.fingerprint === primaryFingerprint)?.profile;
        if (!profile || !Array.isArray(alternatives) || alternatives.length > 8 || new Set(alternatives).size !== alternatives.length
          || alternatives.includes(primaryFingerprint) || alternatives.some(rf => !slot.variants.some(variant => variant.fingerprint === rf))) {
          fail('INVALID_PRESET_SELECTION', 'Choose one primary and an ordered list of distinct alternatives for each included slot.');
        }
        const assignment = { source: 'recorded', profile, ...(alternatives.length ? { policy: 'alternative-local',
          alternatives: alternatives.map(rf => slot.variants.find(variant => variant.fingerprint === rf).profile) } : {}) };
        const { cardId, cardUid, segmentId, segmentUid } = slot.target;
        if (!cardId) mainTitle[slot.channel] = { heading: assignment };
        else {
          const block = doc.blocks.find(row => row.id === cardId && row.uid === cardUid);
          const unit = segmentId && block?.units.find(row => row.segments.some(segment => segment.id === segmentId && segment.uid === segmentUid));
          if (!block || segmentId && !unit) fail('STALE_RESULT', 'A chosen audio target changed.');
          exceptions.push({ cardId, cardUid, ...(unit ? { unitId: unit.id, unitUid: unit.uid, segmentId, segmentUid } : {}),
            channel: slot.channel, representation: BOOK_PORTABLE_KINDS[slot.representation], assignment });
        }
      }
      const draft = drafts.open(doc.uid);
      return drafts.replace(draft, { ...draft.recipe, name, arrangement: plan.arrangement, mainTitle, exceptions });
    }
  };
};
