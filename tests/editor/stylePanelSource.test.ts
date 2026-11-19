import { describe, expect, it } from 'vitest';
import { resolvePanelStyle } from '../../apps/editor/src/views/editor/components/RightPanel/components/StyleConfig/utils';

describe('resolvePanelStyle', () => {
  it('让只有 config.style 的条目（AI 生成 / 导入）在面板里能看到内边距、外边距', () => {
    const panelStyle = resolvePanelStyle({ style: { padding: '12px', margin: '8px' }, scopeStyle: {} });
    expect(panelStyle).toEqual({ padding: '12px', margin: '8px' });
  });

  it('面板编辑过的值（scopeStyle）覆盖 style 里的同名字段', () => {
    const panelStyle = resolvePanelStyle({
      style: { padding: '12px', margin: '8px' },
      scopeStyle: { padding: '24px' },
    });
    expect(panelStyle).toEqual({ padding: '24px', margin: '8px' });
  });

  it('scopeStyle 独有、style 没有的键也保留（写回时不丢面板新增的声明）', () => {
    const panelStyle = resolvePanelStyle({ style: { padding: '12px' }, scopeStyle: { borderRadius: '8px' } });
    expect(panelStyle).toEqual({ padding: '12px', borderRadius: '8px' });
  });

  it('缺字段或空配置时返回空对象，不抛错', () => {
    expect(resolvePanelStyle(undefined)).toEqual({});
    expect(resolvePanelStyle(null)).toEqual({});
    expect(resolvePanelStyle({})).toEqual({});
    expect(resolvePanelStyle({ style: undefined, scopeStyle: undefined })).toEqual({});
  });

  it('写回等价性：合并结果再展开写回不会丢原有声明', () => {
    const config = { style: { padding: '12px', margin: '8px' }, scopeStyle: { background: '#fff' } };
    const formData = resolvePanelStyle(config);
    // 面板写回时的形状：style = { ...formData, ...parseStyle(scopeCss) }
    const nextStyle = { ...formData, ...{} };
    expect(nextStyle).toEqual({ padding: '12px', margin: '8px', background: '#fff' });
  });
});
