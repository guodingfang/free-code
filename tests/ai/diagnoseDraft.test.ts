import { describe, expect, it } from 'vitest';
import type { PageIssue } from '../../packages/page-inspector/src/analyze/types';
import type { RuntimeSelfCheckReport } from '../../packages/page-inspector/src/runtime/types';
import {
  buildDiagnoseContext,
  normalizeDiagnoseDraft,
  parseDiagnoseDraft,
} from '../../packages/ai/src/drafts/diagnoseDraft';

function issue(partial: Partial<PageIssue> & Pick<PageIssue, 'id' | 'severity' | 'title'>): PageIssue {
  return { category: 'config', detail: '说明', ...partial } as PageIssue;
}

const ISSUES: PageIssue[] = [
  issue({ id: 'api-missing-url:api_1', severity: 'error', title: '接口未配置地址' }),
  issue({
    id: 'unbound-data:el_1',
    severity: 'warning',
    title: '数据组件未绑定数据',
    elementId: 'el_1',
    elementName: '设备表格',
    elementType: 'TablePro',
  }),
];

describe('normalizeDiagnoseDraft', () => {
  it('inherits severity, title and element from the matched check item', () => {
    const parsed = normalizeDiagnoseDraft(
      {
        summary: '先修接口再处理绑定',
        findings: [
          { issueId: 'unbound-data:el_1', cause: '表格没有数据来源', fix: '在数据源面板绑定接口' },
          { issueId: 'api-missing-url:api_1', title: '接口缺地址', cause: '地址为空', fix: '补 /device/page' },
        ],
      },
      ISSUES,
    );

    const draft = parsed.value as { summary: string; findings: any[] };
    expect(parsed.error).toBeUndefined();
    expect(draft.summary).toBe('先修接口再处理绑定');
    expect(draft.findings[0]).toMatchObject({
      issueId: 'unbound-data:el_1',
      severity: 'warning',
      title: '数据组件未绑定数据',
      elementId: 'el_1',
      elementName: '设备表格',
    });
    expect(draft.findings[1]).toMatchObject({ severity: 'error', title: '接口缺地址' });
    expect(draft.findings[1].elementId).toBeUndefined();
  });

  it('keeps general advice, ignores duplicates and warns about unknown items', () => {
    const parsed = normalizeDiagnoseDraft(
      {
        findings: [
          { issueId: 'ghost:1', title: '建议统一命名', cause: '命名不一致', fix: '改成设备域术语' },
          { issueId: 'api-missing-url:api_1', cause: '地址为空', fix: '补地址' },
          { issueId: 'api-missing-url:api_1', cause: '重复', fix: '重复' },
          { issueId: 'api-missing-url:api_1', title: '标题覆盖', cause: '', fix: '' },
        ],
      },
      ISSUES,
    );

    const draft = parsed.value as { findings: any[] };
    expect(draft.findings).toHaveLength(2);
    expect(draft.findings[0].issueId).toBeUndefined();
    expect(draft.findings[0].severity).toBe('warning');
    expect(parsed.warnings?.join('')).toContain('1 条建议没有对应到检查项');
    expect(parsed.warnings?.join('')).toContain('1 条重复建议');
  });

  it('drops element ids that do not exist on the page', () => {
    const parsed = normalizeDiagnoseDraft(
      {
        findings: [
          { title: '通用建议', fix: '检查事件', elementId: 'ghost' },
          { title: '带组件建议', fix: '检查绑定', elementId: 'el_1' },
        ],
      },
      ISSUES,
      ['el_1'],
    );

    const draft = parsed.value as { findings: any[] };
    expect(draft.findings[0].elementId).toBeUndefined();
    expect(draft.findings[1].elementId).toBe('el_1');
  });

  it('caps findings and accepts a bare array', () => {
    const raw = Array.from({ length: 30 }, (_, index) => ({
      title: `建议 ${index}`,
      cause: '原因',
      fix: '修复',
    }));
    const parsed = normalizeDiagnoseDraft(raw, ISSUES);
    expect((parsed.value as { findings: any[] }).findings).toHaveLength(24);
  });

  it('accepts a summary without findings and rejects empty output', () => {
    expect(normalizeDiagnoseDraft({ summary: '整体可用' }, ISSUES).value).toEqual({
      summary: '整体可用',
      findings: [],
    });
    expect(normalizeDiagnoseDraft({}, ISSUES).error).toContain('findings');
    expect(normalizeDiagnoseDraft('text', ISSUES).error).toContain('JSON');
  });
});

