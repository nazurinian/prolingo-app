import { bookPresetEditKey, editableBookPreset, getBookPresetSourceType, hasCompatibleBookAudioPackages, readBookAudioPackages } from '../domain/text/bookQaAudioPackageDomain.js';
import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';

const error = (code, message) => Object.assign(new Error(message), { code });
const emptyRecipe = () => ({
  recipeVersion: 2, arrangement: 'combination', name: '', narrator: {}, heading: {}, speakers: [],
  exceptions: [], policy: 'skip', unassignedPolicy: 'skip'
});

export const createBookQaPresetDrafts = ({ library, getWorkspace, getState, dispatch }) => {
  const drafts = new Map();
  const pending = new Set();
  const requireDraft = draft => {
    if (!draft || drafts.get(draft.workspaceUid) !== draft || pending.has(draft)) {
      throw error('STALE_PRESET_DRAFT', 'Reopen the current preset draft.');
    }
  };
  const replace = (capture, recipe) => {
    const value = structuredClone(recipe);
    const baseline = capture.baseline ?? value;
    const draft = freezeTextManagementView({ ...capture, baseline, recipe: value, dirty: bookPresetEditKey(value) !== bookPresetEditKey(baseline) });
    drafts.set(draft.workspaceUid, draft);
    return draft;
  };

  return {
    get dirtyCount() { return [...drafts.values()].filter(row => row.dirty).length; },
    get publishing() { return pending.size > 0; },
    list(workspaceUid) {
      return readBookAudioPackages(getWorkspace(workspaceUid)).map(recipe => ({
        recipe, arrangement: recipe.arrangement ?? 'combination', sourceType: getBookPresetSourceType(recipe)
      }));
    },
    get(workspaceUid) { return drafts.get(workspaceUid) ?? null; },
    open(workspaceUid, packageId = null) {
      const workspace = getWorkspace(workspaceUid);
      if (!workspace) throw error('OUT_OF_SCOPE', 'Select a current Book.');
      if (!hasCompatibleBookAudioPackages(workspace)) {
        throw error('UNSUPPORTED_PRESET_METADATA', 'This Book contains unsupported or malformed preset metadata.');
      }
      const current = drafts.get(workspaceUid);
      if (current) {
        if (current.packageId === packageId) return current;
        throw error('PRESET_DRAFT_OPEN', 'Save or discard the open draft before editing another preset.');
      }
      const existing = readBookAudioPackages(workspace).find(recipe => recipe.packageId === packageId);
      if (packageId !== null && !existing) throw error('STALE_AUDIO_PACKAGE', 'Refresh and select an available preset.');
      return replace({ library, workspaceUid, packageId, baseRevision: existing?.revision ?? null },
        existing ? editableBookPreset(existing) : emptyRecipe());
    },
    replace(draft, recipe) {
      requireDraft(draft);
      return replace(draft, recipe);
    },
    discard(draft) {
      requireDraft(draft);
      drafts.delete(draft.workspaceUid);
    },
    async publish(draft, action, options) {
      requireDraft(draft);
      if (!(draft.packageId ? ['update', 'save-as'] : ['first-save']).includes(action)) {
        throw error('INVALID_PRESET_COMMAND', 'Choose First Save, Update or Save As for the current draft.');
      }
      const { workspaceUid, baseRevision, recipe } = draft;
      const workspace = getWorkspace(workspaceUid);
      const state = getState();
      if (!workspace || state.view.selection.workspaceId !== workspace.id) {
        throw error('OUT_OF_SCOPE', 'Return to the draft’s Book before saving.');
      }
      const update = action === 'update';
      const current = draft.packageId && readBookAudioPackages(workspace).find(value => value.packageId === draft.packageId);
      if (draft.packageId && current?.revision !== baseRevision) throw error('STALE_AUDIO_PACKAGE', 'The source preset changed. Refresh and review your draft.');
      if (update && !draft.dirty) throw error('NO_PRESET_CHANGES', 'This preset has no changes to save.');
      const packageId = update ? draft.packageId : crypto.randomUUID();
      const command = { workspaceUid, action: update ? 'update' : 'create', packageId,
        recipe: action === 'save-as' && options ? { ...recipe, name: options.name } : recipe,
        ...(update ? { expectedRecipeRevision: baseRevision } : {}),
        ...(action === 'save-as' ? { basedOn: { packageId: draft.packageId, revision: baseRevision } } : {}) };
      pending.add(draft);
      try {
        const result = await dispatch({ type: 'document.update', payload: { id: workspace.id, audioPackage: command } },
          { expectedRevision: state.revision });
        if (!result.ok) throw error(result.error.code, result.error.message);
        drafts.delete(workspaceUid);
        return readBookAudioPackages(getWorkspace(workspaceUid)).find(value => value.packageId === packageId);
      } finally {
        pending.delete(draft);
      }
    }
  };
};
