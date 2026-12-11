import { useState } from 'react';
import { triggerBrowserDownload } from '../../utils/audioUtils.js';

const files = import.meta.glob('../../../docs/user/{examples,prompts}/*', { query: '?raw', import: 'default', eager: true });
const contents = name => files['../../../docs/user/' + (name.endsWith('.txt') ? 'prompts/' : 'examples/') + name];
const control = 'min-h-10 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-600';

const bookExamples = ['paragraph', 'conversation', 'mixed'].flatMap(type => ['simple', 'complete'].map(size => [
  'book-' + type + '-' + size + '.json', type[0].toUpperCase() + type.slice(1) + ' · ' + size
]));
const tableExamples = [
  ['table-simple.csv', 'Simple vocabulary CSV'], ['table-complete.csv', 'Complete CSV with all example columns'],
  ['GUIDE_MAIN.csv', 'Source pack · MAIN'], ['GUIDE_SENTENCE.csv', 'Source pack · SENTENCE'],
  ...[1, 2, 3, 4, 5].map(n => ['GUIDE_EXP' + n + '.csv', 'Source pack · EXP' + n])
];

const TableInstructions = () => <div className="space-y-2">
  <p>Use <strong>Import CSV</strong> for one vocabulary file. Give a new deck a unique filename because a flat import saves under that name. For separate source files, use <strong>Source Manager → Load Full Pack (Auto)</strong> and select MAIN with any SENTENCE and EXP files. To load layers individually, load MAIN first.</p>
  <p>Use UTF-8 and keep the header line from the sample. <code>WORDS</code> is the English entry, <code>MEANING</code> its Indonesian gloss, and <code>EN</code>/<code>IDN</code> the sentence and its translation. Use a stable, unique <code>VOCAB_ID</code> and a unique positive <code>NO</code>. MAIN owns both. Other layers join by <code>VOCAB_ID</code> and never add new vocabulary rows.</p>
  <p>Leave unused columns blank. Quote fields that contain commas, quotation marks or line breaks. Double quotation marks inside a quoted field. If a layer reports missing or orphan rows, compare its IDs with MAIN.</p>
</div>;

const BookInstructions = () => <div className="space-y-2">
  <p>In <strong>Book Data → JSON Transfer</strong>, choose a UTF-8 JSON file, review the Workspace and destination, then select <strong>Import as new copy</strong>. Book assigns independent local identities. JSON files may be up to 16 MiB.</p>
  <p>A Workspace contains Cards. Paragraph Cards contain Sections, and Conversation Cards contain speaker Turns. Both contain Sentences. A Mixed Workspace can include both Card types. Store English in <code>text</code> and Indonesian in <code>meaning</code>. Keep parent IDs, Unit references and speaker identities aligned with the template.</p>
  <p>Use Portable Audio for scoped recordings, Package + Audio for preset transfer, and Listening ZIP for media players. Use <strong>Backup &amp; Restore</strong> for exact whole-library recovery.</p>
</div>;

export default function DataFormatGuide({ environment }) {
  const book = environment === 'book';
  const choices = book ? bookExamples : tableExamples;
  const items = [...choices, ...(book
    ? [['book-workspace.txt', 'AI prompt · Write a Workspace'], ['book-photo-conversation.txt', 'AI prompt · Conversation from photos']]
    : [['table-csv.txt', 'AI prompt · Create a vocabulary CSV']])];
  const [selected, setSelected] = useState(choices[0][0]);
  const [status, setStatus] = useState('');
  const value = contents(selected);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('Copied to clipboard.');
    } catch {
      setStatus('Clipboard unavailable. Select the preview text or download the file.');
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([value], { type: 'text/plain;charset=utf-8' }));
    triggerBrowserDownload(url, selected);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <details className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
    <summary className="cursor-pointer font-semibold">Data Format &amp; Templates</summary>
    <div className="mt-3 space-y-3">
      <p>{book ? 'For AI, download the example that matches your Workspace type and attach it with the prompt. Review transcripts and translations before importing.'
        : 'For AI, copy the CSV prompt, fill in your topic, and save the plain CSV output with a new filename.'}</p>
      <label className="block space-y-1 font-semibold">Example or AI prompt
        <select className={control + ' block w-full bg-white dark:bg-slate-900'} value={selected} onChange={event => {
          setSelected(event.target.value);
          setStatus('');
        }}>
          {items.map(([name, label]) => <option key={name} value={name}>{label}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={control} onClick={() => void copy()}>Copy text</button>
        <button type="button" className={control} onClick={download}>Download file</button>
      </div>
      {status && <p role="status">{status}</p>}
      <label className="block space-y-1 font-semibold">File preview
        <textarea readOnly value={value} rows={7} spellCheck={false}
          className="block w-full min-w-0 resize-y rounded-md border border-slate-300 bg-slate-50 p-2 font-mono text-xs font-normal dark:border-slate-600 dark:bg-slate-950" />
      </label>
      <div className="border-t border-slate-200 pt-3 dark:border-slate-700">
        {book ? <BookInstructions /> : <TableInstructions />}
      </div>
    </div>
  </details>;
}
