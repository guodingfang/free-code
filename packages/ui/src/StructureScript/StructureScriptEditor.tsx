import { computed, defineAsyncComponent, defineComponent, ref, type PropType } from 'vue';
import { ElScrollbar, ElSwitch, ElTag } from 'element-plus';
import {
  compileStructureScript,
  runStructureScript,
  type StructureScriptContext,
  type StructureScriptResult,
} from '@free-code/utils';
import { Button } from '../General';
import { Dialog } from '../Dialog';
import {
  actionsClass,
  cardClass,
  cardDescriptionClass,
  cardListClass,
  cardMetaClass,
  cardNameClass,
  contextTitleClass,
  dialogIntroClass,
  dialogIntroCodeClass,
  dialogLeftClass,
  dialogRowClass,
  dialogStatusClass,
  editorWrapClass,
  emptyHintClass,
  footerClass,
  headClass,
  hintClass,
  hintSpacingClass,
  insertChipClass,
  panelClass,
  rightPanelClass,
  scrollContentClass,
  sectionClass,
  sectionHeaderClass,
  sectionTitleClass,
  statusTextClass,
  switchWrapClass,
  tagClass,
  templateHintClass,
  titleClass,
  toneMutedClass,
  toneOkClass,
  toneWarnClass,
  truncateClass,
} from './styles';

/** monaco 静态依赖很大，第一次真正打开弹窗时才下载（异步导入同包内的 CodeEditor，保持分块） */
const CodeEditor = defineAsyncComponent(() => import('../CodeEditor').then((module) => module.CodeEditor));

export type StructureScriptTarget = 'table' | 'chart';

type StatusTone = 'ok' | 'warn' | 'muted';

interface ValidationState {
  tone: StatusTone;
  text: string;
}

const EMPTY_CONTEXT: StructureScriptContext = {
  vars: {},
  apis: {},
  data: undefined,
  rows: undefined,
  base: [],
  props: {},
};

const toneClassOf = (tone: StatusTone): string => {
  if (tone === 'ok') return toneOkClass;
  if (tone === 'warn') return toneWarnClass;
  return toneMutedClass;
};

const truncate = (value: string, limit: number): string => (value.length > limit ? `${value.slice(0, limit)}…` : value);

/** 值的简短展示（变量当前值 / 字段名等），过长截断 */
const previewOf = (value: unknown): string => {
  try {
    const text = JSON.stringify(value);
    return truncate(text === undefined ? String(value) : text, 48);
  } catch {
    return String(value);
  }
};

/** 变量类型小标签用的粗分类 */
const typeOf = (value: unknown): string => {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
};

/**
 * 「结构脚本」编辑器（公共控件，宿主负责提供上下文）。
 *
 * 运行时语义（见 docs/structure-script.md）：脚本是一段 JS 表达式或函数体，求值 / 返回一个
 * 数组，分别等价于 TablePro 的 `columns`、ChartPro 的 `grids`。脚本里可用
 * `vars / apis / data / rows / base / props`；留空 = 使用可视化配置；脚本报错或返回非数组
 * = 运行时回落可视化配置。
 *
 * 组件本身只依赖 props：`modelValue`（已保存的脚本源码）、`target`、`context`（试运行上下文）、
 * `rowKeys`（数据行字段候选）。上下文怎么收集由宿主决定 —— editor 的适配层负责从页面 store
 * 与组件配置里算好再传进来，这样 ui 不需要依赖 `@free-code/store` / `@free-code/components`。
 *
 * 编辑的是草稿：只有「保存」才 emit 新值，取消不影响已保存的脚本。
 */
