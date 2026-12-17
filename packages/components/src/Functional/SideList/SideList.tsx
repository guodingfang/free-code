import { computed, defineComponent, ref, watch } from 'vue';
import type { ComponentType } from '@free-code/types';
import { isPropBinding } from '@free-code/types';
import { usePageStore, useVariableStore } from '@free-code/store';
import { ElInput } from 'element-plus';
import { css, cx } from '@emotion/css';
import { get } from 'lodash-es';
import { BaseComponent } from '../../Abstract';
import { extractListStrict } from '../../Scene/shared/apiData';
import { readField } from '../../Scene/shared/fieldAccess';

/** 解析 `{{ vars.a.b["c"] }}` 中 vars 之后的部分为属性路径 */
function parseVariablePath(access: string): string[] {
  const path: string[] = [];
  const segmentPattern = /\.([A-Za-z_$][\w$]*)|\[\s*(?:'([^']*)'|"([^"]*)"|(\d+))\s*\]/g;
  let matched: RegExpExecArray | null;
  while ((matched = segmentPattern.exec(access))) {
    path.push(matched[1] ?? matched[2] ?? matched[3] ?? matched[4]);
  }
  return path;
}

/** 取传入值绑定的变量路径（`__bind` 或整体 `{{ vars.x }}`）；复杂表达式无可写回目标 */
function readBoundPath(value: any): string[] | undefined {
  if (isPropBinding(value) && value.__bind === 'var') return value.varKey ? [value.varKey] : undefined;
  if (typeof value !== 'string') return undefined;
  const matched = value.match(/^\s*\{\{\s*vars((?:\.[A-Za-z_$][\w$]*|\[\s*(?:'[^']*'|"[^"]*"|\d+)\s*\])+)\s*\}\}\s*$/);
  if (!matched) return undefined;
  return parseVariablePath(matched[1]);
}

const wrapCss = css({
  display: 'flex',
  flexDirection: 'column',
  flexShrink: 0,
  width: '170px',
  height: '100%',
  minHeight: 0,
  boxSizing: 'border-box',
  backgroundColor: 'var(--background-color)',
  borderRight: '1px solid var(--border-color-light)',
});

const collapsedCss = css({
  width: '36px',
  alignItems: 'center',
  paddingTop: '12px',
});

const headerCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  height: '44px',
  padding: '0 8px 0 12px',
  flexShrink: 0,
  borderBottom: '1px solid var(--border-color-light)',
  overflow: 'hidden',
});

const titleCss = css({
  flex: '1',
  minWidth: 0,
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

const collapseButtonCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '20px',
  height: '20px',
  padding: 0,
  border: 'none',
  borderRadius: '4px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  fontSize: '14px',
  lineHeight: '20px',
  '&:hover': { backgroundColor: 'var(--background-color-hover)' },
});

const bodyCss = css({
  display: 'flex',
  flexDirection: 'column',
  flex: '1',
  minHeight: 0,
});

const filterCss = css({
  padding: '8px 10px',
  flexShrink: 0,
});

const listCss = css({
  flex: '1',
  minHeight: 0,
  overflowY: 'auto',
  overflowX: 'hidden',
  padding: '4px 0',
});

const itemCss = css({
  display: 'flex',
  alignItems: 'center',
  height: '32px',
  padding: '0 12px',
  fontSize: '12px',
  lineHeight: '32px',
  color: 'var(--foreground-color-secondary)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  cursor: 'pointer',
  '&:hover': { backgroundColor: 'var(--background-color-hover)' },
});

const activeItemCss = css({
  color: 'var(--primary-color)',
  fontWeight: 600,
  backgroundColor: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
});

const itemLabelCss = css({
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const emptyCss = css({
  padding: '12px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  textAlign: 'center',
});

/**
 * 侧边列表：标题 + 可搜索单选/多选列表，选中值写回页面变量（value 配 `{{ vars.x }}`）。
 * 变更事件负载：{ value, item }。
 */
export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const pageStore = usePageStore();
    const variableStore = useVariableStore();
    const keyword = ref('');
    const collapsed = ref(false);
    const localValue = ref<any>(undefined);

    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);

    /** 原始绑定表达式（resolveConfig 已把 props.value 求值成当前值，写回要用原始配置） */
    const boundPath = computed<string[] | undefined>(() => {
      return readBoundPath(readRawPropValue());
    });

    function readRawPropValue(): any {
      return pageStore.elementsMap?.[props.id as string]?.config?.props?.value;
    }

    const selected = computed(() => {
      const path = boundPath.value;
      if (path?.length) return get(variableStore.values, path);
      return localValue.value;
    });

    const rows = computed(() => {
      const current = settings.value;
      const apiRows = extractListStrict(current.data, current.dataField || undefined);
      const source = apiRows ?? (Array.isArray(current.options) ? current.options : []);
      const labelField = current.labelField || 'label';
      const valueField = current.valueField || 'value';
      return source
        .map((row: any) => ({
          label: readField(row, labelField) ?? '',
          value: readField(row, valueField),
          raw: row,
        }))
        .filter((item: any) => item.value !== undefined && item.value !== null && item.value !== '');
    });

    const filteredRows = computed(() => {
      const text = keyword.value.trim().toLowerCase();
      if (!text) return rows.value;
      return rows.value.filter((item: any) =>
        String(item.label ?? '')
          .toLowerCase()
          .includes(text),
      );
    });

    const multiple = computed(() => settings.value.multiple === true);

    const isActive = (item: any) => {
      const current = selected.value;
      if (multiple.value) return Array.isArray(current) && current.includes(item.value);
      return current === item.value;
    };

    const commit = (next: any, item: any, silent = false) => {
      const path = boundPath.value;
      if (path?.length) variableStore.setValue(path, next);
      else localValue.value = next;
      if (!silent) props.onChange?.({ value: next, item });
    };

    const choose = (item: any) => {
      if (multiple.value) {
        const list: any[] = Array.isArray(selected.value) ? [...selected.value] : [];
        const index = list.findIndex((value) => value === item.value);
        if (index >= 0) list.splice(index, 1);
        else list.push(item.value);
        commit(list, item);
        return;
      }
      if (settings.value.toggleEmpty === true && selected.value === item.value) {
        commit('', item);
        return;
      }
      commit(item.value, item);
    };

    watch(
      rows,
      (list) => {
        if (!settings.value.autoSelectFirst || !list.length) return;
        const current = selected.value;
        const empty = multiple.value
          ? !Array.isArray(current) || current.length === 0
          : current === undefined || current === null || current === '';
        if (empty) commit(list[0].value, list[0]);
      },
      { immediate: true },
    );

    return () => {
      const { id, type, componentRef, config } = props;
      const current = config?.props || {};

      if (collapsed.value) {
        return (
          <div ref={componentRef} class={cx(wrapCss, collapsedCss)} style={config?.style} data-id={id} data-type={type}>
            <button
              type="button"
              class={collapseButtonCss}
              aria-label="展开侧边列表"
              title="展开"
              onClick={() => (collapsed.value = false)}
            >
              ›
            </button>
          </div>
        );
      }

      return (
        <div ref={componentRef} class={wrapCss} style={config?.style} data-id={id} data-type={type}>
          <div class={headerCss}>
            <div class={titleCss} title={String(current.title || '')}>
              {current.title || ''}
            </div>
            {current.collapsible !== false ? (
              <button
                type="button"
                class={collapseButtonCss}
                aria-label="收起侧边列表"
                title="收起"
                onClick={() => (collapsed.value = true)}
              >
                ‹
              </button>
            ) : null}
          </div>
          <div class={bodyCss}>
            {current.filterable !== false ? (
              <div class={filterCss}>
                <ElInput
                  size="small"
                  modelValue={keyword.value}
                  placeholder={current.filterPlaceholder || '请输入'}
                  clearable
                  onUpdate:modelValue={(value: string) => (keyword.value = value)}
                />
              </div>
            ) : null}
            <div class={listCss}>
              {filteredRows.value.length ? (
                filteredRows.value.map((item: any) => (
                  <div
                    key={String(item.value)}
                    class={cx(itemCss, isActive(item) && activeItemCss)}
                    title={String(item.label ?? item.value)}
                    onClick={() => choose(item)}
                  >
                    <span class={itemLabelCss}>{String(item.label ?? item.value)}</span>
                  </div>
                ))
              ) : (
                <div class={emptyCss}>{current.emptyText || '暂无数据'}</div>
              )}
            </div>
          </div>
        </div>
      );
    };
  },
});
