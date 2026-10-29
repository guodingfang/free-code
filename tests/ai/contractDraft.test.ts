import { describe, expect, it } from 'vitest';
import type { ApiContract, ContractField } from '../../packages/types/src/index';
import {
  applyContractNotes,
  buildContractContext,
  collectContractPaths,
  formatContractNotesPreview,
  normalizeContractNotes,
  parseContractNotes,
  resolveContractPath,
} from '../../packages/ai/src/drafts/contractDraft';

const RESPONSE_DATA: ContractField[] = [
  {
    name: 'list',
    type: 'array',
    origin: 'sample',
    items: {
      name: 'item',
      type: 'object',
      origin: 'sample',
      properties: [
        { name: 'deviceName', type: 'string', origin: 'sample' },
        { name: 'status', type: 'string', origin: 'sample', description: '设备状态' },
        {
          name: 'ext',
          type: 'object',
          origin: 'sample',
          properties: [{ name: 'region', type: 'string', origin: 'sample' }],
        },
      ],
    },
  },
  { name: 'total', type: 'integer', origin: 'sample' },
];

const CONTRACT: ApiContract = { responseData: RESPONSE_DATA, pagination: { listField: 'list', totalField: 'total' } };

describe('collectContractPaths / resolveContractPath', () => {
  it('lists nested paths with array markers', () => {
    expect(collectContractPaths(RESPONSE_DATA).map((entry) => entry.path)).toEqual([
      'list',
      'list[].deviceName',
      'list[].status',
      'list[].ext',
      'list[].ext.region',
      'total',
    ]);
  });

  it('resolves nested paths and rejects malformed ones', () => {
    expect(resolveContractPath(RESPONSE_DATA, 'list[].ext.region')?.name).toBe('region');
    expect(resolveContractPath(RESPONSE_DATA, 'total')?.type).toBe('integer');
    expect(resolveContractPath(RESPONSE_DATA, 'list.deviceName')).toBeNull();
    expect(resolveContractPath(RESPONSE_DATA, 'list[].deviceName.extra')).toBeNull();
    expect(resolveContractPath(RESPONSE_DATA, 'ghost')).toBeNull();
  });
});

describe('normalizeContractNotes', () => {
  it('keeps new descriptions, skips unknown paths and existing descriptions', () => {
    const parsed = normalizeContractNotes(
      {
        notes: [
          { path: 'list[].deviceName', description: '设备名称', enum: ['a', { deep: 1 }] },
          { path: 'list[].status', description: '状态（已有）' },
          { path: 'ghost', description: '不存在' },
          { path: 'list[].deviceName', description: '重复' },
          { path: 'total', description: '  总条数  ' },
        ],
      },
      CONTRACT,
    );

    const draft = parsed.value as any;
    expect(draft.notes).toEqual([
      { path: 'list[].deviceName', description: '设备名称', enum: ['a'] },
      { path: 'total', description: '总条数' },
    ]);
    expect(parsed.warnings?.join('；')).toContain('不存在的字段路径');
    expect(parsed.warnings?.join('；')).toContain('已有描述或重复');
  });

  it('accepts pagination only when the contract has none and fields exist', () => {
    const contract: ApiContract = { responseData: RESPONSE_DATA };
    const parsed = normalizeContractNotes(
      { notes: [{ path: 'total', description: '总条数' }], pagination: { listField: 'list', totalField: 'total' } },
      contract,
    );
    expect((parsed.value as any).pagination).toEqual({ listField: 'list', totalField: 'total' });

    const invalid = normalizeContractNotes(
      { notes: [{ path: 'total', description: '总条数' }], pagination: { listField: 'ghost' } },
      contract,
    );
    expect((invalid.value as any).pagination).toBeUndefined();
  });

  it('rejects output without usable notes', () => {
    expect(normalizeContractNotes({ notes: [] }, CONTRACT).error).toContain('notes');
    expect(
      normalizeContractNotes({ notes: [{ path: 'list[].status', description: '已有' }] }, CONTRACT).error,
    ).toContain('可补充的字段描述');
    expect(normalizeContractNotes('text', CONTRACT).error).toContain('JSON');
  });
});

