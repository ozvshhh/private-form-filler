'use client';
// 작업 상태 (DESIGN.md 10장). layout에 두어 / ↔ /work 이동에도 유지된다. 새로고침하면 사라진다.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { ApiError, RATE_MSG, postFile, postJson } from '../lib/client/api';
import { embeddingSims, nameSims, setEmbeddingPersistence } from '../lib/client/embeddings';
import { getImage, persistImage, putImage } from '../lib/client/images';
import { aiInput, fallbackExtract, newFieldId, normalizeFields, supplementFields, type RawField } from '../lib/fields/extract';
import { fillForm, loadPdfFont, loadPdfJs, parseForm } from '../lib/document';
import { hasDatePattern } from '../lib/text-fill';
import type { FillImage } from '../lib/hwpx/fill';
import { decide, eligibleKeys, type SimRow } from '../lib/match/recommend';
import { addToProfile, loadProfile, saveProfile } from '../lib/profile/ops';
import type { Candidate, FieldValue, FieldValueType, FileFormat, FormField, ParsedDoc, ProfileItem, WorkFile } from '../lib/types';

export const MAX_FILES_PER_UPLOAD = 5;
export const SUPPORTED_EXT = ['hwp', 'hwpx', 'docx', 'pdf'] as const;
export const EXTRACT_FAIL_MSG = 'AI 없이 기본 방식으로 칸을 찾았어요. 빠진 칸이 있을 수 있으니 확인해 주세요.';
export const MATCH_FAIL_MSG = 'AI 없이 이름이 같은 칸만 채웠어요.';
const PDF_FAIL_MSG = '이 파일은 PDF로 바꾸지 못했어요. 원본 양식으로 받아 주세요.';
const HWP_FAIL_MSG = "이 HWP 파일은 변환되지 않았어요. 한글에서 '다른 이름으로 저장' → HWPX 형식으로 저장한 뒤 다시 올려 주세요.";

// ── 상태 ─────────────────────────────────────────
interface State {
  files: WorkFile[];
  selectedFileId?: string;
  selectedFieldId?: string;
  demo: boolean;
  profile: ProfileItem[];
  profileLoaded: boolean;
  notice?: string;
}

type Decision = ReturnType<typeof decide>;

type Action =
  | { type: 'profile'; profile: ProfileItem[] }
  | { type: 'demo'; demo: boolean; profile: ProfileItem[] }
  | { type: 'addFiles'; files: WorkFile[] }
  | { type: 'patchFile'; id: string; patch: Partial<WorkFile> }
  | { type: 'removeFile'; id: string }
  | { type: 'patchField'; fileId: string; fieldId: string; patch: Partial<FormField> }
  | { type: 'decisions'; fileId: string; decisions: Record<string, Decision>; matchFailed?: string }
  | { type: 'select'; fileId?: string; fieldId?: string }
  | { type: 'notice'; notice?: string };

const initial: State = { files: [], demo: false, profile: [], profileLoaded: false };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'profile':
      return { ...s, profile: a.profile, profileLoaded: true };
    case 'demo':
      // 체험을 시작하면 작업 중이던 파일은 비운다
      return { ...s, demo: a.demo, profile: a.profile, profileLoaded: true, files: [], selectedFileId: undefined, selectedFieldId: undefined };
    case 'addFiles':
      return { ...s, files: [...s.files, ...a.files], selectedFileId: s.selectedFileId ?? a.files[0]?.id };
    case 'patchFile':
      return { ...s, files: s.files.map((f) => (f.id === a.id ? { ...f, ...a.patch } : f)) };
    case 'removeFile': {
      const files = s.files.filter((f) => f.id !== a.id);
      return { ...s, files, selectedFileId: s.selectedFileId === a.id ? files[0]?.id : s.selectedFileId };
    }
    case 'patchField':
      return {
        ...s,
        files: s.files.map((f) =>
          f.id !== a.fileId
            ? f
            : { ...f, downloaded: false, fields: f.fields.map((x) => (x.id === a.fieldId ? { ...x, ...a.patch } : x)) },
        ),
      };
    case 'decisions':
      return {
        ...s,
        files: s.files.map((f) => {
          if (f.id !== a.fileId) return f;
          let changed = false;
          const fields = f.fields.map((x) => {
            const d = a.decisions[x.id];
            // 사용자가 확정한 칸은 그대로 둔다
            if (!d || x.status === 'done') return x;
            changed = true;
            return { ...x, ...d };
          });
          return { ...f, fields, matchFailed: a.matchFailed, downloaded: changed ? false : f.downloaded };
        }),
      };
    case 'select':
      return { ...s, selectedFileId: a.fileId ?? s.selectedFileId, selectedFieldId: a.fieldId };
    case 'notice':
      return { ...s, notice: a.notice };
  }
}

