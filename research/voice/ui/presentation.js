export const languageNames = { en: 'British English', id: 'Indonesian' };
export const representations = { split: 'Split segments', unit: 'Full units', composition: 'Saved composition', 'one-shot': 'Historical B1-A' };
export const labelHost = { browser: 'Local browser', native: 'Local native', online: 'Online reference' };
export const displayState = value => String(value || 'unreviewed').replaceAll('-', ' ');
export const mb = value => Number.isFinite(value) ? `${(value / 1048576).toFixed(1)} MiB` : 'Unknown';
export const ms = value => Number.isFinite(value) ? (value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`) : 'Unknown';
export const fmt = (value, precision = 2) => Number.isFinite(value) ? value.toFixed(precision) : 'Unknown';
export const toLink = (selection = '', privateReview = false) =>
  '/voice-api/export?selection=' + encodeURIComponent(selection) + (privateReview ? '&private=1' : '');
export const readyCount = run => (run.counts.valid ?? 0) + (run.counts.cached ?? 0);
export const isActive = run => run.counts.queued > 0 || run.counts.running > 0;
export const groups = values => [...new Set(values)];
export const runtimeLabel = model => [model.runtime, model.precision?.toUpperCase()].filter(Boolean).join(' · ');
export const clipVoices = clip => clip.identity.inputs ? groups(clip.identity.inputs.map(input => input.voice)) : [clip.identity.voice];
export const targetLabel = target => target ? [target.role, target.id, representations[target.representation]].filter(Boolean).join(' · ') : 'Unknown target';
export const preview = (text, max = 85) => text?.length > max ? text.slice(0, max).trimEnd() + '…' : text;

export function modelLabel(data, id) {
  const model = data.configurations.find(row => row.id === id);
  return data.candidates.find(lead => lead.id === model?.lead)?.name ?? id;
}

export function voiceLabel(data, id, voice, language) {
  return data.configurations.find(row => row.id === id)?.voices
    .find(row => row[0] === voice && row[2] === language)?.[1] ?? voice;
}

export function readiness(model, installed) {
  if (model.blocked || model.availability.reason) return model.blocked || model.availability.reason;
  if (model.host === 'browser' && !installed.includes(model.id)) return 'Browser weights are required for new generation.';
  return null;
}
