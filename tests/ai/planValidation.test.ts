import { describe, expect, it } from 'vitest';
import type { AiChatValidation } from '../../packages/ai/src/types';
import type { AiStreamDone, AiStreamDoneResult } from '../../packages/ai/src/stream/types';
import type { PageValidationResult } from '../../packages/ai/src/plan/types';
import { mergeBackendValidation } from '../../packages/ai/src/plan/validation';

function localValidation(overrides: Partial<AiChatValidation> = {}): AiChatValidation {
  return { ok: true, errors: [], warnings: [], ...overrides };
}

function doneOf(validation: PageValidationResult | undefined, extra: Partial<AiStreamDoneResult> = {}): AiStreamDone {
  return {
    conversationId: 'c1',
    messageId: 'm1',
    finishReason: 'stop',
    content: '',
    truncated: false,
    result: {
      type: 'full',
      parseOk: true,
      validated: validation?.validated ?? false,
      ...(validation ? { validation } : {}),
      ...extra,
    },
  };
}

describe('mergeBackendValidation', () => {
  it('没有后端校验结果时原样返回本地结果', () => {
    const local = localValidation();
    expect(mergeBackendValidation(local, doneOf(undefined))).toBe(local);
  });

  it('后端 errors 会让校验失败，并保留问题 code', () => {
    const merged = mergeBackendValidation(
      localValidation(),
      doneOf({
        validated: false,
        errors: [{ code: 'MISSING_RESOURCE', message: '缺少数据源', elementId: 'el-1' }],
        warnings: [],
      }),
    );
    expect(merged.ok).toBe(false);
    expect(merged.errors).toHaveLength(1);
    expect(merged.errors[0]).toMatchObject({ level: 'error', code: 'MISSING_RESOURCE', elementId: 'el-1' });
  });

  it('只有 warnings 时仍允许应用', () => {
    const merged = mergeBackendValidation(
      localValidation(),
      doneOf({
        validated: true,
        errors: [],
        warnings: [{ code: 'CATALOG_MISS', message: '组件无契约' }],
      }),
    );
    expect(merged.ok).toBe(true);
    expect(merged.warnings).toHaveLength(1);
    expect(merged.warnings[0].code).toBe('CATALOG_MISS');
  });

  it('本地校验失败时后端通过也不能翻案', () => {
    const merged = mergeBackendValidation(
      localValidation({ ok: false }),
      doneOf({ validated: true, errors: [], warnings: [] }),
    );
    expect(merged.ok).toBe(false);
  });

  it('validated=false 视为失败，即使没有 errors', () => {
    const merged = mergeBackendValidation(localValidation(), doneOf({ validated: false, errors: [], warnings: [] }));
    expect(merged.ok).toBe(false);
  });

  it('repairRounds > 0 时补一条自动修复提示，排在最前', () => {
    const merged = mergeBackendValidation(
      localValidation(),
      doneOf({ validated: true, errors: [], warnings: [] }, { repairRounds: 2 }),
    );
    expect(merged.warnings[0].code).toBe('auto_repaired');
    expect(merged.warnings[0].message).toContain('2');
  });

  it('两端重复报同一个问题只保留一条', () => {
    const local = localValidation({
      errors: [{ level: 'error', code: 'UNKNOWN_COMPONENT', message: '未知组件', elementId: 'el-2' }],
      ok: false,
    });
    const merged = mergeBackendValidation(
      local,
      doneOf({
        validated: false,
        errors: [{ code: 'UNKNOWN_COMPONENT', message: '未知组件', elementId: 'el-2' }],
        warnings: [],
      }),
    );
    expect(merged.errors).toHaveLength(1);
  });

  it('catalogCoverage 透传到合并结果', () => {
    const merged = mergeBackendValidation(
      localValidation(),
      doneOf({ validated: true, errors: [], warnings: [], catalogCoverage: 'medium' }),
    );
    expect(merged.catalogCoverage).toBe('medium');
  });

  it('structuredWarnings 没有后端校验结果时也进入警告列表，且不影响可应用', () => {
    const merged = mergeBackendValidation(
      localValidation(),
      doneOf(undefined, {
        structuredWarnings: [
          {
            code: 'DICT_REF_REMOVED',
            severity: 'warning',
            target: 'dicts',
            action: 'review',
            message: '已移除 2 个未定义字典引用',
          },
        ],
      }),
    );
    expect(merged.ok).toBe(true);
    expect(merged.warnings).toEqual([
      { level: 'warning', code: 'DICT_REF_REMOVED', message: '已移除 2 个未定义字典引用' },
    ]);
  });

  it('structuredWarnings 与后端 warnings 合并去重', () => {
    const merged = mergeBackendValidation(
      localValidation(),
      doneOf(
        { validated: true, errors: [], warnings: [{ code: 'DICT_REF_REMOVED', message: '已移除 2 个未定义字典引用' }] },
        {
          structuredWarnings: [{ code: 'DICT_REF_REMOVED', severity: 'warning', message: '已移除 2 个未定义字典引用' }],
        },
      ),
    );
    expect(merged.warnings).toHaveLength(1);
  });
});
