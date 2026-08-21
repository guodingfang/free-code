import { computed, defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { css } from '@emotion/css';
import { useDark } from '@vueuse/core';
import JSONBig from 'json-bigint';
import VueJsonPrettyRaw from 'vue-json-pretty';
import { Maximize2 } from '@free-code/icons';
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
      .reduce((acc: Record<string, any>, key: string) => {
        acc[key] = sortJson((value as Record<string, any>)[key]);
        return acc;
      }, {});
  }
  return value;
};

// 递归格式化 Date 类型值（timeformat 仅作用于 Date 实例，避免误伤普通数字 / 字符串）
const formatDates = (value: any, format: (time: Date | number | string) => string): any => {
  if (value instanceof Date) return format(value);
  if (Array.isArray(value)) return value.map((item) => formatDates(item, format));
  if (value && typeof value === 'object') {
    return Object.keys(value).reduce((acc: Record<string, any>, key: string) => {
      acc[key] = formatDates((value as Record<string, any>)[key], format);
      return acc;
    }, {});
  }
  return value;
};

// 根据节点 path（形如 root.a.b / root[0]["k"]）从数据中安全取值，不依赖 eval
const resolveByPath = (root: any, path: string): any => {
  const rel = path.replace(/^root/, '');
  if (!rel) return root;
  let cur: any = root;
  const seg = /\.([\w$]+)|\[(\d+)\]|\["((?:[^"\\]|\\.)*)"\]/g;
  let m: RegExpExecArray | null;
  while ((m = seg.exec(rel)) !== null) {
    if (cur == null) return undefined;
    cur = cur[m[1] ?? (m[2] !== undefined ? Number(m[2]) : m[3])];
  }
  return cur;
};

const rootClass = css({
  position: 'relative',
  boxSizing: 'border-box',
  width: '100%',
  overflow: 'hidden',
  fontSize: '13px',
  lineHeight: 1.7,
  background: '#fff',
  '&:hover .json-viewer-expand': {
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
  right: '8px',
  bottom: '8px',
  zIndex: 10,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '26px',
  height: '26px',
  padding: '4px',
  border: 'none',
  borderRadius: '6px',
  background: 'rgba(64, 158, 255, 0.9)',
  color: '#fff',
  cursor: 'pointer',
  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
  opacity: 0,
  pointerEvents: 'none',
  transition: 'opacity 0.2s',
  '&:hover': {
    background: '#409eff',
  },
});

const boxedClass = css({
  border: '1px solid #e4e7ed',
  borderRadius: '6px',
});

const darkClass = css({
  background: '#1e1e1e',
  borderColor: '#3c3c3c',
  color: '#d4d4d4',
});

const indexClass = css({
  display: 'inline-block',
  minWidth: '30px',
  marginRight: '4px',
  color: '#999',
  fontStyle: 'italic',
  textAlign: 'right',
  userSelect: 'none',
});

const actionClass = css({
  display: 'inline-block',
  marginLeft: '8px',
  padding: '0 6px',
  fontSize: '12px',
  color: '#1890ff',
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
    const rootEl = ref<HTMLElement | null>(null);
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
    const deep = computed(() =>
      props.expanded ? Infinity : props.previewMode ? 0 : props.expandDepth,
    );

    // 数组子项没有 key（renderNodeKey 不会触发），这里通过 renderNodeValue 前缀索引
    const renderNodeValue = computed(() =>
      props.showArrayIndex
        ? (opt: { node: VjsNode; defaultValue: unknown }) => {
            const { node, defaultValue } = opt;
            if (node.type === 'content' && node.index != null) {
              return [<span class={indexClass}>{node.index}</span>, defaultValue];
            }
            return defaultValue;
          }
        : undefined,
    );

    // 复制操作，同时触发 action 事件
    const renderNodeActions = computed(() =>
      props.copyable && !props.previewMode
        ? (opt: { node: VjsNode; defaultActions: { copy: () => void } }) => {
            const { node, defaultActions } = opt;
            return (
              <span
                class={actionClass}
                title="复制"
                onClick={(e: MouseEvent) => {
                  // 阻止冒泡，避免同时触发节点的 click 事件
                  e.stopPropagation();
                  defaultActions.copy();
                  emit('action', {
                    action: 'copy',
                    text: JSON.stringify(resolveByPath(data.value, node.path), null, 2) ?? '',
                    trigger: e.currentTarget as HTMLElement,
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
        ref={rootEl}
        class={[rootClass, props.boxed ? boxedClass : null, isDark.value ? darkClass : null]}
        style={{ height: props.height }}
      >
        <div class={scrollClass}>
          <VueJsonPretty
            data={data.value}
            deep={deep.value}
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
                el: rootEl.value as HTMLElement,
              } as JsonViewerValue);
            }}
            onBracketsClick={(collapsed: boolean) => {
              emit('toggle', { event: undefined, open: !collapsed } as unknown as JsonViewerToggle);
            }}
          />
        </div>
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
