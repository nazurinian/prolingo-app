import { BookRepresentationChoice } from './BookPlaybackSystemControls.jsx';
import { BOOK_AUDIO_LANGUAGES, BOOK_DISPLAY_LANGUAGES, resolveBookReading } from '../../../../domain/text/bookReadingPreferencesDomain.js';

const languages = ['EN', 'ID', 'EN → ID', 'ID → EN'];
const labels = { sentence: 'Sentence', unit: 'Unit (Section or Turn)', card: 'Card', separated: 'Separated',
  contextual: 'Contextual', notebook: 'Notebook', interlinear: 'Interlinear' };
const visibility = { sentence: 'Active Sentence', unit: 'Active Unit', card: 'Active Card', always: 'Always Show' };
const Select = ({ label, value, options, nameOf, onChange, disabled }) => <label className="min-w-0 space-y-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
  <span className="block">{label}</span>
  <select className="min-h-8 w-full rounded-lg border border-slate-200 bg-white p-1.5 text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
    {options.map((option, index) => <option key={option} value={option}>{nameOf(option, index)}</option>)}
  </select>
</label>;

export default function BookReadingControls({ settings, update, compact = false, disabled }) {
  const reading = resolveBookReading(settings);
  const set = key => value => update?.({ bookReading: { [key]: value } });
  const mono = reading.display.endsWith('-only');
  const level = <Select label="Playback Level" value={reading.level} options={reading.representation === 'full' ? ['unit', 'card'] : ['sentence', 'unit', 'card']}
    nameOf={key => labels[key]} onChange={set(reading.levelKey)} disabled={disabled} />;
  return <div className={compact ? 'grid gap-2' : 'grid grid-cols-1 gap-2 sm:grid-cols-2'}>
    {!compact && <>
      <Select label="Display Language" value={reading.display} options={BOOK_DISPLAY_LANGUAGES} nameOf={(_, index) => languages[index]} onChange={set('display')} />
      <Select label="Playback Language" value={reading.playback} options={BOOK_AUDIO_LANGUAGES} nameOf={(_, index) => languages[index]} onChange={set('playback')} />
    </>}
    {!compact && <div className="sm:col-span-2"><BookRepresentationChoice value={reading.representation}
      onChange={update} disabled={disabled} /></div>}
    {level}
    {!compact && <>
      <Select label="Reading Style" value={reading.style} options={reading.styles} nameOf={key => labels[key]} onChange={set(reading.styleKey)} disabled={mono} />
      <Select label="Translation Visibility" value={reading.visibility} options={reading.visibilities}
        nameOf={key => visibility[key]} onChange={set(reading.visibilityKey)} disabled={mono || reading.sentenceContextual} />
    </>}
  </div>;
}
