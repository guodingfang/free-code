import { computed, defineAsyncComponent, defineComponent, h, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElIcon, ElScrollbar, ElTreeSelect } from 'element-plus';
import { ArrowDown, DataLine, Document, Download, Setting, SetUp, Upload } from '@element-plus/icons-vue';
import { Button, ContractEditor, Dialog, InterceptorOnion, InterceptorRuleList } from '@free-code/ui';
import { countAll, varExpr, type ContextCandidate } from '@free-code/ui/interceptor';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { useDataStore, usePageStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import { cn } from '@/utils/cn';
import { confirmDelete } from '@/utils/confirm';
import ApiArgsEditor, { apiArgDefaultMode, apiArgsToRows, hasApiArgs, rowsToApiArgs } from '@/components/ApiArgsEditor';
import type { ApiArgRow } from '@/components/ApiArgsEditor';
import VariableWriteEditor, {
  leafPathsOf,
  resolveVariableWrites,
  variableSeedOf,
} from '@/components/VariableWriteEditor';
import { mergeContract, payloadOfApi, scanConsumedOfApi } from '@free-code/contract';
import { get, set, toPath } from 'lodash-es';
import type {
  AfterRequestRule,
  ApiContract,
  ApiDefinition,
  ApiSourceType,
  ComItemType,
  ContractField,
  RequestInterceptors,
  VariableWriteRule,
} from '@free-code/types';

/** monaco 静态依赖（dev 下单文件 17MB+）首屏用不到，第一次真正渲染编辑器时才下载 */
const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));

const SOURCE_TYPES: { value: ApiSourceType; label: string }[] = [
  { value: 'api', label: '接口 (api)' },
  { value: 'static', label: '静态数据 (static)' },
  { value: 'expression', label: '表达式 (expression)' },
  { value: 'database', label: '数据库 (database)' },
];

const METHODS = ['GET', 'POST', 'PUT', 'DELETE'];

type ApiPanelKey = 'basic' | 'request' | 'response' | 'interceptor' | 'contract' | 'content';

interface ApiPanelSection {
  key: ApiPanelKey;
  label: string;
  description: string;
  icon: any;
  count?: number;
}

/**
 * 左右布局：左侧纵向导航 + 右侧内容面板，外层收进一张带细边框的卡片。
 * 与 admin 新建样式集弹框的 TokenEditor 同一套结构：
 * 导航栏是次级面（bg-background-subtle）+ 右侧分隔线，内容区留白独立滚动，
 * 让「左导航 / 右内容」靠底色差与 1px 分隔线一眼分开，而不是浮在同一个白面上。
 *
 * 高度链条：Dialog 固定高度 → 正文 contentClass（flex 列）→ 这张卡片吃满剩余高度。
 * 左导航只在自己的栏位里滚（导航项少时不动），右侧面板独立竖向滚动 —— 两者互不影响，
 * 也不会把整张卡片滚出弹窗（Dialog 用 scrollable={false}，正文不再套外层滚动区）。
 */
const layoutClass = 'flex flex-1 basis-0 min-h-0 overflow-hidden rounded-lg border border-border-light';

const navClass = 'w-[184px] shrink-0 border-r border-border-light bg-background-subtle';

const navInnerClass = 'p-1.5';

const navItemClass =
  'mb-0.5 flex w-full cursor-pointer items-center gap-2 rounded-base border-0 bg-transparent px-2 py-[7px] text-left text-[13px] text-foreground-secondary transition-colors duration-150 hover:bg-background-hover hover:text-foreground-emphasis [&_.nav-icon]:flex [&_.nav-icon]:text-[15px] [&_.nav-icon_svg]:size-[15px]';

// 选中态挂在 data-active 变体上：属性选择器权重高于基础 hover，避免同一层 utility 互相覆盖
const navItemActiveClass =
  'data-[active=true]:bg-primary/[0.12] data-[active=true]:font-medium data-[active=true]:text-primary data-[active=true]:hover:bg-primary/[0.12] data-[active=true]:hover:text-primary';

const navCountClass = 'ml-auto text-[11px] tabular-nums';

const panelClass = 'flex-1 basis-0 min-w-0 min-h-0 flex flex-col';

const panelHeadClass = 'flex items-start justify-between shrink-0 gap-4 px-4 pt-3.5 pb-3 border-b border-border-light';
const panelTitleClass = 'text-[15px] font-semibold leading-[22px] text-[var(--el-text-color-primary)]';
const panelDescClass = 'mt-0.5 text-[12px] leading-[18px] text-[var(--el-text-color-secondary)]';
const panelExtraClass = 'shrink-0 flex items-center gap-2';
/** 右侧内容滚动区：用 ElScrollbar（与 admin 弹框同一套细滚动条），不再用原生 overflow */
const panelScrollClass = 'flex-1 basis-0 min-h-0 [&_.el-scrollbar__bar.is-horizontal]:h-1.5!';
const panelBodyClass = 'px-4 pt-3.5 pb-4';
const panelFormClass =
  '[&_.el-form-item]:mb-3.5! [&_.el-form-item__label]:text-[13px]! [&_.el-form-item__label]:text-[var(--el-text-color-regular)]!';

const idChipClass =
  "font-['JetBrains_Mono',Consolas,Menlo,monospace] text-[11px] leading-[18px] px-1.5 rounded text-[var(--el-text-color-secondary)] bg-[var(--el-bg-color)] border border-[var(--el-border-color-lighter)] whitespace-nowrap";

const interceptorPanelClass = 'flex flex-col gap-3';

/** 入参 Tab 的「请求参数 / 静态参数」区块 */
const argsBlockClass = 'mt-4.5 pt-3 border-t border-[var(--el-border-color-lighter)]';
const argsTitleClass = 'text-[13px] font-semibold text-[var(--el-text-color-primary)]';
const panelHintClass = 'mt-1 mb-2 text-[12px] leading-[18px] text-[var(--el-text-color-secondary)]';

const previewCardClass = 'border border-[var(--el-border-color-lighter)] rounded-lg overflow-hidden';
const previewHeadClass =
  'flex items-center gap-2 min-h-9 px-3 cursor-pointer select-none bg-[var(--el-fill-color-lighter)] hover:bg-[var(--el-fill-color-light)]';
