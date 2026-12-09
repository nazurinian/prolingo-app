import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { assertBookGenerationPackage, captureBookGenerateMissing, selectBookAudioTargets,
  validateBookExactRequirement } from './audio/bookQaGenerateMissingService.js';

const invalidRoute = message => { throw Object.assign(new Error(message), { code: 'INVALID_PRESET_ROUTE' }); };
export const narrowBookDownloadScope = (scope, channels, representations) => scope.selected ? {
  ...scope, selected: scope.selected.flatMap(owner => {
    const selectedChannels = (owner.channels ?? channels).filter(channel => channels.includes(channel));
    const selectedRepresentations = (owner.representations ?? representations).filter(representation => representations.includes(representation));
    return selectedChannels.length && selectedRepresentations.length
      ? [{ ...owner, channels: selectedChannels, representations: selectedRepresentations }] : [];
  })
} : scope;

export const describeBookPresetNavigation = (snapshot, { action, scope, packageContext, channels, representations, focusOrigin, profile, requirements }) => {
  if (!['download', 'import', 'edit'].includes(action) || action === 'edit' && !packageContext) {
    invalidRoute('Choose a contextual Download, Import or Edit destination.');
  }
  if ((profile !== undefined || requirements !== undefined) && (action !== 'download' || packageContext
    || profile !== undefined && requirements !== undefined)) invalidRoute('Recording requirements belong to Default Download.');
  const { workspaceId, workspaceUid } = scope ?? {};
  const book = { workspaceId, workspaceUid };
  assertBookGenerationPackage(snapshot, { scope: book, packageContext });
  const focus = structuredClone(focusOrigin ?? null);
  if (action === 'import') return freezeTextManagementView({ area: 'audio-import-export', view: 'import', scope: book, focusOrigin: focus });
  const target = captureBookGenerateMissing({ scope, channels, representations, packageContext });
  const { targets, union } = selectBookAudioTargets(snapshot, target.scope, target.representations, target.channels);
  if (profile !== undefined) {
    if (target.channels.length !== 1 || target.representations.includes('full-conversation')) invalidRoute('Use scoped requirements for multiple channels or Conversation audio.');
    for (const row of targets) validateBookExactRequirement(row, target.channels[0], { profile });
  }
  if (requirements !== undefined) {
    if (!Array.isArray(requirements) || !requirements.length || requirements.length > 8) invalidRoute('Choose one to eight scoped recording requirements.');
    for (const requirement of requirements) {
      if (!requirement || Object.getPrototypeOf(requirement) !== Object.prototype
        || Object.keys(requirement).some(key => !['owner', 'channel', 'representation', 'profile', 'inputs'].includes(key))
        || !target.channels.includes(requirement.channel) || !target.representations.includes(requirement.representation)
        || Object.hasOwn(requirement, 'profile') === Object.hasOwn(requirement, 'inputs')
        || Object.hasOwn(requirement, 'inputs') !== (requirement.representation === 'full-conversation')) {
        invalidRoute('Each requirement must select an exact channel, representation and recording or ordered inputs.');
      }
      const job = captureBookContextualRequirement(target.scope, requirement);
      const matches = selectBookAudioTargets(snapshot, job.scope, job.representations, job.channels).targets;
      if (requirement.inputs && matches.length !== 1) invalidRoute('Select one identified Card for ordered Conversation inputs.');
      for (const row of matches) {
        const parent = targets.find(candidate => candidate.representation === row.representation && candidate.owner.uid === row.owner.uid);
        if (!union.get(parent)?.has(requirement.channel)) invalidRoute('Recording requirements must stay inside the contextual scope.');
        validateBookExactRequirement(row, requirement.channel, job.exactRequirement);
      }
    }
    if (target.channels.some(channel => !requirements.some(requirement => requirement.channel === channel))) {
      invalidRoute('Capture a recording requirement for each selected channel.');
    }
  }
  const destination = action === 'edit' ? { area: 'preset-editor', view: 'edit' }
    : { area: 'audio-download', view: packageContext ? 'preset' : 'default' };
  return freezeTextManagementView({ ...destination, scope: target.scope, channels: target.channels, representations: target.representations,
    packageContext: target.packageContext ?? null, ...(profile !== undefined ? { profile: structuredClone(profile) } : {}),
    ...(requirements !== undefined ? { requirements: structuredClone(requirements) } : {}), focusOrigin: focus });
};

export const captureBookContextualRequirement = (scope, { owner, channel, representation, profile, inputs }) => {
  if (owner !== undefined && (!owner || Object.getPrototypeOf(owner) !== Object.prototype || Object.hasOwn(owner, 'workspaceId')
    || Object.hasOwn(owner, 'workspaceUid') || Object.hasOwn(owner, 'selected'))) invalidRoute('Choose a native owner in this Book.');
  const { workspaceId, workspaceUid } = scope;
  const target = owner === undefined ? narrowBookDownloadScope(scope, [channel], [representation]) : { workspaceId, workspaceUid, ...owner };
  const job = { scope: target, channels: [channel], representations: [representation],
    exactRequirement: inputs === undefined ? { profile } : { inputs } };
  captureBookGenerateMissing(job);
  return job;
};
