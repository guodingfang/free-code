import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useDark } from '@vueuse/core';
import JSONBig from 'json-bigint';
import { ElMessage } from 'element-plus';
import type { JsonViewerAction, JsonViewerProps, JsonViewerToggle, JsonViewerValue } from '../types';
import { copyText, formatDates, resolveByPath, sortJson, type VjsNode } from '../utils';
import { actionClass, indexClass } from '../styles';

// 大整数以字符串形式解析，避免精度丢失
const JSONBigString = JSONBig({ storeAsString: true });

/** 工具栏「展开 / 收起」状态 */
export type ToggleState = 'default' | 'expand' | 'collapse';

export type JsonViewerEmit = {
  (event: 'click', payload: JsonViewerValue): void;
  (event: 'toggle', payload: JsonViewerToggle): void;
  (event: 'action', payload: JsonViewerAction): void;
};

export interface JsonViewerApi {
  rootElement: Ref<HTMLElement | null>;
  dialogRef: Ref<{ openDialog: () => void } | undefined>;
  isDark: ComputedRef<boolean>;
  data: ComputedRef<any>;
  isEmpty: ComputedRef<boolean>;
  viewKey: Ref<number>;
  effectiveDeep: ComputedRef<number | undefined>;
  applyToggle: (state: ToggleState) => void;
  renderNodeValue: ComputedRef<((options: { node: VjsNode; defaultValue: unknown }) => any) | undefined>;
  renderNodeActions: ComputedRef<((options: { node: VjsNode }) => any) | false>;
  openDialog: () => void;
}

/** JsonViewer 的数据解析、主题、展开态与节点渲染回调 */
export function useJsonViewer(props: Readonly<JsonViewerProps>, emit: JsonViewerEmit): JsonViewerApi {
  const rootElement = ref<HTMLElement | null>(null);
  const dialogRef = ref<{ openDialog: () => void }>();
  // 跟随应用 / 系统暗色主题；theme 为 light / dark 时显式覆盖
  const isSystemDark = useDark();
  const isDark = computed(() => (props.theme === 'dark' ? true : props.theme === 'light' ? false : isSystemDark.value));

  const data = computed(() => {
    let parsed: any = props.value;
    if (typeof parsed === 'string') {
      try {
        parsed = JSONBigString.parse(parsed);
      } catch {
        // 非 JSON 字符串，按原样展示
      }
    }
    if (props.timeformat) parsed = formatDates(parsed, props.timeformat);
    if (props.sort) parsed = sortJson(parsed);
    return parsed == null ? null : parsed;
  });

  // 展开深度：全部展开 > 预览模式（全部折叠） > 指定深度
  const deep = computed(() => (props.expanded ? Infinity : props.previewMode ? 0 : props.expandDepth));

  /** null / 空对象 / 空数组：不渲染一棵空树，给出明确空态 */
  const isEmpty = computed(() => {
    const current = data.value;
    if (current == null) return true;
    if (Array.isArray(current)) return current.length === 0;
    if (typeof current === 'object') return Object.keys(current).length === 0;
    return false;
  });

  // ===== 工具栏「展开 / 收起」=====
  // vue-json-pretty 内部用 hiddenPaths 响应式维护折叠态，deep 的 watch 只在新值为真值时重建
  // （`if (t) d.hiddenPaths = ...`），所以 deep=0 的「收起」动态切换不生效，必须配合 key 强制重建，
  // 让新实例在 setup 里按 props.deep 初始化 hiddenPaths。
  const toggleState = ref<ToggleState>('default');
  const viewKey = ref(0);
  const effectiveDeep = computed(() => {
    if (toggleState.value === 'expand') return Infinity;
    if (toggleState.value === 'collapse') return 0;
    return deep.value;
  });
  const applyToggle = (state: ToggleState) => {
    toggleState.value = state;
    viewKey.value += 1;
  };

  // 数组子项没有 key（renderNodeKey 不会触发），这里通过 renderNodeValue 前缀索引
  const renderNodeValue = computed(() =>
    props.showArrayIndex
      ? (options: { node: VjsNode; defaultValue: unknown }) => {
          const { node, defaultValue } = options;
          if (node.type === 'content' && node.index != null) {
            return [<span class={indexClass}>{node.index}</span>, defaultValue];
          }
          return defaultValue;
        }
      : undefined,
  );

  // 复制操作：自实现 copyText（带 execCommand 降级），同时触发 action 事件并给出可见反馈
  const renderNodeActions = computed(() =>
    props.copyable && !props.previewMode
      ? (options: { node: VjsNode }) => {
          const { node } = options;
          return (
            <span
              class={actionClass}
              title="复制"
              onClick={async (event: MouseEvent) => {
                // 阻止冒泡，避免同时触发节点的 click 事件
                event.stopPropagation();
                const text = JSON.stringify(resolveByPath(data.value, node.path), null, 2) ?? '';
                const ok = await copyText(text);
                if (ok) ElMessage.success('已复制');
                else ElMessage.warning('复制失败');
                emit('action', {
                  action: 'copy',
                  text,
                  trigger: event.currentTarget as HTMLElement,
                } as JsonViewerAction);
              }}
            >
              复制
            </span>
          );
        }
      : false,
  );

  const openDialog = () => {
    dialogRef.value?.openDialog();
  };

  return {
    rootElement,
    dialogRef,
    isDark,
    data,
    isEmpty,
    viewKey,
    effectiveDeep,
    applyToggle,
    renderNodeValue,
    renderNodeActions,
    openDialog,
  };
}