const previewTitleClass = 'text-[13px] font-semibold text-[var(--el-text-color-primary)]';
const previewHintClass = 'text-[12px] text-[var(--el-text-color-secondary)]';
const previewToggleClass = 'ml-auto inline-flex items-center gap-0.5 text-[12px] text-[var(--el-text-color-secondary)]';
const chevronClass = (open: boolean) => cn('transition-transform duration-200', open ? 'rotate-180' : 'rotate-0');
const previewBodyClass = 'px-3 pt-2.5 pb-3';

const readonlyBadgeClass =
  'text-[12px] leading-[18px] rounded-[3px] px-1.5 text-[var(--el-color-warning)] bg-[rgba(230,162,60,0.14)]';

const footerClass = 'flex items-center justify-between gap-3';
const footerMetaClass = 'flex items-center gap-2 min-w-0 text-[12px] text-[var(--el-text-color-secondary)]';
const footerActionsClass = 'flex items-center gap-2 shrink-0';

interface ApiForm {
  id: string;
  name: string;
  description: string;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  /** 接口级请求参数（编辑器行草稿；保存时转成 definition.requestArgs） */
  requestArgs: ApiArgRow[];
  /** 自动加载挂载组件 id；'' = 页面加载（默认） */
  autoLoadElementId: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params: string;
  body: string;
  resultCode: string;
  resultCodeValue: string;
  resultData: string;
  resultMsg: string;
  /** 返回数据 → 页面变量的字段级映射（编辑器行草稿；保存时转成 definition.variableWrites） */
  variableWrites: VariableWriteRule[];
  data: string;
  expression: string;
  connection: string;
  sql: string;
}

const createEmptyForm = (): ApiForm => ({
  id: '',
  name: '',
  description: '',
  sourceType: 'api',
  autoLoad: false,
  requestArgs: [],
  autoLoadElementId: '',
  url: '',
  method: 'GET',
  params: '',
  body: '',
  resultCode: 'code',
  resultCodeValue: '0',
  resultData: 'data',
  resultMsg: 'msg',
  variableWrites: [],
  data: '',
  expression: '',
  connection: '',
  sql: '',
});

/**
 * 数据源新增/编辑弹框。
 * - modelValue 控制显隐；data 为 null 时是「新增」，否则是「编辑」
 * - sourceType='api' 时：左侧分区导航（基础信息 / 入参 / 出参 / 拦截器 / VO·DTO 契约），
 *   右侧展示当前分区；各段为独立 FormList，保存时按序聚合校验、失败自动切到对应分区；
 *   其余类型为「基础信息 / 数据内容」两个分区
 * - 契约仅随接口源保存；reference（只读）时契约区展示「来自模块 · 只读」
 */
