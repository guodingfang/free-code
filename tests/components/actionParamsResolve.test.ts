import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { resolveConfig } from '../../packages/components/src/FreeRender/resolveConfig';
import { useVariableStore } from '../../packages/store/src/modules/variable';

/**
 * 动作定义（操作列按钮的 `setVariable: {{ $event.row.x }}`）不能被组件级表达式求值吃掉。
 *
 * 踩过的坑：`$event` 只在动作执行时存在，渲染阶段求值会得到 undefined，
 * 而引擎对「根变量不存在」静默返回 undefined（不抛错），于是 `value` 被整个抹掉，
 * 动作跑起来就没有参数了。
 */

const dataStore = { states: {}, ensureLoaded: () => undefined };

const cardWithAction = () => ({
  id: 't1',
  type: 'TablePro',
  config: {
    props: {
      dataField: '',
      columns: [
        { field: 'name', title: '名称' },
        {
          title: '操作',
          actionButtons: [
            {
              label: '编辑',
              type: 'primary',
              link: true,
              actions: [
                { type: 'setVariable', params: { path: 'editRow', value: '{{ $event.row }}' } },
                { type: 'setVariable', params: { path: 'visible', value: true } },
              ],
            },
          ],
        },
      ],
    },
  },
});

describe('动作参数不被渲染期求值', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useVariableStore().syncVariables([]);
  });

  it('{{ $event.row }} 原样保留（不被抹成 undefined）', () => {
    const resolved: any = resolveConfig(cardWithAction() as any, dataStore as any);
    const action = resolved.props.columns[1].actionButtons[0].actions[0];
    expect(action.params.value).toBe('{{ $event.row }}');
  });

  it('多个动作都保留，字面量也保留', () => {
    const resolved: any = resolveConfig(cardWithAction() as any, dataStore as any);
    const actions = resolved.props.columns[1].actionButtons[0].actions;
    expect(actions).toHaveLength(2);
    expect(actions[1].params.value).toBe(true);
  });

  it('按钮本身的配置（文字 / 样式）也在', () => {
    const resolved: any = resolveConfig(cardWithAction() as any, dataStore as any);
    const button = resolved.props.columns[1].actionButtons[0];
    expect(button.label).toBe('编辑');
    expect(button.link).toBe(true);
  });

  it('同一份 props 里的普通列仍照常求值（不能因为摘动作把别的也摘了）', () => {
    const entry: any = cardWithAction();
    entry.config.props.columns[0].title = '{{ vars.t }}';
    setActivePinia(createPinia());
    const variableStore = useVariableStore();
    variableStore.syncVariables([{ name: 't', defaultValue: '名称列', type: 'string', description: '' } as any]);
    const resolved: any = resolveConfig(entry, dataStore as any);
    expect(resolved.props.columns[0].title).toBe('名称列');
  });

  it('没有操作列的组件不受影响', () => {
    const entry: any = {
      id: 't2',
      type: 'TablePro',
      config: { props: { columns: [{ field: 'a', title: 'A' }] } },
    };
    const resolved: any = resolveConfig(entry, dataStore as any);
    expect(resolved.props.columns[0].title).toBe('A');
    expect(resolved.props.columns[0].actionButtons).toBeUndefined();
  });
});
