import { freezeTextManagementView } from '../domain/text/textDataManagementDomain.js';
import { assertBookGenerationPackage, captureBookGenerateMissing, selectBookAudioTargets } from './audio/bookQaGenerateMissingService.js';
import { validateBookExplicitRecordedProfile } from '../domain/text/bookQaRecordedProfileDomain.js';
import { BOOK_PORTABLE_KINDS } from '../domain/text/bookPortableAudioManifestDomain.js';
import { bookAudioLanguage } from '../domain/text/bookQaAudioOverrideDomain.js';

export const describeBookPresetNavigation = (snapshot, { action, scope, packageContext, channels, representations, focusOrigin, profile }) => {
  if (!['download', 'import', 'edit'].includes(action) || action === 'edit' && !packageContext) {
    throw Object.assign(new Error('Choose a contextual Download, Import or Edit destination.'), { code: 'INVALID_PRESET_ROUTE' });
  }
  const { workspaceId, workspaceUid } = scope ?? {};
  const book = { workspaceId, workspaceUid };
  assertBookGenerationPackage(snapshot, { scope: book, packageContext });
  const focus = structuredClone(focusOrigin ?? null);
  if (action === 'import') return freezeTextManagementView({ area: 'audio-import-export', view: 'import', scope: book, focusOrigin: focus });
  const target = captureBookGenerateMissing({ scope, channels, representations, packageContext });
  const { targets } = selectBookAudioTargets(snapshot, target.scope, target.representations, target.channels);
  const recorded = profile === undefined ? null : validateBookExplicitRecordedProfile(profile);
  if (profile !== undefined && (!recorded || action !== 'download' || packageContext || target.channels.length !== 1
    || target.representations.includes('full-conversation') || targets.some(row =>
      recorded.language !== bookAudioLanguage(row.doc, target.channels[0])
      || (recorded.derivationVersion !== null) !== (BOOK_PORTABLE_KINDS[row.representation] === 'full')))) {
    throw Object.assign(new Error('The recording profile must match the Default Download channel and representation.'), { code: 'INVALID_PRESET_ROUTE' });
  }
  const destination = action === 'edit' ? { area: 'preset-editor', view: 'edit' }
    : { area: 'audio-download', view: packageContext ? 'preset' : 'default' };
  return freezeTextManagementView({ ...destination, scope: target.scope, channels: target.channels, representations: target.representations,
    packageContext: target.packageContext ?? null, ...(recorded ? { profile: recorded } : {}), focusOrigin: focus });
};
