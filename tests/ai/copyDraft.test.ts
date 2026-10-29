import { describe, expect, it } from 'vitest';
import type { ComponentEntryType } from '../../packages/types/src/index';
import {
  buildCopyContext,
  collectCopyTargets,
  formatCopyPreview,
  normalizeCopyDraft,
  parseCopyDraft,
  type CopyDraft,
} from '../../packages/ai/src/drafts/copyDraft';

function entry(id: string, type: string, name: string, props: Record<string, unknown>): ComponentEntryType {
  return { id, type, name, config: { props } } as unknown as ComponentEntryType;
}

function sampleMap(): Record<string, ComponentEntryType> {
  return {
    title: entry('title', 'Title', '标题', { text: '标题', level: 2 }),
    input: entry('input', 'Input', '输入框', {
      formItem: { label: '输入框' },
      formWrap: { placeholder: '请输入', size: '' },
      type: '',
    }),
    table: entry('table', 'TablePro', '表格', {
      columns: [
        { field: '', title: '序号', type: 'seq' },
        { field: 'deviceName', title: '列名' },
      ],
    }),
    card: entry('card', 'Card', '卡片', { title: '卡片标题' }),
  };
}

describe('collectCopyTargets', () => {
  it('collects whitelisted copy fields only', () => {
    const targets = collectCopyTargets(sampleMap());
    expect(targets.map((target) => target.targetId)).toEqual([
      'title::props.text',
      'input::props.formItem.label',
      'input::props.formWrap.placeholder',
      'table::columns[1].title',
      'card::props.title',
    ]);

    const column = targets.find((target) => target.targetId === 'table::columns[1].title');
    expect(column).toMatchObject({ prop: 'columns', index: 1, field: 'deviceName', current: '列名' });

    const label = targets.find((target) => target.targetId === 'input::props.formItem.label');
    expect(label).toMatchObject({ prop: 'formItem', key: 'label', elementType: 'Input', elementName: '输入框' });
  });

  it('caps the target list and skips empty maps', () => {
    const elementsMap: Record<string, ComponentEntryType> = {};
    for (let index = 0; index < 210; index += 1) {
      elementsMap[`el${index}`] = entry(`el${index}`, 'Text', `文本${index}`, { text: '文本' });
    }
    expect(collectCopyTargets(elementsMap)).toHaveLength(200);
    expect(collectCopyTargets(undefined)).toEqual([]);
  });
});

describe('buildCopyContext', () => {
  it('projects target metadata, current copy and column field', () => {
    const targets = collectCopyTargets(sampleMap());
    const context = buildCopyContext({ pageName: '设备管理', targets });
    expect(context.pageName).toBe('设备管理');
    const projected = context.targets as Array<Record<string, unknown>>;
    expect(projected).toHaveLength(5);
    expect(projected[0]).toMatchObject({ elementId: 'title', path: 'props.text', current: '标题' });
    expect(projected[3]).toMatchObject({ elementId: 'table', path: 'columns[1].title', field: 'deviceName' });
    expect(context.copySchema).toBeTruthy();
  });
});

describe('normalizeCopyDraft', () => {
  it('accepts targetId or elementId+path, dropping unknown, duplicate and empty items', () => {
    const targets = collectCopyTargets(sampleMap());
    const parsed = normalizeCopyDraft(
      {
        items: [
          { targetId: 'input::props.formItem.label', value: ' 设备名称 ' },
          { elementId: 'card', path: 'props.title', value: '设备信息' },
          { targetId: 'input::props.formWrap.placeholder', value: '请输入设备名称' },
          { targetId: 'missing::x', value: '不存在' },
          { targetId: 'input::props.formItem.label', value: '重复' },
          { targetId: 'title::props.text', value: '   ' },
        ],
        explanation: '统一设备域术语',
      },
      targets,
    );

    const draft = parsed.value as CopyDraft;
    expect(draft.items).toHaveLength(3);
    expect(draft.items[0]).toMatchObject({ id: 'input', prop: 'formItem', key: 'label', value: '设备名称' });
    expect(draft.items[1]).toMatchObject({ id: 'card', prop: 'title', value: '设备信息' });
    expect(draft.items[2]).toMatchObject({ id: 'input', prop: 'formWrap', key: 'placeholder' });
    expect(draft.explanation).toBe('统一设备域术语');
    expect(parsed.warnings?.join('')).toContain('不存在');
    expect(parsed.warnings?.join('')).toContain('重复');
  });

  it('accepts a bare array and rejects unusable output', () => {
    const targets = collectCopyTargets(sampleMap());
    const parsed = normalizeCopyDraft([{ targetId: 'title::props.text', value: '设备列表' }], targets);
    expect((parsed.value as CopyDraft).items[0].value).toBe('设备列表');

    const empty = normalizeCopyDraft({ items: [{ targetId: 'xx', value: 'y' }] }, targets);
    expect(empty.value).toBeNull();
    expect(empty.error).toContain('没有可应用的文案');
    expect(normalizeCopyDraft('text', targets).error).toContain('JSON');
    expect(normalizeCopyDraft({ explanation: 'x' }, targets).error).toContain('items');
  });
});

describe('parseCopyDraft', () => {
  it('prefers structured schema and falls back to fenced text', () => {
    const targets = collectCopyTargets(sampleMap());
    const structured = parseCopyDraft(
      {
        content: '{"items":[{"targetId":"title::props.text","value":"文本"}]}',
        result: { schema: { items: [{ targetId: 'title::props.text', value: '设备列表' }] } },
      } as any,
      targets,
    );
    expect((structured.value as CopyDraft).items[0].value).toBe('设备列表');

    const fenced = parseCopyDraft(
      { content: '```json\n{"items":[{"targetId":"card::props.title","value":"卡片"}]}\n```', result: {} } as any,
      targets,
    );
    expect((fenced.value as CopyDraft).items[0].elementName).toBe('卡片');

    const failed = parseCopyDraft({ content: '无结果', result: {} } as any, targets);
    expect(failed.value).toBeNull();
    expect(failed.error).toContain('JSON');
  });
});

describe('formatCopyPreview', () => {
  it('renders old → new lines and the explanation', () => {
    const targets = collectCopyTargets(sampleMap());
    const parsed = normalizeCopyDraft({ items: [{ targetId: 'title::props.text', value: '设备列表' }] }, targets);
    const text = formatCopyPreview(parsed.value);
    expect(text).toContain('标题 · props.text');
    expect(text).toContain('标题 → 设备列表');
    expect(formatCopyPreview({ items: [], explanation: '说明' })).toBe('说明\n\n没有文案变更');
  });

  it('summarizes items beyond the preview limit', () => {
    const draft = {
      items: Array.from({ length: 65 }, (_, index) => ({
        value: `v${index}`,
        elementName: '文本',
        path: 'props.text',
        current: '旧',
      })),
    };
    expect(formatCopyPreview(draft)).toContain('另有 5 条');
  });
});
