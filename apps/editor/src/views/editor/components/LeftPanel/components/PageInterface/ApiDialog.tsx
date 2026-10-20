import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElMessage, ElTabPane, ElTabs } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { ContractEditor, Dialog, InterceptorOnion, InterceptorConfigEntry } from '@free-code/ui';
import { varExpr, type ContextCandidate } from '@free-code/ui/interceptor';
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
 * - sourceType='api' 时：公共识别字段固定在上方 + 三 Tab（①入参=url/method/params
 *   JSON、②出参=result 信封四字段、③VO·DTO 契约=契约树+三通道推断），
 *   各段为独立 FormList，保存时按序聚合校验、失败自动切 Tab；
 *   其余类型为「公共区 + 单追加字段段」，无 Tab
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
          value: 'description',
          label: '备注',
          type: 'input',
          placeholder: '备注信息（可选）',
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
      // 校验不通过时展示错误并停留在弹框。api 分支分三段校验：
      // 入参/出参段失败时自动切到对应 Tab 把红字露出；公共段始终在 Tab 上方，无需切换。
      const validate = async (formRef?: { validate: () => Promise<any> }, failTab?: string) => {
        try {
          await formRef?.validate();
        } catch {
          if (failTab) activeTab.value = failTab;
          throw new Error('invalid');
        }
      };
      try {
        await validate(formRefCommon.value);
        if (form.sourceType === 'api') {
          await validate(formRefRequest.value, 'request');
          await validate(formRefResponse.value, 'response');
        } else {
          await validate(formRefExtra.value);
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
        width="620px"
        align-center
        v-slots={{
          footer: () =>
            viewOnly.value ? undefined : (
              <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
                <ElButton onClick={handleClose}>取消</ElButton>
                <ElButton type="primary" onClick={handleSave}>
                  保存
                </ElButton>
              </div>
            ),
        }}
      >
        <FormList ref={formRefCommon} modelValue={form} schema={commonSchema.value} />
        {form.sourceType === 'api' ? (
          <div class={css({ marginTop: '4px' })}>
            <ElTabs
              v-model={activeTab.value}
              class={css({
                '& .el-tabs__header': { marginBottom: '20px' },
                '& .el-tabs__item': { padding: '0 12px' },
              })}
            >
              <ElTabPane label="入参" name="request">
                <FormList
                  ref={formRefRequest}
                  modelValue={form}
                  schema={apiRequestSchema.value}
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
              </ElTabPane>
              <ElTabPane label="出参" name="response">
                <FormList ref={formRefResponse} modelValue={form} schema={apiResponseSchema.value} />
              </ElTabPane>
              <ElTabPane label="拦截器" name="interceptor">
                <div class={css({ overflowX: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' })}>
                  <InterceptorOnion
                    env={activeEnv.value}
                    moduleL1={moduleInterceptors.value}
                    pageL2={pageInterceptors.value}
                    defL3={interfaceInterceptors.value}
                    overlay={isReference.value ? overlayAfterDraft.value : null}
                    ifaceName={isReference.value ? '接口(模块源)' : '本接口'}
                  />
                  <InterceptorConfigEntry
                    caption={isReference.value ? '模块数据源拦截器（只读）' : '本接口拦截器'}
                    modelValue={interfaceInterceptors.value}
                    readonly={isReference.value || viewOnly.value}
                    contextCandidates={interceptorContextCandidates.value}
                    onUpdate:modelValue={(value: RequestInterceptors | null) => {
                      if (!isReference.value) interceptorsDraft.value = value;
                    }}
                  />
                  {isReference.value && (
                    <InterceptorConfigEntry
                      caption="本页追加后置（仅本页）"
                      only="after"
                      modelValue={overlayModel.value}
                      readonly={viewOnly.value}
                      contextCandidates={interceptorContextCandidates.value}
                      onUpdate:modelValue={setOverlay}
                    />
                  )}
                </div>
              </ElTabPane>
              <ElTabPane label="VO/DTO 契约" name="contract">
                <div class={css({ overflowX: 'auto' })}>
                  <div class={css(cs.flex, cs.ai_c)}>
                    <span class={css({ fontWeight: 600, fontSize: '14px', flexShrink: 0 })}>
                      契约字段（VO 出参 / DTO 入参）
                    </span>
                    {contractReadonly.value ? (
                      <span
                        class={css({
                          flexShrink: 0,
                          marginLeft: '8px',
                          fontSize: '12px',
                          color: 'var(--el-color-warning)',
                          background: 'rgba(230,162,60,.14)',
                          borderRadius: '3px',
                          padding: '0 6px',
                          lineHeight: '18px',
                        })}
                      >
                        来自模块 · 只读
                      </span>
                    ) : (
                      <div class={css({ flex: '1', display: 'flex', justifyContent: 'flex-end', gap: '8px' })}>
                        <ElButton onClick={inferSample}>从样例推断</ElButton>
                        <ElButton onClick={inferConsumed}>从组件消费反推</ElButton>
                        <ElButton text type="danger" onClick={clearContract} disabled={!contractDraft.value}>
                          清空
                        </ElButton>
                      </div>
                    )}
                  </div>
                  <div class={css({ fontSize: '13px', color: 'var(--el-text-color-secondary)', margin: '4px 0 6px' })}>
                    契约作用于信封「{form.resultData || 'data'}
                    」字段解包后的那一层；从样例推断会自动定位分页行列表（数组容器字段）。
                  </div>
                  <ContractEditor
                    modelValue={contractDraft.value}
                    readonly={contractReadonly.value}
                    showBody={isBodyMethod()}
                    onUpdate:modelValue={(value: ApiContract | null) => {
                      contractDraft.value = value;
                    }}
                  />
                </div>
              </ElTabPane>
            </ElTabs>
          </div>
        ) : (
          <FormList
            ref={formRefExtra}
            modelValue={form}
            schema={extraSchema.value}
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
        )}
      </Dialog>
    );
  },
});
