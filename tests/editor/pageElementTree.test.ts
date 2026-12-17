import { describe, expect, it } from 'vitest';
import { buildPageElementTree } from '../../apps/editor/src/components/CustomRenderers/pageElementTree';

const elementsMap = {
  root: { name: '页面根', type: 'PageContainer' },
  tabs: { name: '标签页', type: 'Tabs' },
  form: { name: '查询区', type: 'SearchForm' },
  slotChild: { name: '插槽里的按钮', type: 'Button' },
};

describe('buildPageElementTree', () => {
  it('按元素树递归，名称与类型优先取 elementsMap', () => {
    const tree = buildPageElementTree(
      [
        {
          id: 'root',
          name: '旧名称',
          type: 'old',
          elements: [{ id: 'tabs', type: 'Tabs', elements: [] }],
        },
      ],
      elementsMap,
    );
    expect(tree).toEqual([
      {
        id: 'root',
        name: '页面根',
        type: 'PageContainer',
        children: [{ id: 'tabs', name: '标签页', type: 'Tabs' }],
      },
    ]);
  });

  it('插槽内容作为父节点的子节点，不生成插槽分组', () => {
    const tree = buildPageElementTree(
      [
        {
          id: 'root',
          type: 'PageContainer',
          elements: [{ id: 'tabs', type: 'Tabs', elements: [] }],
          slots: [
            { name: 'header', elements: [{ id: 'slotChild', type: 'Button', elements: [] }] },
            { name: 'default', elements: [] },
          ],
        },
      ],
      elementsMap,
    );
    expect(tree[0].children?.map((node) => node.id)).toEqual(['tabs', 'slotChild']);
  });

  it('过滤空节点与非数组输入；elementsMap 缺失时回落到树上的 name / type', () => {
    expect(buildPageElementTree(undefined, elementsMap)).toEqual([]);
    expect(buildPageElementTree([null, 1, { id: 'x', name: 'X', type: 'T' }], undefined)).toEqual([
      { id: 'x', name: 'X', type: 'T' },
    ]);
    expect(buildPageElementTree([{ id: 'x' }], {})[0]).toEqual({ id: 'x', name: 'x', type: '' });
  });
});
