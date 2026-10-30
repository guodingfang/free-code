import { computed, ref, type ComputedRef, type Ref } from 'vue';
import JSONBig from 'json-bigint';
import { ElMessage } from 'element-plus';
import { useTheme } from '../../Themes';
import type { JsonViewerAction, JsonViewerProps, JsonViewerToggle, JsonViewerValue } from '../types';
import { copyText, formatDates, resolveByPath, sortJson, type VjsNode } from '../utils';
import { actionClass, indexClass } from '../styles';

// 大整数以字符串形式解析，避免精度丢失
const JSONBigString = JSONBig({ storeAsString: true });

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

export function useJsonViewer(props: Readonly<JsonViewerProps>, emit: JsonViewerEmit): JsonViewerApi {
  const rootElement = ref<HTMLElement | null>(null);
  const dialogRef = ref<{ openDialog: () => void }>();
  // 跟随应用主题；theme 为 light / dark 时显式覆盖。
  // ⚠️ 不能用 useDark()：它按系统偏好初始化并回写 <html>.dark，挂载一个 JsonViewer 就会把整套界面的主题切走
  const { isDark: appIsDark } = useTheme();
  const isDark = computed(() => (props.theme === 'dark' ? true : props.theme === 'light' ? false : appIsDark.value));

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

  // vue-json-pretty 的 deep watch 只在新值为真值时重建 hiddenPaths，deep=0 的「收起」不生效，
  // 必须配合 key 强制重建实例，让新实例在 setup 里按 props.deep 初始化。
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

  // 自实现 copyText（execCommand 降级），同时触发 action 事件并给出可见反馈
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
