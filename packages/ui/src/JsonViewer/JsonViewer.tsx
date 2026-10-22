import { computed, defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { css } from '@emotion/css';
import { useDark } from '@vueuse/core';
import JSONBig from 'json-bigint';
import VueJsonPrettyRaw from 'vue-json-pretty';
import { ElMessage } from 'element-plus';
import { ChevronsDown, ChevronsUp, Maximize2 } from '@free-code/icons';
import type { JsonViewerAction, JsonViewerToggle, JsonViewerValue } from './types';
import JsonViewerDialog from './JsonViewerDialog';
import 'vue-json-pretty/lib/styles.css';

// vue-json-pretty 默认导出为 `DefineComponent & Plugin` 交叉类型，直接用于 JSX 会报错，降级为 any
const VueJsonPretty = VueJsonPrettyRaw as any;

// 大整数以字符串形式解析，避免精度丢失
const JSONBigString = JSONBig({ storeAsString: true });

// 扁平树节点最小结构（NodeDataType 未从包根导出，这里声明一份兼容超集）
interface VjsNode {
  content: string | number | boolean | null | undefined;
  level: number;
  path: string;
  key?: string;
  index?: number;
  type: string;
}

// 递归按 key 排序
const sortJson = (value: any): any => {
  if (Array.isArray(value)) return value.map(sortJson);
  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((accumulator: Record<string, any>, key: string) => {
        accumulator[key] = sortJson((value as Record<string, any>)[key]);
        return accumulator;
      }, {});
  }
  return value;
};

// 递归格式化 Date 类型值（timeformat 仅作用于 Date 实例，避免误伤普通数字 / 字符串）
const formatDates = (value: any, format: (time: Date | number | string) => string): any => {
  if (value instanceof Date) return format(value);
  if (Array.isArray(value)) return value.map((item) => formatDates(item, format));
  if (value && typeof value === 'object') {
    return Object.keys(value).reduce((accumulator: Record<string, any>, key: string) => {
      accumulator[key] = formatDates((value as Record<string, any>)[key], format);
      return accumulator;
    }, {});
  }
  return value;
};

// 根据节点 path（形如 root.a.b / root[0]["k"]）从数据中安全取值，不依赖 eval
const resolveByPath = (root: any, path: string): any => {
  const relativePath = path.replace(/^root/, '');
  if (!relativePath) return root;
  let current: any = root;
  const segment = /\.([\w$]+)|\[(\d+)\]|\["((?:[^"\\]|\\.)*)"\]/g;
  let match: RegExpExecArray | null;
  while ((match = segment.exec(relativePath)) !== null) {
    if (current == null) return undefined;
    current = current[match[1] ?? (match[2] !== undefined ? Number(match[2]) : match[3])];
  }
  return current;
};

// 复制到剪贴板：安全上下文优先用异步 Clipboard API，非安全上下文（如局域网 IP 访问编辑器）
// 或 API 不可用时降级到隐藏 textarea + execCommand，避免 vue-json-pretty 默认复制的静默失败
const copyText = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 权限被拒 / API 异常等，继续走降级路径
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.setAttribute('readonly', '');
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

const rootClass = css({
  position: 'relative',
  boxSizing: 'border-box',
  width: '100%',
  overflow: 'hidden',
  fontSize: '13px',
  lineHeight: 1.7,
  background: 'var(--background-color)',
  '&:hover .json-viewer-expand, &:focus-within .json-viewer-expand': {
    opacity: 1,
    pointerEvents: 'auto',
  },
  '&:hover .json-viewer-toolbar, &:focus-within .json-viewer-toolbar': {
    opacity: 1,
    pointerEvents: 'auto',
  },
  '& .vjs-tree': {
    padding: '6px 10px',
    minWidth: 'max-content',
  },
  '& .vjs-tree-node': {
    whiteSpace: 'nowrap',
  },
});

// 滚动容器与全屏按钮分离：按钮绝对定位于外层（overflow: hidden），不随内容滚动
const scrollClass = css({
  width: '100%',
  height: '100%',
  overflow: 'auto',
});

const expandBtnClass = css({
  position: 'absolute',
  right: '12px',
  bottom: '12px',
  zIndex: 10,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  padding: '4px',
  border: 'none',
  borderRadius: '6px',
  background: 'var(--primary-color)',
  color: 'var(--primary-color-foreground)',
  cursor: 'pointer',
  boxShadow: 'var(--shadow-md)',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
  '&:hover': {
    background: 'var(--primary-color-hover)',
  },
  '&:focus-visible': {
    opacity: 1,
    pointerEvents: 'auto',
    outline: '2px solid var(--border-color-focus)',
    outlineOffset: '2px',
  },
});

// 右下角「展开 / 收起」工具栏：紧挨全屏按钮左侧，与它一样 hover / 聚焦时才显示
// right = 12（容器边距）+ 26（全屏按钮宽）+ 6（间距）
const toolbarClass = css({
  position: 'absolute',
  right: '44px',
  bottom: '12px',
  zIndex: 10,
  display: 'inline-flex',
  gap: '4px',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
});

const toolBtnClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  padding: '4px',
  border: 'none',
  borderRadius: '6px',
  background: 'var(--primary-color)',
  color: 'var(--primary-color-foreground)',
  cursor: 'pointer',
  boxShadow: 'var(--shadow-md)',
  '&:hover': {
    background: 'var(--primary-color-hover)',
  },
  '&:focus-visible': {
    outline: '2px solid var(--border-color-focus)',
    outlineOffset: '2px',
  },
});

const emptyClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  minHeight: '40px',
  fontSize: '12px',
  color: 'var(--foreground-color-disabled)',
});

const boxedClass = css({
  border: '1px solid var(--border-color-light)',
  borderRadius: '6px',
});

const darkClass = css({
  background: 'var(--background-color)',
  borderColor: 'var(--border-color-light)',
  color: 'var(--foreground-color)',
});

const indexClass = css({
  display: 'inline-block',
  minWidth: '30px',
  marginRight: '4px',
  color: 'var(--foreground-color-secondary)',
  fontStyle: 'italic',
  textAlign: 'right',
  userSelect: 'none',
});

const actionClass = css({
  display: 'inline-block',
  marginLeft: '8px',
  padding: '0 6px',
  fontSize: '12px',
  color: 'var(--foreground-color-active)',
  cursor: 'pointer',
  userSelect: 'none',
  '&:hover': { opacity: 0.8 },
});

const JsonViewer = defineComponent({
  name: 'JsonViewer',
  props: {
    value: {
      type: [Object, Array, String, Number, Boolean] as PropType<any>,
      default: null,
    },
    expandDepth: {
      type: Number,
      default: 1,
    },
    copyable: {
      type: Boolean,
      default: true,
    },
    sort: {
      type: Boolean,
      default: false,
    },
    boxed: {
      type: Boolean,
      default: true,
    },
    theme: {
      type: String as PropType<'light' | 'dark' | 'auto'>,
      default: 'auto',
    },
    expanded: {
      type: Boolean,
      default: false,
    },
    timeformat: {
      type: Function as PropType<(time: Date | number | string) => string>,
      default: null,
    },
    previewMode: {
      type: Boolean,
      default: false,
    },
    showArrayIndex: {
      type: Boolean,
      default: false,
    },
    showDoubleQuotes: {
      type: Boolean,
      default: true,
    },
    /** 是否显示右下角「全屏」悬浮按钮，false 时不渲染按钮与弹窗（用于弹窗内的查看器） */
    expandable: {
      type: Boolean,
      default: true,
    },
    /** 全屏弹窗标题 */
    title: {
      type: String,
      default: '查看数据',
    },
    /** 容器高度，默认 100%（跟随父容器） */
    height: {
      type: String,
      default: '100%',
    },
  },
  emits: ['click', 'toggle', 'action'],
  setup(props, { emit }) {
    const rootElement = ref<HTMLElement | null>(null);
    const dialogRef = ref<{ openDialog: () => void }>();
    // 跟随应用 / 系统暗色主题；theme 为 light / dark 时显式覆盖
    const isSystemDark = useDark();
    const isDark = computed(() =>
      props.theme === 'dark' ? true : props.theme === 'light' ? false : isSystemDark.value,
    );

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
    type ToggleState = 'default' | 'expand' | 'collapse';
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

    return () => (
      <div
        ref={rootElement}
        class={[rootClass, props.boxed ? boxedClass : null, isDark.value ? darkClass : null]}
        style={{ height: props.height }}
      >
        {isEmpty.value ? (
          <div class={emptyClass}>暂无数据</div>
        ) : (
          <div class={scrollClass}>
            <VueJsonPretty
              key={viewKey.value}
              data={data.value}
              deep={effectiveDeep.value}
              theme={isDark.value ? 'dark' : 'light'}
              showDoubleQuotes={props.showDoubleQuotes}
              showLength
              showLineNumber={false}
              showSelectController={false}
              showIcon={false}
              renderNodeValue={renderNodeValue.value}
              renderNodeActions={renderNodeActions.value}
              onNodeClick={(node: VjsNode) => {
                if (node.type !== 'content') return;
                emit('click', {
                  value: node.content,
                  path: node.path,
                  depth: node.level,
                  el: rootElement.value as HTMLElement,
                } as JsonViewerValue);
              }}
              onBracketsClick={(collapsed: boolean) => {
                emit('toggle', { event: undefined, open: !collapsed } as unknown as JsonViewerToggle);
              }}
            />
          </div>
        )}
        {isEmpty.value ? null : (
          <div class={[toolbarClass, 'json-viewer-toolbar']}>
            <button type="button" class={toolBtnClass} title="展开全部节点" onClick={() => applyToggle('expand')}>
              <ChevronsDown size={14} />
            </button>
            <button type="button" class={toolBtnClass} title="收起全部节点" onClick={() => applyToggle('collapse')}>
              <ChevronsUp size={14} />
            </button>
          </div>
        )}
        {props.expandable ? (
          <>
            <button
              type="button"
              class={[expandBtnClass, 'json-viewer-expand']}
              title={props.title}
              onClick={openDialog}
            >
              <Maximize2 size={14} />
            </button>
            <JsonViewerDialog
              ref={dialogRef}
              title={props.title}
              value={props.value}
              expandDepth={props.expandDepth}
              boxed={props.boxed}
              sort={props.sort}
              showArrayIndex={props.showArrayIndex}
              showDoubleQuotes={props.showDoubleQuotes}
              timeformat={props.timeformat}
              previewMode={props.previewMode}
            />
          </>
        ) : null}
      </div>
    );
  },
});

export default JsonViewer;