describe('parseContractNotes', () => {
  it('prefers the structured schema and falls back to fenced JSON', () => {
    const structured = parseContractNotes(
      {
        content: '{"notes":[{"path":"total","description":"正文"}]}',
        result: { schema: { notes: [{ path: 'list[].deviceName', description: '设备名称' }] } },
      } as any,
      CONTRACT,
    );
    expect((structured.value as any).notes[0].path).toBe('list[].deviceName');

    const fenced = parseContractNotes(
      { content: '说明\n```json\n{"notes":[{"path":"total","description":"总条数"}]}\n```', result: {} } as any,
      CONTRACT,
    );
    expect((fenced.value as any).notes[0].description).toBe('总条数');
  });

  it('does not fabricate notes from plain text', () => {
    const parsed = parseContractNotes({ content: '补一下字段名', result: {} } as any, CONTRACT);
    expect(parsed.value).toBeNull();
    expect(parsed.error).toContain('JSON');
  });
});

describe('applyContractNotes', () => {
  it('fills only empty descriptions and enums without mutating the source', () => {
    const result = applyContractNotes(CONTRACT, {
      notes: [
        { path: 'list', description: '设备列表' },
        { path: 'list[].deviceName', description: '设备名称', enum: ['a', 'b'] },
        { path: 'list[].status', description: '被覆盖' },
        { path: 'total', description: '总条数' },
      ],
    });

    expect(result.applied).toBe(3);
    const data = result.contract!.responseData!;
    expect(data.find((field) => field.name === 'list')?.description).toBe('设备列表');
    expect(data.find((field) => field.name === 'total')?.description).toBe('总条数');
    const item = data.find((field) => field.name === 'list')?.items?.properties || [];
    expect(item.find((field) => field.name === 'deviceName')).toMatchObject({
      description: '设备名称',
      enum: ['a', 'b'],
    });
    expect(item.find((field) => field.name === 'status')?.description).toBe('设备状态');
    expect(result.contract?.updatedAt).toBeTruthy();
    expect(CONTRACT.responseData?.[1].description).toBeUndefined();
  });

  it('adds pagination when missing and reports no-op results', () => {
    const contract: ApiContract = { responseData: RESPONSE_DATA };
    const added = applyContractNotes(contract, { notes: [], pagination: { listField: 'list', totalField: 'total' } });
    expect(added.applied).toBe(1);
    expect(added.contract?.pagination).toEqual({ listField: 'list', totalField: 'total' });

    const empty = applyContractNotes(CONTRACT, { notes: [{ path: 'list[].status', description: '已有' }] });
    expect(empty.applied).toBe(0);
    expect(empty.contract).toBe(CONTRACT);
    expect(applyContractNotes(null, { notes: [{ path: 'total', description: '总条数' }] }).applied).toBe(0);
  });
});

describe('formatContractNotesPreview', () => {
  it('lists paths, pagination and the explanation', () => {
    const preview = formatContractNotesPreview({
      explanation: '按样例补全',
      notes: [{ path: 'total', description: '总条数' }],
      pagination: { listField: 'list', totalField: 'total' },
    });
    expect(preview).toBe('按样例补全\n\ntotal → 总条数\n分页：list / total');
    expect(formatContractNotesPreview(null)).toBe('没有可补充的字段');
  });
});

describe('buildContractContext', () => {
  it('projects API info, paths and a clipped sample', () => {
    const context = buildContractContext({
      pageName: '设备列表',
      api: { name: '设备分页', method: 'POST', url: '/device/page', description: '查询设备' },
      contract: CONTRACT,
      sample: { list: [{ deviceName: 'A' }], total: 1, big: 'x'.repeat(5000) },
    });

    expect(context.pageName).toBe('设备列表');
    expect((context.api as any).name).toBe('设备分页');
    expect((context.paths as any[]).map((entry) => entry.path)).toContain('list[].deviceName');
    expect((context.pagination as any).listField).toBe('list');
    expect((context.sample as string).endsWith('…')).toBe(true);
    expect(context.contractSchema).toBeTruthy();
  });

  it('omits the sample when absent and marks array responses', () => {
    const context = buildContractContext({ contract: { responseData: RESPONSE_DATA, responseIsArray: true } });
    expect(context.sample).toBeUndefined();
    expect(context.responseIsArray).toBe(true);
  });
});
