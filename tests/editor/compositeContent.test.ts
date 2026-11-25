import { describe, expect, it } from 'vitest';
import { contentToPageData, snapshotToContent } from '../../apps/editor/src/utils/compositeContent';
import type { ComponentEntryType } from '../../packages/types/src';

const entry = (id: string, type: string, extra: Record<string, unknown> = {}) =>
  ({ id, type, name: type, parentId: undefined, ...extra }) as unknown as ComponentEntryType;

describe('contentToPageData', () => {
  it('把资产 content 展开成可交给 setPageData 的页面骨架', () => {
    const page = contentToPageData({
      name: '卡片组合',
      content: {
        elements: [{ id: 'a', type: 'Card', name: '卡片', elements: [] }],
        elementsMap: { a: entry('a', 'Card') },
      },
    });
    expect(page.pageName).toBe('卡片组合');
    expect(page.elements).toHaveLength(1);
    expect(page.elementsMap.a.type).toBe('Card');
    // 页面级资产不参与组合组件：接口 / 变量 / 字典 / 弹框层一律为空
    expect(page.apis).toEqual({});
    expect(page.variables).toEqual([]);
    expect(page.dicts).toEqual([]);
    expect(page.overlays).toEqual([]);
    expect(page.config).toBeTruthy();
  });

  it('content 缺失时给空画布而不是抛错（新建的组合组件可以直接搭结构）', () => {
    const page = contentToPageData({ name: '空组件', content: null });
    expect(page.elements).toEqual([]);
    expect(page.elementsMap).toEqual({});
  });
});

describe('snapshotToContent', () => {
  it('只保留结构，剥掉根节点的 parentId', () => {
    const content = snapshotToContent({
      elements: [{ id: 'a', type: 'Card', name: '卡片', parentId: 'page-root', elements: [] }],
      elementsMap: { a: entry('a', 'Card') },
    });
    expect(content.elements[0]).not.toHaveProperty('parentId');
    expect(content.elements[0].id).toBe('a');
    expect(content.elementsMap.a.type).toBe('Card');
  });

  it('空快照退化为空内容，不产生 undefined 字段', () => {
    expect(snapshotToContent({})).toEqual({ elements: [], elementsMap: {} });
  });
});
