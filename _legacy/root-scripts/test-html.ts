import { extractFieldsFromText } from './app/lib/extract-fields.ts';
const { HwpxReader } = await import('hwp-convert');
const fs = await import('fs');

const buf = fs.readFileSync('/Users/dlgkdms4660/DEV/sw_ai_competition/private-form-filler/data/answer/01_출장신청서_SUMTECH.hwpx');
const reader = new HwpxReader();
await reader.loadFromArrayBuffer(new Uint8Array(buf).buffer);

const text = await reader.extractText();
const html = await reader.extractHtml();

console.log('TEXT_LEN:', text.length);
console.log('HTML_LEN:', html.length);
console.log('HTML_HEAD:');
console.log(html.substring(0, 600));
console.log('---');
console.log('FIELDS:', extractFieldsFromText(text).map(f => f.name).slice(0, 15));