// ── 순수 도우미 ──────────────────────────────────────
export function activeFields(f: WorkFile): FormField[] {
  return f.fields.filter((x) => !x.excluded);
}
export function unresolved(f: WorkFile): FormField[] {
  return activeFields(f).filter((x) => x.status === 'needs' || x.status === 'manual');
}
export function fileFormat(name: string): FileFormat | null {
  const ext = name.split('.').pop()?.toLowerCase();
  return ext === 'hwp' || ext === 'hwpx' || ext === 'docx' || ext === 'pdf' ? ext : null;
}

let fileSeq = 0;

async function fillPdf(file: WorkFile): Promise<Uint8Array> {
  const { fillPdfForm } = await import('../lib/pdf/form');
  return fillPdfForm(file.data!, file.pdfForm!, activeFields(file), loadFillImage, await loadPdfFont());
}

async function loadFillImage(id: string): Promise<FillImage | null> {
  const img = await getImage(id);
  if (!img) return null;
  return {
    bytes: new Uint8Array(await img.blob.arrayBuffer()),
    ext: img.blob.type === 'image/png' ? 'png' : 'jpg',
    width: img.width,
    height: img.height,
  };
}

// ── 컨텍스트 ─────────────────────────────────────────
interface Ctx extends State {
  addFiles: (files: File[]) => number;
  startDemo: () => Promise<void>;
  retry: (fileId: string) => Promise<void>;
  removeFile: (fileId: string) => void;
  select: (fileId?: string, fieldId?: string) => void;
  chooseCandidate: (fileId: string, fieldId: string, c: Candidate) => void;
  applyValue: (fileId: string, fieldId: string, value: FieldValue, saveToProfile: boolean) => Promise<void>;
  uploadImage: (file: Blob) => Promise<string>;
  setExcluded: (fileId: string, fieldId: string, excluded: boolean) => void;
  addField: (fileId: string, cellId: string, name: string, valueType: FieldValueType) => Promise<void>;
  download: (fileId: string) => Promise<void>;
  downloadPdf: (fileId: string) => Promise<void>;
  setNotice: (notice?: string) => void;
}

const WorkspaceContext = createContext<Ctx | null>(null);

