import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { isPropBinding } from '@free-code/types';
import { usePageStore, useVariableStore } from '@free-code/store';
import { BaseComponent } from '../../Abstract';
import { ElPagination } from 'element-plus';

/** 解析 {{ vars.a.b["c"] }} 中 vars 之后的部分为属性路径 */
function parseVariablePath(access: string): string[] {
  const path: string[] = [];
  const segmentPattern = /\.([A-Za-z_$][\w$]*)|\[\s*(?:'([^']*)'|"([^"]*)"|(\d+))\s*\]/g;
  let matched: RegExpExecArray | null;
  while ((matched = segmentPattern.exec(access))) {
    path.push(matched[1] ?? matched[2] ?? matched[3] ?? matched[4]);
  }
  return path;
}

/**
 * 取「传入值」绑定的页面变量路径：
 * - 属性绑定描述符 { __bind: 'var', varKey }
 * - 表达式整体为 {{ vars.page }} / {{ vars['page'] }} / {{ vars.searchParams.size }}
 * 复杂表达式（如 {{ vars.page + 1 }}）没有可写回的目标，返回 undefined。
 */
function getBoundVariablePath(value: any): string[] | undefined {
  if (isPropBinding(value) && value.__bind === 'var') return value.varKey ? [value.varKey] : undefined;
  if (typeof value !== 'string') return undefined;
  const matched = value.match(/^\s*\{\{\s*vars((?:\.[A-Za-z_$][\w$]*|\[\s*(?:'[^']*'|"[^"]*"|\d+)\s*\])+)\s*\}\}\s*$/);
  if (!matched) return undefined;
  return parseVariablePath(matched[1]);
}

/** 面板的 FieldNameSelect 允许填字面量或选择变量，字面量是字符串，统一还原成数字（非数字/空值交给 EP 自身默认） */
function toNumber(value: any): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : undefined;
}

/** 分页变化事件负载：页码 / 每页条数变化落定后的值 */
export interface PaginationChangePayload {
  currentPage: number;
  pageSize: number;
}

export default defineComponent<
  ComponentType & { componentRef: any; onChange?: (payload: PaginationChangePayload) => void }
>({
  props: {
    ...BaseComponent.props,
    onChange: Function,
  },
  setup(props, { slots }) {
    const pageStore = usePageStore();
    const varStore = useVariableStore();

    // 当前页 / 每页条数走「传入值」交互：展示值取自 resolveConfig 解析后的 config.props
    // （可来自面板字面量，也可来自 {{ vars.page }} 这类变量），变化时写回绑定源——
    // 绑了变量就改变量，否则改组件自身的 config.props，组件不留内部副本。
    const writeBack = (propName: 'currentPage' | 'pageSize', value: number | undefined) => {
      // 解析后的 config 是 cloneDeep 出来的副本，写回它不会留下痕迹；必须写原始 elementsMap 里的配置
      const rawProps = pageStore.elementsMap[props.id as string]?.config?.props;
      if (!rawProps) return;
      const variablePath = getBoundVariablePath(rawProps[propName]);
      if (variablePath) {
        varStore.setValue(variablePath, value);
        return;
      }
      rawProps[propName] = value;
    };

    const currentPageModel = computed<number | undefined>({
      get: () => toNumber(props.config?.props?.currentPage),
      set: (value) => writeBack('currentPage', value),
    });
    const pageSizeModel = computed<number | undefined>({
      get: () => toNumber(props.config?.props?.pageSize),
      set: (value) => writeBack('pageSize', value),
    });

    return () => {
      const { id, type, componentRef, config } = props;
      // 面板已不再提供 content 字段，这里保留是为了存量页面里已经填过的文本不凭空消失
      const { content, total, ...rest } = config?.props || {};
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElPagination
            {...rest}
            total={toNumber(total)}
            // EP 的 change 在 flush: post 合并一次，页码 / 每页条数变化后只触发一次；
            // 改每页条数导致的页码回退也只会带出最终值，不会先发一次旧页码。
            onChange={(currentPage: number, pageSize: number) => props.onChange?.({ currentPage, pageSize })}
            v-models={[
              [currentPageModel.value, 'currentPage'],
              [pageSizeModel.value, 'pageSize'],
            ]}
          >
            {content || slots?.default?.()}
          </ElPagination>
        </div>
      );
    };
  },
});