export default defineComponent({
  name: 'ApiDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    data: { type: Object as PropType<ApiDefinition | null>, default: null },
    readonly: { type: Boolean, default: false },
    /** readonly 时仍放开契约 Tab 编辑（reference 模块接口：wire 字段跟随模块只读，VO/DTO 契约按页面维护） */
    editableContract: { type: Boolean, default: false },
    /** 打开时默认激活的 Tab：request / response / interceptor / contract */
    initialTab: { type: String, default: 'request' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const dataStore = useDataStore();
    /** api 分支按「公共区 / 入参 / 出参」拆成多段 FormList，各自独立校验（保存时按序聚合） */
    const formRefCommon = ref<{ validate: () => Promise<any> }>();
    const formRefRequest = ref<{ validate: () => Promise<any> }>();
    const formRefResponse = ref<{ validate: () => Promise<any> }>();
    const formRefExtra = ref<{ validate: () => Promise<any> }>();
    const isEdit = ref(false);
    const form = reactive<ApiForm>(createEmptyForm());
    /** api 分支当前激活 Tab：request(入参) / response(出参) / interceptor(拦截器) / contract(VO·DTO 契约) */
    const activeTab = ref(props.initialTab || 'request');
    /** 出参契约草稿（仅 sourceType='api' 有效；由 ContractEditor 双向维护） */
    const contractDraft = ref<ApiContract | null>(null);
    /** 本接口前置/后置拦截器草稿（仅 api + 非 reference 编辑；reference 模块权威只读不落草稿） */
    const interceptorsDraft = ref<RequestInterceptors | null>(null);
    /** reference 页面本地「追加后置」草稿（after 规则数组；随页面保留、不上传模块） */
    const overlayAfterDraft = ref<AfterRequestRule[] | null>(null);

    /** reference：wire 字段（含 interceptors）归属模块，页面只读；仅契约 + 追加后置按页面维护 */
    const isReference = computed(() => props.data?.source?.mode === 'reference' && !!props.data?.source?.moduleId);
    /** snapshot：从模块导入的副本，与模块断开、L3 拦截器等字段按本页维护（可改） */
    const isSnapshot = computed(() => props.data?.source?.mode === 'snapshot');
    /**
     * L1 的归属模块：reference 数据源用它自己的模块；自建接口用页面的归属模块
     * （模块上下文统一来自 `GET /modules/detail`，页面详情不再带模块数据）。
     */
    const moduleScopeId = computed(() => {
      if (isReference.value) return String((props.data!.source as any).moduleId);
      return pageStore.moduleId ? String(pageStore.moduleId) : '';
    });
    /** L1 模块拦截器（模块顶层单个 Object，不区分环境）；没有模块上下文时为 null */
    const moduleInterceptors = computed<RequestInterceptors | null>(() => {
      if (!moduleScopeId.value) return null;
      return dataStore.moduleInterceptors[moduleScopeId.value] ?? {};
    });
    /** L1 归属说明：页面模块的 L1 对本页所有接口生效；引用了别的模块的数据源只对它自己生效 */
    const moduleL1Hint = computed(() => {
      if (isReference.value && moduleScopeId.value !== String(pageStore.moduleId ?? '')) {
        return '来自该数据源所属模块的配置，仅对本数据源生效';
      }
      return pageStore.moduleName
        ? `来自模块「${pageStore.moduleName}」的配置，对本页所有接口生效`
        : '来自页面归属模块的配置，对本页所有接口生效';
    });
    /** L2 页面全局拦截器（始终有槽位，可能为空） */
    const pageInterceptors = computed<RequestInterceptors | null>(() => pageStore.config?.props?.interceptors ?? {});
    /** L3 接口拦截器（reference 时=模块快照只读；非 reference=编辑草稿实时） */
    const interfaceInterceptors = computed<RequestInterceptors | null>(() =>
      isReference.value ? (props.data?.interceptors ?? {}) : (interceptorsDraft.value ?? {}),
    );

    /**
     * 拦截器规则表单「可用变量」面板的页面级候选（vars / apis）。
     * 静态候选（env / data / raw / row / index / sessionStorage / localStorage）由 ui 包自带，
     * 这里只补需要 pageStore 才拿得到的那部分。
     * 命名规则与 EventActionDialog 的变量选择器一致：中文/特殊字符名走括号下标，避免 vars.2 被当成小数。
     */
    const interceptorContextCandidates = computed<ContextCandidate[]>(() => {
      const list: ContextCandidate[] = [];
      (pageStore.variables || []).forEach((variable) => {
        list.push({ label: variable.name, expr: varExpr(variable.name), group: '全局变量' });
      });
      Object.keys(pageStore.apis || {}).forEach((apiId) => {
        list.push({ label: apiId, expr: `{{ apis.${apiId}.data }}`, group: '数据源' });
      });
      return list;
    });

    /** 契约可编辑：仅 api 类型放开（static/expression/database 无契约概念，reference 仍是纯查看） */
    const canEditContract = computed(() => props.editableContract && form.sourceType === 'api');
    /** 整窗纯查看（契约也锁）才叫「查看」；reference 放开契约编辑时走编辑语义（显示保存） */
    const viewOnly = computed(() => props.readonly && !canEditContract.value);
    const contractReadonly = computed(() => props.readonly && !canEditContract.value);

    const title = computed(() => {
      if (viewOnly.value) return '查看数据源';
      return isEdit.value ? '编辑数据源' : '新增数据源';
    });

    /** 挂载组件树节点（ElTreeSelect 的 data） */
    interface MountTreeNode {
      value: string;
      label: string;
      children?: MountTreeNode[];
    }

    /** 页面组件树（含具名插槽）→ 挂载组件树：保留层级，方便按结构定位要挂载到哪个组件 */
    const pageElementTree = computed<MountTreeNode[]>(() => {
      const build = (elements: ComItemType[] | undefined): MountTreeNode[] =>
        (elements || []).map((element) => {
          const elementName = pageStore.elementsMap[element.id]?.name || element.name || element.type;
          const children = [
            ...build(element.elements),
            ...(element.slots || []).flatMap((slot) => build(slot.elements)),
          ];
          return {
            value: element.id,
            label: `${elementName}（${element.type}）`,
            ...(children.length ? { children } : {}),
          };
        });
      return build(pageStore.elements);
    });

    /** 树里所有组件 id：判断挂载绑定是否悬空 */
    const pageElementIds = computed(() => {
      const ids = new Set<string>();
      const walk = (nodes: MountTreeNode[]) =>
        nodes.forEach((node) => {
          ids.add(node.value);
          walk(node.children || []);
        });
      walk(pageElementTree.value);
      return ids;
    });

    /** 当前挂载组件 id（空串 = 页面加载）：树选择清空时可能写 undefined，统一按空串处理 */
    const currentAutoLoadElementId = computed(() => (form.autoLoadElementId || '').trim());

    /** 「挂载组件」树：当前值已不在树里时补一个根节点，让悬空绑定可见、可清除 */
    const autoLoadElementTree = computed<MountTreeNode[]>(() => {
      const current = currentAutoLoadElementId.value;
      if (current && !pageElementIds.value.has(current)) {
        return [{ value: current, label: `已失效组件（${current}）` }, ...pageElementTree.value];
      }
      return pageElementTree.value;
    });

    /** 绑定的组件已被删除：运行时不会自动加载，基础信息里给出提示 */
    const autoLoadElementMissing = computed(
      () =>
        form.autoLoad && !!currentAutoLoadElementId.value && !pageElementIds.value.has(currentAutoLoadElementId.value),
    );

    /** 公共识别字段（始终显示在 Tab 上方，跨类型可见） */
    const commonSchema = computed<FormSchemaItem[]>(() => {
      const isReadonly = props.readonly;
      const items: FormSchemaItem[] = [
        {
          value: 'name',
          label: '数据源名称',
          type: 'input',
          required: true,
          placeholder: '数据源名称',
          props: { disabled: isReadonly },
        },
        {
          value: 'sourceType',
          label: '类型',
          type: 'select',
          required: true,
          options: SOURCE_TYPES,
          props: { disabled: isReadonly },
        },
        {
          value: 'description',
          label: '备注',
          type: 'input',
          placeholder: '备注信息（可选）',
          props: { disabled: isReadonly },
        },
        {
          value: 'autoLoad',
          label: '自动加载',
          type: 'switch',
          options: [
            { value: true, label: '是' },
            { value: false, label: '否' },
          ],
          props: { disabled: isReadonly },
        },
      ];
      // 挂载组件只在开启自动加载时出现：不选 = 页面初始化队列（存量语义），选了 = 等该组件挂载
      if (form.autoLoad) {
        // 用树选择（见下方 autoLoadElementId 插槽），保留组件树层级
        items.push({ value: 'autoLoadElementId', label: '挂载组件' });
      }
      return items;
    });

    /** body 型请求方法（运行时 POST/PUT/DELETE 默认把动态参数放 body）；大小写容错，兼容模块导入的小写 method */
    const isBodyMethod = () => ['POST', 'PUT', 'DELETE'].includes((form.method || '').toUpperCase());

    /** Tab① 入参：请求怎么发（静态基础值单独成段，见 staticArgsSchema） */
    const apiRequestSchema = computed<FormSchemaItem[]>(() => {
      const isReadonly = props.readonly;
      return [
        {
          value: 'url',
          label: '接口地址',
          type: 'input',
          required: true,
          placeholder: '接口地址 url',
          props: { disabled: isReadonly },
        },
        {
          value: 'method',
          label: '请求方式',
          type: 'select',
          options: METHODS.map((method) => ({ value: method, label: method })),
          props: { disabled: isReadonly },
        },
      ];
    });

    /** 静态基础值（原 Query / Body JSON）：作为请求模板，请求参数同名时被覆盖 */
    const staticArgsSchema = computed<FormSchemaItem[]>(() => {
      const items: FormSchemaItem[] = [{ value: 'params', label: 'Query 参数', placeholder: 'URL 查询串（JSON）' }];
      if (isBodyMethod()) items.push({ value: 'body', label: 'Body 请求体', placeholder: '请求体（JSON）' });
      return items;
    });

    /**
     * Tab② 出参：信封字段怎么解析。
     * 「返回数据写入页面变量」是字段级映射（可多条），单独用 VariableWriteEditor 渲染，
     * 不放进 FormList —— 每行有来源 / 变量 / 字段三个下拉，表单控件承载不了。
     */
    const apiResponseSchema = computed<FormSchemaItem[]>(() => {
      const isReadonly = props.readonly;
      return [
        { value: 'resultCode', label: '状态码字段 code', type: 'input', props: { disabled: isReadonly } },
        { value: 'resultCodeValue', label: '成功值 codeValue', type: 'input', props: { disabled: isReadonly } },
        { value: 'resultData', label: '数据字段 data', type: 'input', props: { disabled: isReadonly } },
        { value: 'resultMsg', label: '错误信息字段 msg', type: 'input', props: { disabled: isReadonly } },
      ];
    });

    /** 非 api 类型的追加字段段（static / expression / database） */
    const extraSchema = computed<FormSchemaItem[]>(() => {
      const isReadonly = props.readonly;
      switch (form.sourceType) {
        case 'static':
          return [{ value: 'data', label: '静态数据', placeholder: '静态数据（JSON）' }];
        case 'expression':
          return [{ value: 'expression', label: '表达式', placeholder: '表达式（如 {{ apis.a.data }}）' }];
        case 'database':
          return [
            {
              value: 'connection',
              label: '数据源连接',
              type: 'input',
              placeholder: '数据源连接名 connection',
              props: { disabled: isReadonly },
            },
            { value: 'sql', label: '查询语句', placeholder: '查询语句 sql' },
          ];
        default:
          return [];
      }
    });

    const parseJson = (text: string): any => {
      if (!text.trim()) return undefined;
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    };

    const init = () => {
      activeTab.value = props.initialTab || 'request';
      if (props.data) {
        Object.assign(form, createEmptyForm(), {
          id: props.data.id,
          name: props.data.name,
          description: props.data.description || '',
          sourceType: props.data.sourceType,
          autoLoad: props.data.autoLoad,
          // 存量页面把参数存在 autoLoadParams：读出来继续编辑，保存时迁移到 requestArgs
          requestArgs: apiArgsToRows(
            props.data.requestArgs ?? props.data.autoLoadParams,
            apiArgDefaultMode(props.data.method || 'GET'),
          ),
          autoLoadElementId: props.data.autoLoadElementId || '',
          url: props.data.url || '',
          method: props.data.method || 'GET',
          params: props.data.params ? JSON.stringify(props.data.params, null, 2) : '',
          body: props.data.body != null ? JSON.stringify(props.data.body, null, 2) : '',
          resultCode: props.data.result?.code ?? 'code',
          resultCodeValue: String(props.data.result?.codeValue ?? 0),
          resultData: props.data.result?.data ?? 'data',
          resultMsg: props.data.result?.msg ?? 'msg',
          // 存量单变量写法（writeToVariable + variableName）读成一条「整体写入」规则，
          // 用户保存一次即迁移为 variableWrites
          variableWrites: props.data.variableWrites?.length
            ? props.data.variableWrites.map((rule) => ({ ...rule }))
            : props.data.writeToVariable && props.data.variableName?.trim()
              ? [{ variable: props.data.variableName.trim() }]
              : [],
          data: props.data.data != null ? JSON.stringify(props.data.data, null, 2) : '',
          expression: props.data.expression || '',
          connection: props.data.connection || '',
          sql: props.data.sql || '',
        });
        contractDraft.value = props.data.contract ? clone(props.data.contract) : null;
        interceptorsDraft.value = props.data.interceptors ? clone(props.data.interceptors) : null;
        overlayAfterDraft.value = props.data.interceptorAfter ? clone(props.data.interceptorAfter) : null;
        isEdit.value = true;
      } else {
        Object.assign(form, createEmptyForm(), { id: createId('api', 6) });
        contractDraft.value = null;
        interceptorsDraft.value = null;
        overlayAfterDraft.value = null;
        isEdit.value = false;
      }
      // 初始分区兜底：入参/出参等只对 api 存在；非 api 直接落到数据内容
      if (!sections.value.some((section) => section.key === activeTab.value)) {
        activeTab.value = form.sourceType === 'api' ? 'request' : 'content';
      }
    };

    /** 打开接口时拉一次模块详情：admin 里刚改的 L1 / 环境配置不用整页刷新就能看到 */
    const refreshModuleL1 = () => {
      if (!moduleScopeId.value) return;
      void pageStore.refreshModuleContext(moduleScopeId.value);
    };

    // 打开时初始化草稿
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        init();
        refreshModuleL1();
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    /** 由表单草稿构造 ApiDefinition（不含契约；契约由 contractDraft 独立带出） */
    const toDef = (): ApiDefinition => {
      const definition: ApiDefinition = {
        id: form.id,
        name: form.name || form.id,
        description: form.description?.trim() || undefined,
        sourceType: form.sourceType,
        autoLoad: form.autoLoad,
      };
      // 快照的出处要留着：reference 走 clone 分支不到这里，而 snapshot 保存时若丢了
      // `source.mode='snapshot' / moduleId`，这条数据源就退化成普通自建接口，
      // 「从模块导入」的出处与后续按模块重置快照都无从判断。
      if (props.data?.source?.mode === 'snapshot') definition.source = props.data.source;
      // 自动加载挂载组件：对所有类型生效（关闭 autoLoad 时也保存，重新开启不丢）。
      // 空串 = 页面初始化后进入页面队列，不写字段。
      const autoLoadElementId = currentAutoLoadElementId.value;
      if (autoLoadElementId) definition.autoLoadElementId = autoLoadElementId;
      if (form.sourceType === 'api') {
        definition.url = form.url;
        definition.method = form.method;
        definition.params = parseJson(form.params);
        // body 只在 body 型方法下携带（与运行时 isBodyMethod 一致；GET 无 body 概念）
        if (isBodyMethod() && form.body.trim()) definition.body = parseJson(form.body);
        definition.result = {
          code: form.resultCode || 'code',
          codeValue: Number(form.resultCodeValue) || 0,
          data: form.resultData || 'data',
          msg: form.resultMsg || 'msg',
        };
        // 编辑时保留表单未承载的既有字段（mockData 是样例推断的来源之一，不能丢）
        if (props.data?.mockData !== undefined) definition.mockData = props.data.mockData;
        // 接口级请求参数：接口是唯一来源（自动加载 / 组件绑定 / 事件调用共用），
        // 与 autoLoad 开关无关，始终保存；清空即删除该字段。
        const requestArgs = rowsToApiArgs(form.requestArgs, apiArgDefaultMode(form.method));
        if (hasApiArgs(requestArgs)) definition.requestArgs = requestArgs;
      } else if (form.sourceType === 'static') {
        definition.data = parseJson(form.data);
      } else if (form.sourceType === 'expression') {
        definition.expression = form.expression;
      } else if (form.sourceType === 'database') {
        definition.connection = form.connection;
        definition.sql = form.sql;
      }
      return definition;
    };

    const responseSample = computed<unknown>(() => {
      if (form.sourceType !== 'api') return undefined;
      // 与契约推断同一套样例口径：运行时已加载数据 → mockData → 静态 data（已解信封）
      return payloadOfApi(toDef(), dataStore.states?.[form.id]?.data);
    });

    /** 契约出参字段树 → 路径候选（对象下钻，数组 / 标量视为叶子） */
    const contractPathsOf = (fields: ContractField[] | undefined, prefix = '', depth = 0): string[] => {
      if (!fields?.length || depth > 4) return [];
      return fields.flatMap((field) => {
        const name = (field.name || '').trim();
        if (!name) return [];
        const path = prefix ? `${prefix}.${name}` : name;
        if (field.type === 'object' && field.properties?.length)
          return contractPathsOf(field.properties, path, depth + 1);
        return [path];
      });
    };

    /**
     * 「取返回值」候选：响应 data 的字段路径。
     * 样例 + 契约合并 —— 没跑过接口也能从契约里选；都为空时仍可直接手输路径。
     */
    const sourceOptions = computed<string[]>(() => {
      const paths: string[] = [];
      const push = (path: string) => {
        const trimmed = (path || '').trim();
        if (trimmed && !paths.includes(trimmed)) paths.push(trimmed);
      };
      leafPathsOf(responseSample.value).forEach(push);
      contractPathsOf(contractDraft.value?.responseData).forEach(push);
      return paths.slice(0, 200);
    });

    /** 契约推断按钮共同入口：三通道合并后回填草稿 */
    const applyMerge = (payload: unknown) => {
      const definition = toDef();
      if (definition.sourceType !== 'api') return;
      const consumed = scanConsumedOfApi(pageStore.elementsMap, definition.id);
      const { contract } = mergeContract({
        prev: contractDraft.value ?? undefined,
        definition,
        payload,
        consumed,
      });
      contractDraft.value = contract ?? null;
    };

    /** 从样例推断：mockData / 运行时已加载数据解信封后生成出参树 */
    const inferSample = () => {
      const definition = toDef();
      if (definition.sourceType !== 'api') return;
      const live = dataStore.states?.[definition.id]?.data;
      applyMerge(payloadOfApi(definition, live));
    };

    /** 从组件消费反推：扫描当前画布引用本接口的字段点，合并/标注 consumed */
    const inferConsumed = () => {
      applyMerge(undefined);
    };

    /** 一键清空契约（下次保存即不携带） */
    const clearContract = async () => {
      const ok = await confirmDelete('确定清空接口契约吗？保存接口后不可恢复。');
      if (!ok) return;
      contractDraft.value = null;
    };

    /** 契约草稿落库前规范化：空契约移除；非 body 型方法（GET）剥掉 requestBody（同 toDef 语义） */
    const resolveContract = (): ApiContract | undefined => {
      const contract = contractDraft.value;
      if (!contract) return undefined;
      const hasContent = !!(
        contract.responseData?.length ||
        contract.requestParams?.length ||
        contract.responseIsArray ||
        contract.requestBody
      );
      if (!hasContent) return undefined;
      if (!isBodyMethod() && contract.requestBody) {
        const stripped = clone(contract);
        delete stripped.requestBody;
        return stripped;
      }
      return contract;
    };

    /** 本页追加后置：编辑器按 { after } 绑定；转存回纯 after 数组草稿 */
    const overlayModel = computed<RequestInterceptors | null>(() =>
      overlayAfterDraft.value?.length ? { after: overlayAfterDraft.value } : null,
    );
    const setOverlay = (value: RequestInterceptors | null) => {
      overlayAfterDraft.value = value?.after?.length ? clone(value.after) : null;
    };

    /** 生效链预览默认收起 —— 配置主入口是同 Tab 内的内嵌规则列表 */
    const onionOpen = ref(false);
    /** 静态参数（原 Query / Body JSON）默认收起 —— 绝大多数接口只配请求参数 */
    const staticArgsOpen = ref(false);
    /** 非 api 类型的内容区提示 */
    const extraHint = computed(() => {
      switch (form.sourceType) {
        case 'static':
          return '静态 JSON，运行时直接作为数据返回';
        case 'expression':
          return '运行期对表达式求值，可引用页面变量与其它数据源';
        case 'database':
          return '数据库连接与查询语句，由后端执行';
        default:
          return '';
      }
    });
    const interceptorRuleCount = computed(
      () => countAll(interfaceInterceptors.value) + (isReference.value ? countAll(overlayModel.value) : 0),
    );
    const contractFieldCount = computed(() => {
      const contract = contractDraft.value;
      if (!contract) return 0;
      return (
        (contract.requestParams?.length || 0) + (contract.responseData?.length || 0) + (contract.requestBody ? 1 : 0)
      );
    });

    /** 左侧导航分区（对齐 admin 模块详情页：图标 + 名称 + 数量） */
    const sections = computed<ApiPanelSection[]>(() => {
      const list: ApiPanelSection[] = [
        { key: 'basic', label: '基础信息', description: '数据源名称、类型与加载策略。', icon: Setting },
      ];
      if (form.sourceType === 'api') {
        list.push(
          {
            key: 'request',
            label: '入参',
            description: '实际请求怎么发：地址、方法、请求参数（表达式）与静态基础值。',
            icon: Upload,
          },
          {
            key: 'response',
            label: '出参',
            description: '响应信封如何解包，以及返回 data 的哪些字段写入页面变量。',
            icon: Download,
          },
          {
            key: 'interceptor',
            label: '拦截器',
            description: '本接口规则可编辑；模块 L1 只读展示，展开生效链可查看模块 / 页面 / 本接口的叠加顺序。',
            icon: SetUp,
            count: interceptorRuleCount.value,
          },
          {
            key: 'contract',
            label: 'VO/DTO 契约',
            description: `作用于信封「${form.resultData || 'data'}」解包后的那一层。`,
            icon: Document,
            count: contractFieldCount.value,
          },
        );
      } else {
        list.push({ key: 'content', label: '数据内容', description: extraHint.value, icon: DataLine });
      }
      return list;
    });

    const activeSection = computed(
      () => sections.value.find((section) => section.key === activeTab.value) ?? sections.value[0],
    );

    /** 切换数据源类型后当前分区可能已不存在（如 api → static），换到该类型的默认分区 */
    watch(
      () => form.sourceType,
      () => {
        if (!sections.value.some((section) => section.key === activeTab.value)) {
          activeTab.value = form.sourceType === 'api' ? 'request' : 'content';
        }
      },
    );

    /** 切换分区时右侧内容回到顶部，避免沿用上一分区的滚动位置 */
    const panelScrollRef = ref<{ setScrollTop: (top: number) => void }>();
    watch(activeTab, () => {
      panelScrollRef.value?.setScrollTop(0);
    });

    /**
     * 把「返回数据写入页面变量」的字段级映射落到 definition：
     * - 有规则：写 `variableWrites`，并清掉旧的两个单变量字段（存量迁移）
     * - 无规则：移除 `variableWrites`（清空即不再写入）
     * - 目标变量不存在时按来源样例的结构自动创建（已存在的变量不覆盖）
     *
     * 多条规则写同一个变量时，字段规则合进同一份默认值结构（如 obj.page / obj.pageSize → { page, pageSize }），
     * 整体写入规则按顺序覆盖，与运行时「后写覆盖先写」一致。
     */
    const applyVariableWrites = (definition: ApiDefinition) => {
      // reference：出参归属模块、字段只读，definition 已由模块快照克隆，原样保留即可（不因表单状态误删）
      if (props.data?.source?.mode === 'reference') return;
      const rules = resolveVariableWrites(form.variableWrites);
      delete definition.writeToVariable;
      delete definition.variableName;
      if (!rules.length) {
        delete definition.variableWrites;
        return;
      }
      definition.variableWrites = rules;
      const sample = responseSample.value;
      const seeds = new Map<string, { type: 'string' | 'number' | 'boolean' | 'object'; defaultValue: any }>();
      rules.forEach((rule) => {
        const sourceValue = rule.source ? get(sample, rule.source) : sample;
        const seed = variableSeedOf(sourceValue);
        if (!rule.target) {
          seeds.set(rule.variable, seed);
          return;
        }
        const current = seeds.get(rule.variable) ?? { type: 'object' as const, defaultValue: {} };
        if (current.defaultValue === null || typeof current.defaultValue !== 'object') {
          current.defaultValue = {};
          current.type = 'object';
        }
        set(current.defaultValue, toPath(rule.target), seed.defaultValue);
        seeds.set(rule.variable, current);
      });
      seeds.forEach((seed, variableName) => {
        if ((pageStore.variables || []).some((variable) => variable.name === variableName)) return;
        pageStore.upsertVariable({
          name: variableName,
          type: seed.type,
          defaultValue: seed.defaultValue,
          description: `由接口「${definition.name}」返回数据自动创建`,
        });
      });
    };

    const handleSave = async () => {
      // 校验不通过时展示错误并停留在弹框；各段失败时自动切到左侧对应分区，把红字露出来。
      const validate = async (formRef?: { validate: () => Promise<any> }, failTab?: string) => {
        try {
          await formRef?.validate();
        } catch {
          if (failTab) activeTab.value = failTab;
          throw new Error('invalid');
        }
      };
      try {
        // 基础信息现在也是左侧分区之一，校验失败时要切过去把红字露出来
        await validate(formRefCommon.value, 'basic');
        if (form.sourceType === 'api') {
          await validate(formRefRequest.value, 'request');
          await validate(formRefResponse.value, 'response');
        } else {
          await validate(formRefExtra.value, 'content');
        }
      } catch {
        return;
      }
      const contract = resolveContract();
      let definition: ApiDefinition;
      if (form.sourceType === 'api' && props.data?.source?.mode === 'reference') {
        // reference：入参/出参（wire）跟随模块，表单只读不可漂移——保存只回写页面契约 + 本页追加后置。
        // 以模块解析快照为底仅覆盖上述两项，避免重建丢 source 引用标记与模块 wire 扩展键
        //（env 地址 / headers / mockData 等），也避免误删模块侧刚更新的字段。
        definition = { ...clone(props.data), contract };
        // overlay：页面本地「追加后置」；清空则移除旧键（overlay 被 _resolveReferences 保留、不走模块）
        if (overlayAfterDraft.value?.length) definition.interceptorAfter = clone(overlayAfterDraft.value);
        else delete definition.interceptorAfter;
      } else {
        definition = toDef();
        // 关键：handleSave 重建 definition，契约/拦截器必须显式带出（保存弹窗丢键修复）
        if (contract) definition.contract = contract;
        if (interceptorsDraft.value) definition.interceptors = interceptorsDraft.value;
        else delete definition.interceptors;
      }
      applyVariableWrites(definition);
      pageStore.upsertApi(definition);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={title.value}
        width="820px"
        contentPadding="4px 10px 8px 0"
        // 固定弹窗高度：正文拿到确定高度后，左导航 / 右侧面板才能各自独立滚动
        //（不套 Dialog 自带的外层滚动区，避免整张卡片跟着滚，左导航被带着走）
        scrollable={false}
        style={{ height: 'calc(85dvh - 50px)' }}
        align-center
        v-slots={{
          footer: () => (
            <div class={footerClass}>
              <div class={footerMetaClass}>
                <span class={idChipClass}>{form.id}</span>
                <span>
                  {isReference.value
                    ? '引用模块数据源，wire 字段随模块只读'
                    : isEdit.value
                      ? '编辑已有数据源'
                      : '新增数据源，保存后可在画布中引用'}
                </span>
              </div>
              <div class={footerActionsClass}>
                {viewOnly.value ? (
                  <Button type="primary" onClick={handleClose}>
                    关闭
                  </Button>
                ) : (
                  <>
                    <Button onClick={handleClose}>取消</Button>
                    <Button type="primary" onClick={handleSave}>
                      保存
                    </Button>
                  </>
                )}
              </div>
            </div>
          ),
        }}
      >
        <div class={layoutClass}>
          <ElScrollbar class={navClass}>
            <div class={navInnerClass}>
              {sections.value.map((section) => {
                const active = activeTab.value === section.key;
                return (
                  <button
                    type="button"
                    key={section.key}
                    class={cn(navItemClass, active && navItemActiveClass)}
                    data-active={active ? 'true' : undefined}
                    onClick={() => (activeTab.value = section.key)}
                  >
                    <span class="nav-icon">{h(section.icon)}</span>
                    <span>{section.label}</span>
                    {section.count !== undefined ? (
                      <span class={cn(navCountClass, active ? 'text-primary' : 'text-foreground-disabled')}>
                        {section.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </ElScrollbar>

          <div class={panelClass}>
            <div class={panelHeadClass}>
              <div style={{ minWidth: 0 }}>
                <div class={panelTitleClass}>{activeSection.value.label}</div>
                <div class={panelDescClass}>{activeSection.value.description}</div>
              </div>
              {activeTab.value === 'basic' && isReference.value ? (
                <div class={panelExtraClass}>
                  <span class={readonlyBadgeClass}>模块引用</span>
                </div>
              ) : null}
              {activeTab.value === 'contract' ? (
                <div class={panelExtraClass}>
                  {contractReadonly.value ? (
                    <span class={readonlyBadgeClass}>来自模块 · 只读</span>
                  ) : (
                    <>
                      <Button size="small" onClick={inferSample}>
                        从样例推断
                      </Button>
                      <Button size="small" onClick={inferConsumed}>
                        从组件消费反推
                      </Button>
                      <Button size="small" text type="danger" onClick={clearContract} disabled={!contractDraft.value}>
                        清空
                      </Button>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            <ElScrollbar ref={panelScrollRef} class={panelScrollClass}>
              <div class={panelBodyClass}>
                {/* 基础信息始终挂载：公共字段的校验 ref 不能因切分区而丢失 */}
                <div style={{ display: activeTab.value === 'basic' ? 'block' : 'none' }}>
                  <div class={panelFormClass}>
                    <FormList
                      ref={formRefCommon}
                      modelValue={form}
                      schema={commonSchema.value}
                      labelWidth="120px"
                      v-slots={{
                        autoLoadElementId: () => (
                          <ElTreeSelect
                            v-model={form.autoLoadElementId}
                            data={autoLoadElementTree.value}
                            node-key="value"
                            props={{ label: 'label', children: 'children' }}
                            render-after-expand={false}
                            default-expand-all
                            // 允许选父组件（容器）：EP 单选树默认只让叶子节点可选中，父节点点击只是展开。
                            // checkStrictly 打开后任意层级都能选中；展开改由节点前的箭头负责。
                            checkStrictly
                            clearable
                            filterable
                            disabled={props.readonly}
                            placeholder="页面加载（默认）"
                            class="w-full"
                          />
                        ),
                      }}
                    />
                  </div>
                  {form.autoLoad ? (
                    <div class={panelHintClass}>
                      {autoLoadElementMissing.value
                        ? '挂载组件已删除，该接口不会自动加载；请改回「页面加载（默认）」或重新选择组件。'
                        : form.sourceType === 'api'
                          ? currentAutoLoadElementId.value
                            ? '所选组件挂载后自动加载（每个页面会话仅一次）；参数在「入参」Tab 配置。'
                            : '页面初始化后按接口顺序自动加载；参数在「入参」Tab 配置。'
                          : '未选组件时页面初始化后自动加载；选了组件则等该组件挂载后再加载。'}
                    </div>
                  ) : null}
                </div>

                {form.sourceType === 'api' ? (
                  <>
                    <div style={{ display: activeTab.value === 'request' ? 'block' : 'none' }}>
                      <div class={panelFormClass}>
                        <FormList
                          ref={formRefRequest}
                          modelValue={form}
                          schema={apiRequestSchema.value}
                          labelWidth="120px"
                        />
                      </div>

                      {/* 接口是请求参数的默认来源：自动加载 / 组件绑定 / 事件「调用接口」共用这一份
                          （事件动作里可以再配一组只覆盖该次调用的参数） */}
                      <div class={argsBlockClass}>
                        <div class={argsTitleClass}>请求参数</div>
                        <div class={panelHintClass}>
                          每次请求前求值后随请求发出（自动加载、组件绑定、事件「调用接口」共用）；值可引用页面变量 /
                          数据源（如 {'{{ vars.xxx }}'}）。与下方「静态参数」同名时以这里为准；参数名留空 =
                          展开对象变量。事件动作里另配的参数只覆盖该次调用。
                        </div>
                        <ApiArgsEditor
                          modelValue={form.requestArgs}
                          method={form.method}
                          readonly={props.readonly}
                          onUpdate:modelValue={(rows: ApiArgRow[]) => (form.requestArgs = rows)}
                        />
                      </div>

                      {/* 旧 Query / Body JSON 退居为「静态参数」：请求模板的基础值，请求参数同名覆盖 */}
                      <div class={cn(previewCardClass, 'mt-4')}>
                        <div
                          class={previewHeadClass}
                          role="button"
                          tabindex={0}
                          onClick={() => (staticArgsOpen.value = !staticArgsOpen.value)}
                          onKeydown={(event: KeyboardEvent) => {
                            if (event.key !== 'Enter' && event.key !== ' ') return;
                            event.preventDefault();
                            staticArgsOpen.value = !staticArgsOpen.value;
                          }}
                        >
                          <span class={previewTitleClass}>静态参数</span>
                          <span class={previewHintClass}>
                            {isBodyMethod() ? 'Query / Body 基础值' : 'Query 基础值'}
                          </span>
                          <span class={previewToggleClass}>
                            {staticArgsOpen.value ? '收起' : '展开'}
                            <ElIcon size={12} class={chevronClass(staticArgsOpen.value)}>
                              <ArrowDown />
                            </ElIcon>
                          </span>
                        </div>
                        <div class={previewBodyClass} style={{ display: staticArgsOpen.value ? 'block' : 'none' }}>
                          <div class={panelHintClass}>
                            每次请求都带着这些值发出，适合固定筛选条件或调试用的示例值；与「请求参数」同名时被覆盖。
                          </div>
                          <div class={panelFormClass}>
                            <FormList
                              modelValue={form}
                              schema={staticArgsSchema.value}
                              labelWidth="120px"
                              v-slots={{
                                params: () => (
                                  <CodeEditor
                                    class="w-full"
                                    height="120px"
                                    v-model={form.params}
                                    readOnly={props.readonly}
                                  />
                                ),
                                body: () => (
                                  <CodeEditor
                                    class="w-full"
                                    height="160px"
                                    v-model={form.body}
                                    readOnly={props.readonly}
                                  />
                                ),
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: activeTab.value === 'response' ? 'block' : 'none' }}>
                      <div class={panelFormClass}>
                        <FormList
                          ref={formRefResponse}
                          modelValue={form}
                          schema={apiResponseSchema.value}
                          labelWidth="120px"
                        />
                      </div>

                      {/* 返回数据 → 页面变量：字段级映射，可多条；未配置时接口只更新自身 states，不碰变量 */}
                      <div class={argsBlockClass}>
                        <div class={argsTitleClass}>数据写入页面变量</div>
                        <div class={panelHintClass}>
                          接口成功返回后，把 data 里的字段写进页面变量（自动加载 / 组件绑定 /
                          事件调用都会写，按顺序执行）。 「取返回值」留空 = 整个 data；「变量内字段」留空 =
                          覆盖整个变量，填了只更新该字段。
                        </div>
                        <VariableWriteEditor
                          modelValue={form.variableWrites}
                          variables={pageStore.variables || []}
                          sourceOptions={sourceOptions.value}
                          readonly={props.readonly}
                          onUpdate:modelValue={(rules: VariableWriteRule[]) => (form.variableWrites = rules)}
                        />
                      </div>
                    </div>

                    <div style={{ display: activeTab.value === 'interceptor' ? 'block' : 'none' }}>
                      <div class={interceptorPanelClass}>
                        <div class={previewCardClass}>
                          <div
                            class={previewHeadClass}
                            role="button"
                            tabindex={0}
                            onClick={() => (onionOpen.value = !onionOpen.value)}
                            onKeydown={(event: KeyboardEvent) => {
                              if (event.key !== 'Enter' && event.key !== ' ') return;
                              event.preventDefault();
                              onionOpen.value = !onionOpen.value;
                            }}
                          >
                            <span class={previewTitleClass}>生效链预览</span>
                            <span class={previewHintClass}>模块 → 页面 → 本接口</span>
                            <span class={previewToggleClass}>
                              {onionOpen.value ? '收起' : '展开'}
                              <ElIcon size={12} class={chevronClass(onionOpen.value)}>
                                <ArrowDown />
                              </ElIcon>
                            </span>
                          </div>
                          {onionOpen.value ? (
                            <div class={previewBodyClass}>
                              <InterceptorOnion
                                flat
                                moduleL1={moduleInterceptors.value}
                                pageL2={pageInterceptors.value}
                                defL3={interfaceInterceptors.value}
                                overlay={isReference.value ? overlayAfterDraft.value : null}
                                ifaceName={
                                  isReference.value ? '接口(模块源)' : isSnapshot.value ? '接口(快照)' : '本接口'
                                }
                              />
                            </div>
                          ) : null}
                        </div>
                        {moduleInterceptors.value ? (
                          <InterceptorRuleList
                            caption="模块 L1 拦截器（只读）"
                            hint={moduleL1Hint.value}
                            modelValue={moduleInterceptors.value}
                            readonly
                            contextCandidates={interceptorContextCandidates.value}
                          />
                        ) : null}
                        <InterceptorRuleList
                          caption={
                            isReference.value
                              ? '接口级 L3（来自模块 · 只读）'
                              : isSnapshot.value
                                ? '接口级 L3（模块快照 · 可修改）'
                                : '本接口拦截器'
                          }
                          hint={
                            isReference.value
                              ? '跟随模块接口定义，页面内不可修改'
                              : isSnapshot.value
                                ? '导入时复制的模块配置，可随本页需要修改'
                                : '请求发出前 / 响应写回前，仅作用于本接口'
                          }
                          modelValue={interfaceInterceptors.value}
                          readonly={isReference.value || viewOnly.value}
                          contextCandidates={interceptorContextCandidates.value}
                          onUpdate:modelValue={(value: RequestInterceptors | null) => {
                            if (!isReference.value) interceptorsDraft.value = value;
                          }}
                        />
                        {isReference.value && (
                          <InterceptorRuleList
                            caption="本页追加后置（仅本页）"
                            hint="在模块拦截之后、页面全局之前执行"
                            only="after"
                            modelValue={overlayModel.value}
                            readonly={viewOnly.value}
                            contextCandidates={interceptorContextCandidates.value}
                            onUpdate:modelValue={setOverlay}
                          />
                        )}
                      </div>
                    </div>

                    <div style={{ display: activeTab.value === 'contract' ? 'block' : 'none' }}>
                      <ContractEditor
                        modelValue={contractDraft.value}
                        readonly={contractReadonly.value}
                        showBody={isBodyMethod()}
                        onUpdate:modelValue={(value: ApiContract | null) => {
                          contractDraft.value = value;
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div style={{ display: activeTab.value === 'content' ? 'block' : 'none' }}>
                    <div class={panelFormClass}>
                      <FormList
                        ref={formRefExtra}
                        modelValue={form}
                        schema={extraSchema.value}
                        labelWidth="120px"
                        v-slots={{
                          data: () => (
                            <CodeEditor class="w-full" height="120px" v-model={form.data} readOnly={props.readonly} />
                          ),
                          expression: () => (
                            <CodeEditor
                              class="w-full"
                              height="120px"
                              v-model={form.expression}
                              readOnly={props.readonly}
                            />
                          ),
                          sql: () => (
                            <CodeEditor
                              class="w-full"
                              height="120px"
                              language="sql"
                              v-model={form.sql}
                              readOnly={props.readonly}
                            />
                          ),
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </ElScrollbar>
          </div>
        </div>
      </Dialog>
    );
  },
});
