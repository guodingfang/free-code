import { computed, defineComponent, h, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElIcon, ElScrollbar } from 'element-plus';
import { ArrowDown, DataLine, Document, Download, Setting, SetUp, Upload } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { ContractEditor, Dialog, InterceptorOnion, InterceptorRuleList } from '@free-code/ui';
import { countAll, varExpr, type ContextCandidate } from '@free-code/ui/interceptor';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { CodeEditor } from '@free-code/ui/src/CodeEditor';
import { useDataStore, usePageStore } from '@free-code/store';
import { createId } from '@free-code/utils';
import { mergeContract, payloadOfApi, scanConsumedOfApi } from '@free-code/contract';
import type {
  AfterRequestRule,
  ApiContract,
  ApiDefinition,
  ApiSourceType,
  RequestInterceptors,
} from '@free-code/types';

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
 * 左右布局：左侧纵向导航 + 右侧内容面板。
 * 交互与 admin 模块详情页的 sectionNav 一致：切导航即切右侧内容，右侧面板自带头部说明与操作区。
 */
const layoutClass = css({
  display: 'flex',
  gap: '16px',
  height: '62vh',
  minHeight: 0,
});

const navClass = css({
  flexShrink: 0,
  width: '166px',
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  padding: '6px',
  borderRadius: '10px',
  background: 'var(--el-fill-color-lighter)',
  overflowY: 'auto',
});

const navItemClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  flexShrink: 0,
  width: '100%',
  height: '38px',
  padding: '0 10px',
  border: 'none',
  borderRadius: '7px',
  background: 'transparent',
  color: 'var(--el-text-color-regular)',
  fontFamily: 'inherit',
  fontSize: '13px',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'background-color .2s, color .2s',
  '&:hover': {
    background: 'var(--el-fill-color-light)',
    color: 'var(--el-text-color-primary)',
  },
  '&.is-active': {
    background: 'color-mix(in srgb, var(--el-color-primary) 14%, transparent)',
    color: 'var(--el-color-primary)',
    fontWeight: 600,
  },
  '.nav-icon': {
    display: 'flex',
    fontSize: '15px',
    svg: { width: '15px', height: '15px' },
  },
});

const navCountClass = css({
  minWidth: '20px',
  height: '18px',
  marginLeft: 'auto',
  padding: '0 6px',
  borderRadius: '9px',
  background: 'var(--el-fill-color)',
  color: 'var(--el-text-color-secondary)',
  fontSize: '11px',
  fontWeight: 500,
  lineHeight: '18px',
  textAlign: 'center',
});

const panelClass = css({
  flex: '1 1 0',
  minWidth: 0,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
});

const panelHeadClass = css({
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  flexShrink: 0,
  gap: '16px',
  paddingBottom: '12px',
  borderBottom: '1px solid var(--el-border-color-lighter)',
});
const panelTitleClass = css({
  fontSize: '15px',
  fontWeight: 600,
  lineHeight: '22px',
  color: 'var(--el-text-color-primary)',
});
const panelDescClass = css({
  marginTop: '2px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--el-text-color-secondary)',
});
const panelExtraClass = css({ flexShrink: 0, display: 'flex', alignItems: 'center', gap: '8px' });
/** 右侧内容滚动区：用 ElScrollbar（与 admin 弹框同一套细滚动条），不再用原生 overflow */
const panelScrollClass = css({
  flex: '1 1 0',
  minHeight: 0,
  '.el-scrollbar__bar.is-horizontal': { height: '6px' },
});
const panelBodyClass = css({ padding: '14px 10px 8px 0' });
const panelFormClass = css({
  '.el-form-item': { marginBottom: '14px' },
  '.el-form-item__label': { fontSize: '13px', color: 'var(--el-text-color-regular)' },
});

const idChipClass = css({
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  fontSize: '11px',
  lineHeight: '18px',
  padding: '0 6px',
  borderRadius: '4px',
  color: 'var(--el-text-color-secondary)',
  background: 'var(--el-bg-color)',
  border: '1px solid var(--el-border-color-lighter)',
  whiteSpace: 'nowrap',
});

const interceptorPanelClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '12px',
});

const previewCardClass = css({
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '8px',
  overflow: 'hidden',
});
const previewHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minHeight: '36px',
  padding: '0 12px',
  cursor: 'pointer',
  userSelect: 'none',
  background: 'var(--el-fill-color-lighter)',
  '&:hover': { background: 'var(--el-fill-color-light)' },
});
const previewTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--el-text-color-primary)',
});
const previewHintClass = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
});
const previewToggleClass = css({
  marginLeft: 'auto',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
});
const chevronClass = (open: boolean) =>
  css({
    transition: 'transform .2s',
    transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
  });
const previewBodyClass = css({ padding: '10px 12px 12px' });

const readonlyBadgeClass = css({
  fontSize: '12px',
  lineHeight: '18px',
  borderRadius: '3px',
  padding: '0 6px',
  color: 'var(--el-color-warning)',
  background: 'rgba(230, 162, 60, .14)',
});

const footerClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
});
const footerMetaClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minWidth: 0,
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
});
const footerActionsClass = css({ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 });

interface ApiForm {
  id: string;
  name: string;
  description: string;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params: string;
  body: string;
  resultCode: string;
  resultCodeValue: string;
  resultData: string;
  resultMsg: string;
  writeToVariable: boolean;
  variableName: string;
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
  url: '',
  method: 'GET',
  params: '',
  body: '',
  resultCode: 'code',
  resultCodeValue: '0',
  resultData: 'data',
  resultMsg: 'msg',
  writeToVariable: false,
  variableName: '',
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
    /** 当前请求环境（页面 config.props.env 优先，否则构建环境，兜底 dev）——与 page.ts 模块解析同源 */
    const activeEnv = computed(() => pageStore.config?.props?.env || (import.meta as any)?.env?.VITE_ENV || 'dev');
    /** L1 模块拦截器：dataStore 已按 env 取块（pageStore 引用解析带入）；未加载显示为空列「未配置」 */
    const moduleInterceptors = computed<RequestInterceptors | null>(() => {
      if (!isReference.value) return null;
      return dataStore.moduleInterceptors[(props.data!.source as any).moduleId] ?? {};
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

    /** 公共识别字段（始终显示在 Tab 上方，跨类型可见） */
    const commonSchema = computed<FormSchemaItem[]>(() => {
      const isReadonly = props.readonly;
      return [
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
    });

    /** body 型请求方法（运行时 POST/PUT/DELETE 默认把动态参数放 body） */
    const isBodyMethod = () => ['POST', 'PUT', 'DELETE'].includes(form.method);

    /** Tab① 入参：实际请求怎么发（params 永远是 query；body 仅 body 型方法展示） */
    const apiRequestSchema = computed<FormSchemaItem[]>(() => {
      const isReadonly = props.readonly;
      const items: FormSchemaItem[] = [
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
      if (isBodyMethod()) {
        items.push(
          { value: 'params', label: 'Query 参数', placeholder: 'URL 查询串（JSON）' },
          { value: 'body', label: 'Body 请求体', placeholder: '请求体（JSON）' },
        );
      } else {
        items.push({ value: 'params', label: '请求参数（Query）', placeholder: 'URL 查询串（JSON）' });
      }
      return items;
    });

    /** Tab② 出参：信封字段怎么解析 + 返回 data 是否写入页面变量 */
    const apiResponseSchema = computed<FormSchemaItem[]>(() => {
      const isReadonly = props.readonly;
      const items: FormSchemaItem[] = [
        { value: 'resultCode', label: '状态码字段 code', type: 'input', props: { disabled: isReadonly } },
        { value: 'resultCodeValue', label: '成功值 codeValue', type: 'input', props: { disabled: isReadonly } },
        { value: 'resultData', label: '数据字段 data', type: 'input', props: { disabled: isReadonly } },
        { value: 'resultMsg', label: '错误信息字段 msg', type: 'input', props: { disabled: isReadonly } },
        { value: 'writeToVariable', label: '返回数据写入页面变量', type: 'switch', props: { disabled: isReadonly } },
      ];
      // 变量名只在开启时出现（FormList 的 hidden 仍会渲染空 label 行，故直接不放进 schema）
      if (form.writeToVariable) {
        items.push({
          value: 'variableName',
          label: '页面变量名',
          type: 'select',
          // readonly 时字段禁用、由模块快照决定，不参与必填校验
          rules: isReadonly ? [] : [{ required: true, message: '请选择或输入页面变量名', trigger: 'change' }],
          options: (pageStore.variables || []).map((variable) => ({
            label: `${variable.name}（${variable.type}）`,
            value: variable.name,
          })),
          props: {
            disabled: isReadonly,
            filterable: true,
            allowCreate: true,
            placeholder: '选择已有变量，或直接输入新名字（保存时自动创建）',
          },
        });
      }
      return items;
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
          url: props.data.url || '',
          method: props.data.method || 'GET',
          params: props.data.params ? JSON.stringify(props.data.params, null, 2) : '',
          body: props.data.body != null ? JSON.stringify(props.data.body, null, 2) : '',
          resultCode: props.data.result?.code ?? 'code',
          resultCodeValue: String(props.data.result?.codeValue ?? 0),
          resultData: props.data.result?.data ?? 'data',
          resultMsg: props.data.result?.msg ?? 'msg',
          writeToVariable: !!props.data.writeToVariable,
          variableName: props.data.variableName || '',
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

    // 打开时初始化草稿
    watch(
      () => props.modelValue,
      (visible) => {
        if (visible) init();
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
    const clearContract = () => {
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
            description: '实际请求怎么发：地址、方法、Query 参数与 Body。',
            icon: Upload,
          },
          {
            key: 'response',
            label: '出参',
            description: '响应信封如何解包，以及返回 data 是否写入页面变量。',
            icon: Download,
          },
          {
            key: 'interceptor',
            label: '拦截器',
            description: '仅作用于本接口；展开生效链可查看模块 / 页面 / 本接口的叠加顺序。',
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

    /** 自动创建变量时的类型/默认值种子：只取结构类型，不把真实响应样本写进页面 JSON */
    const seedOfVariable = (payload: any): { type: string; defaultValue: any } => {
      if (Array.isArray(payload)) return { type: 'object', defaultValue: [] };
      if (payload !== null && typeof payload === 'object') return { type: 'object', defaultValue: {} };
      if (typeof payload === 'number') return { type: 'number', defaultValue: 0 };
      if (typeof payload === 'boolean') return { type: 'boolean', defaultValue: false };
      return { type: 'string', defaultValue: '' };
    };

    /**
     * 把「返回数据写入页面变量」的配置落到 definition：
     * - 开启且填了名字：写两个字段；页面里没有该变量则按样例推断类型自动创建（已存在的变量不覆盖）
     * - 关闭或名字为空：移除这两个字段（reference 分支字段禁用，等价于保留模块快照里的值）
     */
    const applyVariableTarget = (definition: ApiDefinition) => {
      // reference：出参归属模块、字段只读，definition 已由模块快照克隆，原样保留即可（不因表单状态误删）
      if (props.data?.source?.mode === 'reference') return;
      const variableName = form.variableName.trim();
      if (form.writeToVariable && variableName) {
        definition.writeToVariable = true;
        definition.variableName = variableName;
        const exists = (pageStore.variables || []).some((variable) => variable.name === variableName);
        if (!exists) {
          const sample = payloadOfApi(definition, dataStore.states?.[definition.id]?.data);
          const seed = seedOfVariable(sample);
          pageStore.upsertVariable({
            name: variableName,
            type: seed.type,
            defaultValue: seed.defaultValue,
            description: `由接口「${definition.name}」返回数据自动创建`,
          });
        }
      } else {
        delete definition.writeToVariable;
        delete definition.variableName;
      }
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
      applyVariableTarget(definition);
      pageStore.upsertApi(definition);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={title.value}
        width="820px"
        contentPadding="4px 0 8px 0"
        autoHeight
        contentHeight="70vh"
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
                  <ElButton type="primary" onClick={handleClose}>
                    关闭
                  </ElButton>
                ) : (
                  <>
                    <ElButton onClick={handleClose}>取消</ElButton>
                    <ElButton type="primary" onClick={handleSave}>
                      保存
                    </ElButton>
                  </>
                )}
              </div>
            </div>
          ),
        }}
      >
        <div class={layoutClass}>
          <nav class={navClass}>
            {sections.value.map((section) => (
              <button
                type="button"
                key={section.key}
                class={[navItemClass, activeTab.value === section.key ? 'is-active' : '']}
                onClick={() => (activeTab.value = section.key)}
              >
                <span class="nav-icon">{h(section.icon)}</span>
                <span>{section.label}</span>
                {section.count !== undefined ? <span class={navCountClass}>{section.count}</span> : null}
              </button>
            ))}
          </nav>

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
                      <ElButton size="small" onClick={inferSample}>
                        从样例推断
                      </ElButton>
                      <ElButton size="small" onClick={inferConsumed}>
                        从组件消费反推
                      </ElButton>
                      <ElButton size="small" text type="danger" onClick={clearContract} disabled={!contractDraft.value}>
                        清空
                      </ElButton>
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
                    <FormList ref={formRefCommon} modelValue={form} schema={commonSchema.value} labelWidth="120px" />
                  </div>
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
                          v-slots={{
                            params: () => (
                              <CodeEditor
                                class={css(cs.wid_100, { height: '120px' })}
                                v-model={form.params}
                                readOnly={props.readonly}
                              />
                            ),
                            body: () => (
                              <CodeEditor
                                class={css(cs.wid_100, { height: '160px' })}
                                v-model={form.body}
                                readOnly={props.readonly}
                              />
                            ),
                          }}
                        />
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
                                env={activeEnv.value}
                                moduleL1={moduleInterceptors.value}
                                pageL2={pageInterceptors.value}
                                defL3={interfaceInterceptors.value}
                                overlay={isReference.value ? overlayAfterDraft.value : null}
                                ifaceName={isReference.value ? '接口(模块源)' : '本接口'}
                              />
                            </div>
                          ) : null}
                        </div>
                        <InterceptorRuleList
                          caption={isReference.value ? '模块数据源拦截器（只读）' : '本接口拦截器'}
                          hint={
                            isReference.value
                              ? '跟随模块接口定义，页面内不可修改'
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
                            <CodeEditor
                              class={css(cs.wid_100, { height: '120px' })}
                              v-model={form.data}
                              readOnly={props.readonly}
                            />
                          ),
                          expression: () => (
                            <CodeEditor
                              class={css(cs.wid_100, { height: '120px' })}
                              v-model={form.expression}
                              readOnly={props.readonly}
                            />
                          ),
                          sql: () => (
                            <CodeEditor
                              class={css(cs.wid_100, { height: '120px' })}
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
