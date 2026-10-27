import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import VueJsonPrettyRaw from 'vue-json-pretty';
import { Maximize2 } from '@free-code/icons';
import type { JsonViewerValue } from './types';
import JsonViewerDialog from './JsonViewerDialog';
import { useJsonViewer } from './composables/useJsonViewer';
import JsonToolbar from './components/JsonToolbar';
import type { VjsNode } from './utils';
import { boxedClass, darkClass, emptyClass, expandBtnClass, rootClass, scrollClass } from './styles';
import 'vue-json-pretty/lib/styles.css';

// vue-json-pretty 默认导出为 `DefineComponent & Plugin` 交叉类型，直接用于 JSX 会报错，降级为 any
const VueJsonPretty = VueJsonPrettyRaw as any;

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
    const viewer = useJsonViewer(props, emit);

    return () => (
      <div
        ref={viewer.rootElement}
        class={[rootClass, props.boxed ? boxedClass : null, viewer.isDark.value ? darkClass : null]}
        style={{ height: props.height }}
      >
        {viewer.isEmpty.value ? (
          <div class={emptyClass}>暂无数据</div>
        ) : (
          <div class={scrollClass}>
            <VueJsonPretty
              key={viewer.viewKey.value}
              data={viewer.data.value}
              deep={viewer.effectiveDeep.value}
              theme={viewer.isDark.value ? 'dark' : 'light'}
              showDoubleQuotes={props.showDoubleQuotes}
              showLength
              showLineNumber={false}
              showSelectController={false}
              showIcon={false}
              renderNodeValue={viewer.renderNodeValue.value}
              renderNodeActions={viewer.renderNodeActions.value}
              onNodeClick={(node: VjsNode) => {
                if (node.type !== 'content') return;
                emit('click', {
                  value: node.content,
                  path: node.path,
                  depth: node.level,
                  el: viewer.rootElement.value as HTMLElement,
                } as JsonViewerValue);
              }}
              onBracketsClick={(collapsed: boolean) => {
                emit('toggle', { event: undefined, open: !collapsed });
              }}
            />
          </div>
        )}
        {viewer.isEmpty.value ? null : <JsonToolbar onToggle={viewer.applyToggle} />}
        {props.expandable ? (
          <>
            <button
              type="button"
              class={[expandBtnClass, 'json-viewer-expand']}
              title={props.title}
              onClick={viewer.openDialog}
            >
              <Maximize2 size={14} />
            </button>
            <JsonViewerDialog
              ref={viewer.dialogRef}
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