export function useWorkspace(): Ctx {
  const c = useContext(WorkspaceContext);
  if (!c) throw new Error('WorkspaceProvider 없음');
  return c;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const ref = useRef(state);
  ref.current = state;

  useEffect(() => {
    dispatch({ type: 'profile', profile: loadProfile() });
  }, []);

  // 실제 프로필이면 localStorage에 저장 (체험 중에는 메모리만, D-36)
  const setProfile = useCallback((profile: ProfileItem[]) => {
    ref.current = { ...ref.current, profile };
    dispatch({ type: 'profile', profile });
    if (!ref.current.demo) saveProfile(profile);
  }, []);

  // ── 키 추천 ──
  const match = useCallback(async (fileId: string, only?: string[]) => {
    const file = ref.current.files.find((f) => f.id === fileId);
    if (!file) return;
    const profile = ref.current.profile;
    const targets = file.fields.filter((x) => x.status !== 'done' && !x.excluded && (!only || only.includes(x.id)));
    if (!targets.length) {
      if (file.matchFailed) dispatch({ type: 'decisions', fileId, decisions: {} });
      return;
    }
    let sims: Record<string, SimRow>;
    let matchFailed: string | undefined;
    const needsApi = targets.some((f) => eligibleKeys(f, profile).length > 0);
    try {
      sims = needsApi ? await embeddingSims(targets, profile) : nameSims(targets, profile);
    } catch (e) {
      sims = nameSims(targets, profile);
      matchFailed = e instanceof ApiError && e.kind === 'rate' ? `${RATE_MSG} ${MATCH_FAIL_MSG}` : MATCH_FAIL_MSG;
    }
    const decisions: Record<string, Decision> = {};
    for (const f of targets) decisions[f.id] = decide(f, profile, sims[f.id] || {});
    dispatch({ type: 'decisions', fileId, decisions, matchFailed: only ? file.matchFailed : matchFailed });
  }, []);

  const rematchAll = useCallback(async () => {
    const ids = ref.current.files.filter((f) => f.stage === 'ready').map((f) => f.id);
    await Promise.all(ids.map((id) => match(id)));
  }, [match]);

  // ── 칸 추출 ──
  const extract = useCallback(async (fileId: string) => {
    const file = ref.current.files.find((f) => f.id === fileId);
    if (!file?.doc) return;
    const doc = file.doc;
    let fields: FormField[];
    let extractFailed: string | undefined;
    try {
      const res = await postJson<{ fields: RawField[] }>('/api/ai/extract-fields', { cells: aiInput(doc) }, 20_000);
      fields = normalizeFields(doc, res.fields || []);
      if (!fields.length) throw new ApiError('server');
    } catch (e) {
      fields = normalizeFields(doc, fallbackExtract(doc));
      extractFailed = e instanceof ApiError && e.kind === 'rate' ? `${RATE_MSG} ${EXTRACT_FAIL_MSG}` : EXTRACT_FAIL_MSG;
    }
    fields = supplementFields(doc, fields);
    // 다시 시도: 사용자가 확정한 칸과 직접 추가한 칸은 유지하고 나머지만 바꾼다 (SRS 6-8)
    const current = ref.current.files.find((f) => f.id === fileId);
    const keep = (current?.fields || []).filter((x) => x.status === 'done' || x.userAdded);
    const sig = (x: FormField) => `${x.target.id}|${x.target.labelText || ''}|${x.target.kind}`;
    const kept = new Set(keep.map(sig));
    const merged = [...keep, ...fields.filter((x) => !kept.has(sig(x)))];
    // 문서 순서로 정렬
    const order = new Map(aiInput(doc).map((c, i) => [c.id, i]));
    merged.sort((a, b) => (order.get(a.target.id) ?? 1e9) - (order.get(b.target.id) ?? 1e9));
    dispatch({ type: 'patchFile', id: fileId, patch: { fields: merged, extractFailed, stage: 'matching' } });
    ref.current = {
      ...ref.current,
      files: ref.current.files.map((f) => (f.id === fileId ? { ...f, fields: merged, extractFailed } : f)),
    };
  }, []);

  // ── DOCX의 PDF로 받기 준비 (ADR 003 4장): 위치 표시를 넣은 빈 DOCX → 서버 PDF 변환 → 좌표 찾기 ──
  const preparePdf = useCallback(async (fileId: string) => {
    const file = ref.current.files.find((f) => f.id === fileId);
    if (!file?.data || file.format !== 'docx') return;
    const fields = activeFields(file);
    const set = (pdf: WorkFile['pdf']) => {
      ref.current = { ...ref.current, files: ref.current.files.map((f) => (f.id === fileId ? { ...f, pdf } : f)) };
      dispatch({ type: 'patchFile', id: fileId, patch: { pdf } });
    };
    set({ status: 'pending', fieldIds: fields.map((f) => f.id) });
    try {
      // 값은 넣지 않는다: 칸 자리 표시만 넣은 빈 양식
      const { makeMarkedDocx } = await import('../lib/docx/markers');
      const { locateMarks } = await import('../lib/pdf/docx-pdf');
      const marked = await makeMarkedDocx(file.data, fields.map((f) => ({ ...f, value: undefined })));
      const bytes = await postFile('/api/docx/to-pdf', new Blob([marked.bytes as BlobPart]), 'form.docx', 40_000);
      const positions = await locateMarks(await loadPdfJs(), new Uint8Array(bytes));
      set({ status: 'ready', bytes, marks: marked.marks, positions, fieldIds: fields.map((f) => f.id) });
    } catch (e) {
      set({ status: 'error', error: e instanceof ApiError && e.kind === 'rate' ? RATE_MSG : PDF_FAIL_MSG, fieldIds: [] });
    }
  }, []);

  // ── 파일 처리: 변환 → 읽기 → 칸 추출 → 키 추천 ──
  const processFile = useCallback(
    async (id: string, source: Blob, format: FileFormat) => {
      const patch = (p: Partial<WorkFile>) => {
        dispatch({ type: 'patchFile', id, patch: p });
        ref.current = { ...ref.current, files: ref.current.files.map((f) => (f.id === id ? { ...f, ...p } : f)) };
      };
      let data: ArrayBuffer;
      if (format === 'hwp') {
        patch({ stage: 'converting' });
        try {
          data = await postFile('/api/hwp/convert', source, 'form.hwp', 40_000);
        } catch (e) {
          patch({ stage: 'error', error: e instanceof ApiError && e.kind === 'rate' ? RATE_MSG : HWP_FAIL_MSG });
          return;
        }
      } else {
        data = await source.arrayBuffer();
      }
      if (format === 'pdf') {
        patch({ stage: 'reading' });
        try {
          const { parsePdfForm, pdfFields } = await import('../lib/pdf/form');
          const model = await parsePdfForm(await loadPdfJs(), new Uint8Array(data));
          if (!model.widgets.length) {
            patch({ stage: 'error', error: '입력 칸(필드)이 없는 PDF는 아직 지원하지 않아요. 입력 필드가 있는 PDF나 HWP·HWPX·DOCX로 올려 주세요.' });
            return;
          }
          // PDF는 입력 필드가 곧 칸이다. AI 칸 추출을 부르지 않는다
          const cells: ParsedDoc['cells'] = {};
          for (const w of model.widgets) {
            cells[w.id] = { id: w.id, row: 0, col: 0, rowSpan: 1, colSpan: 1, width: 0, height: 0, paragraphs: [], text: '' };
          }
          const fields = pdfFields(model);
          patch({ data, pdfForm: model, doc: { sections: [], cells, paragraphs: {}, tables: {} }, fields, stage: 'matching' });
        } catch {
          patch({ stage: 'error', error: '이 PDF를 읽지 못했어요. 다른 프로그램에서 다시 저장해 올려 주세요.' });
          return;
        }
        await match(id);
        patch({ stage: 'ready' });
        return;
      }
      patch({ stage: 'reading' });
      try {
        const doc = await parseForm(format === 'docx' ? 'docx' : 'hwpx', data);
        patch({ data, doc, stage: 'extracting' });
      } catch {
        patch({
          stage: 'error',
          error: format === 'docx' ? '이 DOCX 파일을 읽지 못했어요. Word에서 다시 저장해 올려 주세요.' : '이 파일을 읽지 못했어요. 한글에서 HWPX로 다시 저장해 올려 주세요.',
        });
        return;
      }
      await extract(id);
      await match(id);
      patch({ stage: 'ready' });
      // DOCX는 값을 넣기 전에 빈 양식을 PDF로 바꿔 둔다 (SRS 4-1)
      if (format === 'docx') void preparePdf(id);
    },
    [extract, match, preparePdf],
  );

  const addFiles = useCallback(
    (files: File[]) => {
      const accepted: { wf: WorkFile; file: File; format: FileFormat }[] = [];
      const rejected: string[] = [];
      for (const file of files) {
        const format = fileFormat(file.name);
        if (!format) {
          rejected.push(file.name);
          continue;
        }
        if (accepted.length >= MAX_FILES_PER_UPLOAD) continue;
        fileSeq += 1;
        accepted.push({
          wf: { id: `file${Date.now().toString(36)}${fileSeq}`, name: file.name, format, stage: 'reading', fields: [], downloaded: false },
          file,
          format,
        });
      }
      const notes: string[] = [];
      if (rejected.length) notes.push(`지원하지 않는 형식이라 처리하지 않았어요: ${rejected.join(', ')} (HWP·HWPX·DOCX·PDF만 올릴 수 있어요)`);
      if (files.length - rejected.length > MAX_FILES_PER_UPLOAD) notes.push(`한 번에 ${MAX_FILES_PER_UPLOAD}개까지 올릴 수 있어요. 앞의 ${MAX_FILES_PER_UPLOAD}개만 올렸어요.`);
      dispatch({ type: 'notice', notice: notes.join(' ') || undefined });
      if (!accepted.length) return 0;
      ref.current = { ...ref.current, files: [...ref.current.files, ...accepted.map((a) => a.wf)] };
      dispatch({ type: 'addFiles', files: accepted.map((a) => a.wf) });
      if (!ref.current.selectedFileId) dispatch({ type: 'select', fileId: accepted[0].wf.id });
      for (const a of accepted) void processFile(a.wf.id, a.file, a.format);
      return accepted.length;
    },
    [processFile],
  );

  // ── 체험하기 (SRS 6-9) ──
  const startDemo = useCallback(async () => {
    const res = await fetch('/demo/profile.json');
    const data = (await res.json()) as {
      files: string[];
      profile: { key: string; type: 'text' | 'image'; values: { id: string; text?: string; image?: string }[] }[];
    };
    setEmbeddingPersistence(false);
    const profile: ProfileItem[] = [];
    for (const p of data.profile) {
      const values = [];
      for (const v of p.values) {
        if (p.type === 'image' && v.image) {
          const blob = await (await fetch(v.image)).blob();
          const img = await putImage(blob, false, `demo-${v.id}`);
          values.push({ id: v.id, imageId: img.id });
        } else values.push({ id: v.id, text: v.text });
      }
      profile.push({ key: p.key, type: p.type, values, updatedAt: new Date().toISOString() });
    }
    ref.current = { ...ref.current, demo: true, profile, files: [], selectedFileId: undefined };
    dispatch({ type: 'demo', demo: true, profile });
    const files: File[] = [];
    const names: Record<string, string> = {
      '02_program_application.hwpx': '02_프로그램지원신청서.hwpx',
      '03_result_report.hwpx': '03_결과보고서.hwpx',
      '06_privacy_consent.hwpx': '06_개인정보동의서.hwpx',
    };
    for (const url of data.files) {
      const blob = await (await fetch(url)).blob();
      const base = url.split('/').pop()!;
      files.push(new File([blob], names[base] || base));
    }
    addFiles(files);
  }, [addFiles]);

  const retry = useCallback(
    async (fileId: string) => {
      const file = ref.current.files.find((f) => f.id === fileId);
      if (!file) return;
      if (file.extractFailed) {
        dispatch({ type: 'patchFile', id: fileId, patch: { stage: 'extracting' } });
        await extract(fileId);
      }
      await match(fileId);
      dispatch({ type: 'patchFile', id: fileId, patch: { stage: 'ready' } });
    },
    [extract, match],
  );

  const removeFile = useCallback((fileId: string) => {
    ref.current = { ...ref.current, files: ref.current.files.filter((f) => f.id !== fileId) };
    dispatch({ type: 'removeFile', id: fileId });
  }, []);

  const select = useCallback((fileId?: string, fieldId?: string) => dispatch({ type: 'select', fileId, fieldId }), []);

  const patchField = useCallback((fileId: string, fieldId: string, patch: Partial<FormField>) => {
    ref.current = {
      ...ref.current,
      files: ref.current.files.map((f) =>
        f.id !== fileId ? f : { ...f, downloaded: false, fields: f.fields.map((x) => (x.id === fieldId ? { ...x, ...patch } : x)) },
      ),
    };
    dispatch({ type: 'patchField', fileId, fieldId, patch });
  }, []);

  // 후보 목록에서 고르기: 새 키를 만들지 않는다 (D-25)
  const chooseCandidate = useCallback(
    (fileId: string, fieldId: string, c: Candidate) => {
      patchField(fileId, fieldId, {
        status: 'done',
        value: c.imageId ? { imageId: c.imageId } : { text: c.text },
        source: { key: c.key, valueId: c.valueId },
      });
    },
    [patchField],
  );

  const uploadImage = useCallback(async (file: Blob) => {
    const img = await putImage(file, false);
    return img.id;
  }, []);

  // 직접 입력 → 완료, "내 정보에 저장"이면 프로필에 넣고 다른 칸·파일에 반영 (SRS 6-5)
  const applyValue = useCallback(
    async (fileId: string, fieldId: string, value: FieldValue, saveToProfile: boolean) => {
      const field = ref.current.files.find((f) => f.id === fileId)?.fields.find((x) => x.id === fieldId);
      if (!field) return;
      let source = field.source;
      const savable = field.valueType === 'text' || field.valueType === 'image';
      const hasValue = field.valueType === 'image' ? !!value.imageId : !!value.text?.trim();
      if (saveToProfile && savable && hasValue) {
        const type = field.valueType === 'image' ? 'image' : 'text';
        const r = addToProfile(ref.current.profile, {
          fieldName: field.name,
          suggestKey: field.suggestKey,
          type,
          text: value.text,
          imageId: value.imageId,
        });
        source = { key: r.key, valueId: r.valueId };
        if (r.profile !== ref.current.profile) {
          if (type === 'image' && value.imageId && !ref.current.demo) await persistImage(value.imageId);
          setProfile(r.profile);
          patchField(fileId, fieldId, { status: 'done', value, source });
          void rematchAll();
          return;
        }
      }
      patchField(fileId, fieldId, { status: 'done', value, source });
    },
    [patchField, rematchAll, setProfile],
  );

  const setExcluded = useCallback(
    (fileId: string, fieldId: string, excluded: boolean) => {
      patchField(fileId, fieldId, { excluded });
      if (ref.current.selectedFieldId === fieldId && excluded) dispatch({ type: 'select', fieldId: undefined });
    },
    [patchField],
  );

  // 문서 보기에서 셀을 칸으로 추가 (D-24): 항상 셀 전체
  const addField = useCallback(
    async (fileId: string, cellId: string, name: string, valueType: FieldValueType) => {
      const file = ref.current.files.find((f) => f.id === fileId);
      if (!file?.doc) return;
      const field: FormField = {
        id: newFieldId(),
        name: name.trim() || '새 칸',
        valueType,
        target: { kind: 'cell', id: cellId },
        status: 'manual',
        candidates: [],
        userAdded: true,
      };
      const order = new Map(aiInput(file.doc).map((c, i) => [c.id, i]));
      const fields = [...file.fields, field].sort((a, b) => (order.get(a.target.id) ?? 1e9) - (order.get(b.target.id) ?? 1e9));
      ref.current = { ...ref.current, files: ref.current.files.map((f) => (f.id === fileId ? { ...f, fields, downloaded: false } : f)) };
      dispatch({ type: 'patchFile', id: fileId, patch: { fields, downloaded: false } });
      dispatch({ type: 'select', fileId, fieldId: field.id });
      await match(fileId, [field.id]);
    },
    [match],
  );

  const triggerDownload = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const downloadPdf = useCallback(
    async (fileId: string) => {
      let file = ref.current.files.find((f) => f.id === fileId);
      if (!file?.data) return;
      if (file.format === 'pdf') {
        // PDF 양식은 원본으로 받기와 같다
        const bytes = await fillPdf(file);
        triggerDownload(new Blob([bytes as BlobPart], { type: 'application/pdf' }), file.name);
        dispatch({ type: 'patchFile', id: fileId, patch: { downloaded: true } });
        return;
      }
      if (file.format !== 'docx') {
        // HWP·HWPX: 채운 HWPX를 브라우저에서 쪽마다 그려 PDF로
        const filled = await fillForm('hwpx', file.data, activeFields(file), loadFillImage);
        const { hwpxToPdf } = await import('../lib/pdf/hwpx-pdf');
        let bytes: Uint8Array;
        try {
          bytes = await hwpxToPdf(filled.bytes);
        } catch {
          throw new Error('PDF를 만들지 못했어요. 원본 양식으로 받아 주세요.');
        }
        triggerDownload(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${file.name.replace(/\.(hwpx|hwp)$/i, '')}.pdf`);
        dispatch({ type: 'patchFile', id: fileId, patch: { downloaded: true } });
        return;
      }
      const active = activeFields(file);
      // 표시를 넣은 뒤 추가·되살린 칸이 있으면 다시 준비한다 (보내는 것은 여전히 빈 양식)
      if (!file.pdf || file.pdf.status !== 'ready' || active.some((f) => !file!.pdf!.fieldIds.includes(f.id))) {
        await preparePdf(fileId);
        file = ref.current.files.find((f) => f.id === fileId);
      }
      const prep = file?.pdf;
      if (!file || !prep || prep.status !== 'ready' || !prep.bytes || !prep.marks || !prep.positions) {
        throw new Error(prep?.error || PDF_FAIL_MSG);
      }
      const doc = file.doc;
      const { fillDocxPdf } = await import('../lib/pdf/docx-pdf');
      const bytes = await fillDocxPdf(prep.bytes, prep.marks, prep.positions, activeFields(file), loadFillImage, await loadPdfFont(), (f) => {
        const t = doc?.cells[f.target.id]?.text ?? doc?.paragraphs[f.target.id]?.text ?? '';
        return hasDatePattern(t) ? /년/.test(t) : true;
      });
      triggerDownload(new Blob([bytes as BlobPart], { type: 'application/pdf' }), `${file.name.replace(/\.docx$/i, '')}.pdf`);
      dispatch({ type: 'patchFile', id: fileId, patch: { downloaded: true } });
    },
    [preparePdf],
  );

  const download = useCallback(async (fileId: string) => {
    const file = ref.current.files.find((f) => f.id === fileId);
    if (!file?.data) return;
    if (file.format === 'pdf') {
      const bytes = await fillPdf(file);
      triggerDownload(new Blob([bytes as BlobPart], { type: 'application/pdf' }), file.name.replace(/\.pdf$/i, '') + '.pdf');
      dispatch({ type: 'patchFile', id: fileId, patch: { downloaded: true } });
      return;
    }
    const out = await fillForm(file.format === 'docx' ? 'docx' : 'hwpx', file.data, activeFields(file), loadFillImage);
    const blob = new Blob([out.bytes as BlobPart], { type: out.mime });
    triggerDownload(blob, `${file.name.replace(/\.(hwpx|hwp|docx)$/i, '')}.${out.ext}`);
    dispatch({ type: 'patchFile', id: fileId, patch: { downloaded: true } });
  }, []);

  const setNotice = useCallback((notice?: string) => dispatch({ type: 'notice', notice }), []);

  const value = useMemo<Ctx>(
    () => ({
      ...state,
      addFiles,
      startDemo,
      retry,
      removeFile,
      select,
      chooseCandidate,
      applyValue,
      uploadImage,
      setExcluded,
      addField,
      download,
      downloadPdf,
      setNotice,
    }),
    [state, addFiles, startDemo, retry, removeFile, select, chooseCandidate, applyValue, uploadImage, setExcluded, addField, download, downloadPdf, setNotice],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}