describe('parseDiagnoseDraft', () => {
  it('prefers the structured schema', () => {
    const parsed = parseDiagnoseDraft(
      {
        content: '{"findings":[{"title":"正文","fix":"x"}]}',
        result: { schema: { findings: [{ issueId: 'api-missing-url:api_1', cause: 'a', fix: 'b' }] } },
      } as any,
      ISSUES,
    );
    const draft = parsed.value as { findings: any[] };
    expect(draft.findings[0].issueId).toBe('api-missing-url:api_1');
  });

  it('extracts JSON from a fenced block', () => {
    const parsed = parseDiagnoseDraft(
      { content: '说明\n```json\n{"findings":[{"title":"围栏","fix":"补地址"}]}\n```', result: {} } as any,
      ISSUES,
    );
    expect((parsed.value as { findings: any[] }).findings[0].title).toBe('围栏');
  });

  it('falls back to plain text as a summary', () => {
    const parsed = parseDiagnoseDraft({ content: '页面整体没问题，注意接口地址。', result: {} } as any, ISSUES);
    expect(parsed.value).toEqual({ summary: '页面整体没问题，注意接口地址。', findings: [] });
    expect(parsed.warnings?.[0]).toContain('纯文本');
    expect(parseDiagnoseDraft({ content: '', result: {} } as any, ISSUES).error).toContain('没有返回');
  });
});

describe('buildDiagnoseContext', () => {
  const runtimeReport: RuntimeSelfCheckReport = {
    environment: {
      env: 'dev',
      pageName: '设备页',
      startedAt: 1,
      durationMs: 1200,
      timedOut: false,
      realRequestCount: 2,
      requestedCount: 2,
      eventCount: 1,
      skippedWriteCount: 0,
    },
    issues: [
      {
        id: 'runtime-api:api_1',
        severity: 'error',
        category: 'runtime',
        kind: 'api',
        title: '接口请求失败',
        detail: '说明',
      },
    ],
    issueCounts: { error: 1, warning: 0, info: 0, total: 1 },
    requests: [
      {
        apiId: 'api_1',
        name: '设备列表',
        status: 'failed',
        message: '500',
        dataShape: '空',
        trigger: 'autoLoad',
      },
      { apiId: 'api_2', name: '字典', status: 'ok', dataShape: '数组 · 3 条', trigger: 'autoLoad' },
      { apiId: 'api_3', name: '保存', status: 'pending', dataShape: '空', trigger: 'event' },
    ],
    timedOut: false,
  };

  it('puts errors first, caps the list and clips long text', () => {
    const longDetail = 'x'.repeat(300);
    const many = Array.from({ length: 70 }, (_, index) =>
      issue({
        id: `info:${index}`,
        severity: index === 69 ? 'error' : 'info',
        title: `问题 ${index}`,
        detail: longDetail,
      }),
    );
    const context = buildDiagnoseContext({
      pageName: '设备页',
      moduleName: '设备模块',
      health: 'error',
      issueCounts: { error: 1, warning: 0, info: 69, total: 70 },
      metrics: { elementCount: 12, maxDepth: 4, schemaSizeLabel: '8 KB' } as any,
      issues: many,
    });

    const projected = context.issues as any[];
    expect(projected).toHaveLength(60);
    expect(projected[0].issueId).toBe('info:69');
    expect(projected[0].detail).toHaveLength(241);
    expect(context.issueTotal).toBe(70);
    expect(context.issueTruncated).toBe(true);
    expect((context.metrics as any).elementCount).toBe(12);
    expect((context.metrics as any).maxDepth).toBe(4);
  });

  it('includes runtime failures and pending requests only', () => {
    const context = buildDiagnoseContext({
      pageName: '设备页',
      issues: runtimeReport.issues,
      runtime: runtimeReport,
    });

    const runtime = context.runtime as any;
    expect(runtime.env).toBe('dev');
    expect(runtime.requests.map((request: any) => request.apiId)).toEqual(['api_1', 'api_3']);
    expect((context.issues as any[])[0].issueId).toBe('runtime-api:api_1');
    expect(context.diagnoseSchema).toBeTruthy();
  });
});
