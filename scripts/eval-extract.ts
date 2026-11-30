// 칸 추출 평가 (docs/demo-scenario.md 3장, D-34)
// 사용: npx tsx scripts/eval-extract.ts [--fallback] [--model solar-pro4] [--verbose]
// .env.local의 UPSTAGE_API_KEY를 쓴다. 빈 양식 구조만 보낸다.
import './lib/node-dom';
import { readFileSync, existsSync } from 'fs';
import path from 'path';
import { parseHwpx } from '../app/lib/hwpx/model';
import { parseDocx } from '../app/lib/docx/model';
import { aiInput, fallbackExtract, normalizeFields, normalizeKey, supplementFields } from '../app/lib/fields/extract';
import { EXTRACT_SYSTEM, buildExtractUser, parseExtractResponse } from '../app/lib/server/extract-prompt';
import type { FormField } from '../app/lib/types';

const root = path.resolve(__dirname, '..');
for (const f of ['.env.local', '.env']) {
  const p = path.join(root, f);
  if (!existsSync(p)) continue;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const args = process.argv.slice(2);
const useFallback = args.includes('--fallback');
const verbose = args.includes('--verbose');
const mi = args.indexOf('--model');
if (mi >= 0) process.env.UPSTAGE_EXTRACT_MODEL = args[mi + 1];

interface Expected {
  file: string;
  fields: { name: string; valueType: string; optional?: boolean }[];
  notFields?: string[];
}

function same(a: string, b: string) {
  const x = normalizeKey(a);
  const y = normalizeKey(b);
  return x === y || (x.length >= 2 && y.length >= 2 && (x.includes(y) || y.includes(x)));
}

async function main() {
  const { chat } = await import('../app/lib/server/upstage');
  const exp: { forms: Expected[] } = JSON.parse(readFileSync(path.join(root, 'data/eval/expected-fields.json'), 'utf8'));
  let totalReq = 0;
  let totalFound = 0;
  let typeOk = 0;
  let typeAll = 0;
  for (const form of exp.forms) {
    const t0 = Date.now();
    const raw = readFileSync(path.join(root, form.file));
    const doc = form.file.endsWith('.docx') ? await parseDocx(raw) : await parseHwpx(raw);
    let fields: FormField[];
    if (useFallback) fields = normalizeFields(doc, fallbackExtract(doc));
    else {
      const text = await chat(
        [
          { role: 'system', content: EXTRACT_SYSTEM },
          { role: 'user', content: buildExtractUser(aiInput(doc)) },
        ],
        60_000,
      );
      fields = normalizeFields(doc, parseExtractResponse(text) as never);
    }
    fields = supplementFields(doc, fields);
    const ms = Date.now() - t0;
    const required = form.fields.filter((f) => !f.optional);
    const used = new Set<string>();
    const missed: string[] = [];
    for (const e of form.fields) {
      const hit = fields.find((f) => !used.has(f.id) && same(f.name, e.name));
      if (hit) {
        used.add(hit.id);
        typeAll++;
        if (hit.valueType === e.valueType) typeOk++;
        else if (verbose) console.log(`   타입 다름: ${e.name} 정답=${e.valueType} 결과=${hit.valueType}`);
        if (!e.optional) totalFound++;
      } else if (!e.optional) missed.push(e.name);
    }
    totalReq += required.length;
    const extra = fields.filter((f) => !used.has(f.id));
    const wrong = extra.filter((f) => (form.notFields || []).some((n) => same(n, f.name)));
    console.log(
      `\n${path.basename(form.file)}  ${ms}ms  찾음 ${required.length - missed.length}/${required.length}  추가 ${extra.length}개 (notFields ${wrong.length})`,
    );
    if (missed.length) console.log(`   못 찾음: ${missed.join(', ')}`);
    if (extra.length) console.log(`   정답에 없음: ${extra.map((f) => f.name).join(', ')}`);
    if (verbose) for (const f of fields) console.log(`   - ${f.name} [${f.valueType}] ${f.target.kind} ${f.target.id} ${f.target.labelText ?? ''}`);
  }
  console.log(`\n재현율 ${((totalFound / totalReq) * 100).toFixed(1)}% (${totalFound}/${totalReq}), 값 종류 정확도 ${((typeOk / typeAll) * 100).toFixed(1)}%`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