export const StructureScriptEditor = defineComponent({
  name: 'StructureScriptEditor',
  props: {
    /** 已保存的脚本源码；`''` = 未启用 */
    modelValue: { type: String, default: '' },
    target: { type: String as PropType<StructureScriptTarget>, default: 'table' },
    /** 试运行上下文（与运行时同一口径：数据注入与表达式之后、结构脚本之前） */
    context: { type: Object as PropType<StructureScriptContext>, default: () => EMPTY_CONTEXT },
    /** 数据行字段候选（来自接口返回，脚本里写 rows[0].字段名） */
    rowKeys: { type: Array as PropType<string[]>, default: () => [] },
    /** 区块标题，默认「结构脚本」 */
    title: { type: String, default: '结构脚本' },
    /** 标题下方的一句说明（宿主按所在区块写，例如放在「列配置」里时说明与列的关系） */
    hint: { type: String, default: '' },
    /** 启停开关：`false` = 停用（脚本保留、不执行）；缺省视为启用（老页面没有这个键） */
    enabled: { type: Boolean, default: true },
  },
  emits: ['update:modelValue', 'update:enabled'],
  setup(props, { emit }) {
    const isTable = computed(() => props.target !== 'chart');
    const valueKey = computed<'columns' | 'grids'>(() => (isTable.value ? 'columns' : 'grids'));
    const itemWord = computed(() => (isTable.value ? '列' : '图表'));

    const savedSource = computed(() => String(props.modelValue ?? ''));
    const hasScript = computed(() => Boolean(savedSource.value.trim()));
    /** 有脚本 + 未停用 = 真正参与渲染 */
    const enabledFlag = computed(() => props.enabled !== false);
    const active = computed(() => hasScript.value && enabledFlag.value);
    const visible = ref(false);
    const draft = ref('');
    const codeEditorRef = ref<{ insertAtCursor: (text: string) => void }>();

    const context = computed<StructureScriptContext>(() => props.context || EMPTY_CONTEXT);

    /** 结构摘要：表格报列数，图表报图表数与系列数 */
    const summaryOf = (value: any[]): string => {
      if (isTable.value) return `返回 ${value.length} ${itemWord.value}`;
      const seriesCount = value.reduce(
        (total, grid) => total + (Array.isArray(grid?.series) ? grid.series.length : 0),
        0,
      );
      return `返回 ${value.length} 个图表 · ${seriesCount} 个系列`;
    };

    /** 校验只有两级：先编译（语法），再用当前上下文试运行一次（是否返回数组） */
    const validate = (source: string, scriptContext: StructureScriptContext): ValidationState => {
      const code = String(source ?? '').trim();
      if (!code) {
        return { tone: 'muted', text: '未启用：留空时使用上面的可视化配置。' };
      }
      const compiled = compileStructureScript(code);
      if (compiled.error) {
        return { tone: 'warn', text: `语法错误：${compiled.error.message || '无法编译'}` };
      }
      const result: StructureScriptResult = runStructureScript(code, scriptContext);
      if (result.error) return { tone: 'warn', text: `运行错误：${result.error.message}` };
      return { tone: 'ok', text: summaryOf(result.value || []) };
    };

    const savedValidation = computed(() => validate(savedSource.value, context.value));
    const draftValidation = computed(() => (visible.value ? validate(draft.value, context.value) : null));

    /**
     * 面板状态：未填写 / 已停用 / 启用（成功或报错）。
     * 停用时不再试运行 —— 脚本不参与渲染，报错没有意义；错误仍在弹窗里实时校验。
     */
    const savedState = computed<{ type: 'success' | 'warning' | 'info'; tag: string; tone: StatusTone; text: string }>(
      () => {
        if (!hasScript.value) {
          return { type: 'info', tag: '未启用', tone: 'muted', text: '未启用：留空时使用上面的可视化配置。' };
        }
        if (!enabledFlag.value) {
          return {
            type: 'info',
            tag: '已停用',
            tone: 'muted',
            text: '已停用：脚本保留但不执行，使用上面的可视化配置。',
          };
        }
        const validation = savedValidation.value;
        if (validation.tone === 'ok') return { type: 'success', tag: '已启用', tone: 'ok', text: validation.text };
        if (validation.tone === 'warn') return { type: 'warning', tag: '有错误', tone: 'warn', text: validation.text };
        return { type: 'info', tag: '未启用', tone: 'muted', text: validation.text };
      },
    );

    const openDialog = () => {
      draft.value = savedSource.value;
      visible.value = true;
    };

    const closeDialog = () => {
      visible.value = false;
    };

    const saveDraft = () => {
      emit('update:modelValue', draft.value.trim() ? draft.value : '');
      visible.value = false;
    };

    const clearScript = () => {
      emit('update:modelValue', '');
    };

    /** 启停只动开关，不碰脚本源码：停用后源码仍在页面数据里 */
    const setEnabled = (value: boolean) => {
      emit('update:enabled', value);
    };

    const insert = (text: string) => {
      codeEditorRef.value?.insertAtCursor(text);
    };

    const insertTemplate = () => {
      insert(
        isTable.value
          ? "// 表达式：求值结果就是最终列；需要 if / else 时改写函数体（return [...]）\nvars.isPrice ? base : base.filter((column) => !['cap', 'dnap'].includes(column.field))\n"
          : "// 表达式：求值结果就是最终图表数组\nvars.isPrice\n  ? base\n  : base.map((grid) => ({\n      ...grid,\n      series: grid.series.filter((series) => !['cap', 'dnap'].includes(series.field)),\n    }))\n",
      );
    };

    const variableItems = computed(() =>
      Object.entries(context.value.vars || {}).map(([name, value]) => ({
        name,
        type: typeOf(value),
        preview: previewOf(value),
      })),
    );

    /** 上下文对象：名字 + 类型 + 一句人话说明（写脚本时最常被问「这是什么」的就是这四个） */
    const contextObjects = computed(() => [
      {
        name: 'base',
        kind: '数组',
        description: isTable.value
          ? '上面可视化配置生成的列数组快照，适合在它基础上增删列'
          : '上面可视化配置生成的图表数组快照，适合在它基础上增删系列',
      },
      { name: 'data', kind: '接口返回', description: '接口的原始 data，例如 { list: [...] }' },
      { name: 'apis', kind: '对象', description: '所有数据源的状态：{ 接口ID: { data, loading, error } }' },
      { name: 'props', kind: '对象', description: '当前组件的其它属性，如 dataField / xField / loading' },
    ]);

    const variablesHint = computed(() =>
      variableItems.value.length ? '' : '当前页面还没有变量，脚本里读取 vars.xxx 会得到 undefined。',
    );

    const rowsHint = computed(() => (props.rowKeys.length ? '' : '暂无数据行：rows 为 undefined，使用前请先判空。'));

    const contextCard = (
      key: string,
      title: string,
      meta: string,
      tagText: string,
      insertText: string,
      description?: string,
    ) => (
      <button key={key} type="button" class={cardClass} title={`插入 ${insertText}`} onClick={() => insert(insertText)}>
        <span class={cardNameClass}>
          <span class={truncateClass}>{title}</span>
          {tagText ? (
            <ElTag size="small" type="info" class={tagClass}>
              {tagText}
            </ElTag>
          ) : null}
        </span>
        {description ? (
          <span class={cardDescriptionClass}>{description}</span>
        ) : (
          <span class={cardMetaClass}>{meta}</span>
        )}
        <span class={[insertChipClass, 'structure-script-chip']}>插入</span>
      </button>
    );

    const dialogBody = () => (
      <div class={dialogRowClass}>
        <div class={dialogLeftClass}>
          <div class={dialogIntroClass}>
            写一个表达式，求值结果就是最终的{isTable.value ? '列数组' : '图表数组'}，例如{' '}
            <code class={dialogIntroCodeClass}>vars.isPrice ? [ … ] : [ … ]</code>
            ；需要 if / else 时也可以写函数体（用 return）。留空 = 使用可视化配置。
            {hasScript.value && !enabledFlag.value ? (
              <span> 当前已停用：保存只更新脚本内容，回到面板重新启用后才生效。</span>
            ) : null}
          </div>
          <div class={editorWrapClass}>
            <CodeEditor
              ref={codeEditorRef}
              v-model={draft.value}
              language="javascript"
              height="100%"
              expandable={false}
            />
          </div>
        </div>
        <div class={rightPanelClass} data-structure-panel>
          <ElScrollbar style="position: absolute; inset: 0;" always data-structure-scroll>
            <div class={scrollContentClass} data-structure-context>
              <div class={contextTitleClass}>可用上下文</div>
              <div class={[hintClass, hintSpacingClass]}>点击卡片把名字插入到光标处；也可以直接写 ctx.vars.xxx。</div>

              <div class={[sectionHeaderClass, sectionClass]}>
                <span class={sectionTitleClass}>页面变量</span>
                <span class={hintClass}>vars · {variableItems.value.length} 项</span>
              </div>
              <div class={[hintClass, hintSpacingClass]}>脚本里写 vars.变量名 读当前值；变量变化会自动重算结构。</div>
              {variablesHint.value ? <div class={emptyHintClass}>{variablesHint.value}</div> : null}
              <div class={cardListClass}>
                {variableItems.value.map((item) =>
                  contextCard(
                    item.name,
                    item.name,
                    `vars.${item.name} = ${item.preview}`,
                    item.type,
                    `vars.${item.name}`,
                  ),
                )}
              </div>

              <div class={[sectionHeaderClass, sectionClass]}>
                <span class={sectionTitleClass}>数据行字段</span>
                <span class={hintClass}>rows · {props.rowKeys.length} 项</span>
              </div>
              <div class={[hintClass, hintSpacingClass]}>
                rows 是接口返回里按 dataField 取出的行数组；点字段插入 rows[0].字段名。
              </div>
              {rowsHint.value ? <div class={emptyHintClass}>{rowsHint.value}</div> : null}
              <div class={cardListClass}>
                {props.rowKeys.map((key) => contextCard(key, key, `rows[0].${key}`, '', `rows[0].${key}`))}
              </div>

              <div class={[sectionHeaderClass, sectionClass]}>
                <span class={sectionTitleClass}>上下文对象</span>
                <span class={hintClass}>固定名字</span>
              </div>
              <div class={cardListClass}>
                {contextObjects.value.map((item) =>
                  contextCard(item.name, item.name, '', item.kind, item.name, item.description),
                )}
              </div>

              <div class={[sectionHeaderClass, sectionClass]}>
                <span class={sectionTitleClass}>插入片段</span>
              </div>
              <div class={hintSpacingClass}>
                <Button size="small" onClick={insertTemplate}>
                  生成{isTable.value ? '列' : '图表'}模板
                </Button>
              </div>
              <div class={templateHintClass}>
                {isTable.value
                  ? '表达式求值（或 return）的结果就是最终列；base 是上面可视化配置的列数组。'
                  : '表达式求值（或 return）的结果就是最终结构；base 是上面可视化配置的图表数组。'}
              </div>
              <div class={[hintClass, hintSpacingClass]}>
                脚本里还能用 data（接口原始返回）与 props（组件其它属性）。
              </div>
            </div>
          </ElScrollbar>
        </div>
      </div>
    );

    const footer = () => (
      <div class={footerClass}>
        <Button onClick={closeDialog}>取消</Button>
        <Button onClick={() => (draft.value = '')}>清空</Button>
        <Button type="primary" onClick={saveDraft}>
          保存
        </Button>
      </div>
    );

    return () => (
      <div class={panelClass} data-structure-script>
        <div class={headClass}>
          <span class={titleClass}>{props.title}</span>
          <span
            class={switchWrapClass}
            title={
              !hasScript.value
                ? '先编辑并保存脚本，才能启用'
                : active.value
                  ? '停用：保留脚本，但不再参与渲染'
                  : '启用：按脚本生成结构'
            }
          >
            <ElSwitch
              modelValue={active.value}
              size="small"
              disabled={!hasScript.value}
              onUpdate:modelValue={(value: string | number | boolean) => setEnabled(Boolean(value))}
            />
          </span>
          <ElTag size="small" type={savedState.value.type} class={tagClass}>
            {savedState.value.tag}
          </ElTag>
          <span class={[statusTextClass, toneClassOf(savedState.value.tone)]}>{savedState.value.text}</span>
        </div>
        {props.hint ? <div class={hintClass}>{props.hint}</div> : null}
        <div class={actionsClass}>
          <Button size="small" type="primary" onClick={openDialog}>
            编辑脚本
          </Button>
          {hasScript.value ? (
            <Button size="small" onClick={clearScript}>
              清除
            </Button>
          ) : null}
        </div>

        <Dialog
          modelValue={visible.value}
          onUpdate:modelValue={(value: boolean) => (visible.value = value)}
          title={`结构脚本 · ${isTable.value ? '表格列' : '图表结构'}`}
          width="1200px"
          align-center
          scrollable={false}
          destroyOnClose
          v-slots={{ footer }}
        >
          {dialogBody()}
          {draftValidation.value ? (
            <div class={[dialogStatusClass, toneClassOf(draftValidation.value.tone)]}>{draftValidation.value.text}</div>
          ) : null}
        </Dialog>
      </div>
    );
  },
});

export default StructureScriptEditor;
