import { computed, defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElInput, ElInputNumber, ElMessage, ElOption, ElScrollbar, ElSelect, ElSwitch } from 'element-plus';
import { Delete, Plus } from '@element-plus/icons-vue';
import type { ApiSourceType, DataSource, DataSourceStatus, ModuleItem, RequestInterceptors } from '@free-code/types';
import { createDataSourceApi, updateDataSourceApi } from '@/api';
import { cn } from '@/utils/cn';
import { confirmDelete } from '@/utils/confirm';
import { Dialog, InterceptorConfigEntry } from '@free-code/ui';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
const METHODS: Method[] = ['GET', 'POST', 'PUT', 'DELETE'];

const SOURCE_TYPE_OPTIONS: { label: string; value: ApiSourceType }[] = [
  { label: 'HTTP 接口', value: 'api' },
  { label: '静态数据', value: 'static' },
  { label: '自定义表达式', value: 'expression' },
  { label: 'SQL 数据库', value: 'database' },
];

const ENV_FIELDS: { key: 'baseApi' | 'stgApi' | 'preApi' | 'prdApi'; label: string; placeholder: string }[] = [
  { key: 'baseApi', label: '开发环境 URL', placeholder: '/api/users' },
  { key: 'stgApi', label: '测试环境 URL', placeholder: 'https://stg.example.com/api/users' },
  { key: 'preApi', label: '预发环境 URL', placeholder: 'https://pre.example.com/api/users' },
  { key: 'prdApi', label: '生产环境 URL', placeholder: 'https://api.example.com/api/users' },
];

interface HeaderRow {
  key: string;
  value: string;
}

interface DataSourceForm {
  code: string;
  name: string;
  moduleIds: string[];
  status: DataSourceStatus;
  sourceType: ApiSourceType;
  autoLoad: boolean;
  description: string;
  // sourceType === 'api'
  url: string;
  method: Method;
  timeout: number | undefined;
  baseApi: string;
  stgApi: string;
  preApi: string;
  prdApi: string;
  headerRows: HeaderRow[];
  paramsText: string;
  bodyText: string;
  mockDataText: string;
  resultCode: string;
  resultCodeValue: string;
  resultData: string;
  resultMsg: string;
  // sourceType === 'static'
  dataText: string;
  // sourceType === 'expression'
  expressionText: string;
  // sourceType === 'database'
  connection: string;
  sqlText: string;
}

const createEmptyForm = (): DataSourceForm => ({
  code: '',
  name: '',
  moduleIds: [],
  status: 'enabled',
  sourceType: 'api',
  autoLoad: true,
  description: '',
  url: '',
  method: 'GET',
  timeout: 10000,
  baseApi: '',
  stgApi: '',
  preApi: '',
  prdApi: '',
  headerRows: [],
  paramsText: '',
  bodyText: '',
  mockDataText: '',
  resultCode: 'code',
  resultCodeValue: '0',
  resultData: 'data',
  resultMsg: 'msg',
  dataText: '',
  expressionText: '',
  connection: '',
  sqlText: '',
});

const stringify = (value: any): string => {
  if (value === undefined || value === null || value === '') return '';
  try {
    return typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

const parseJson = (jsonText: string): any => {
  if (!jsonText || !jsonText.trim()) return undefined;
  try {
    return JSON.parse(jsonText);
  } catch {
    return jsonText;
  }
};

const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));

const gridClass = 'grid grid-cols-2 gap-x-4 gap-y-3 max-[720px]:grid-cols-1';

const fullRowClass = 'col-span-full';

const fieldClass = 'flex flex-col gap-1.5 min-w-0';

const fieldLabelClass = 'flex gap-[3px] text-xs leading-4 text-foreground-secondary';

const requiredClass = 'text-danger';

const switchRowClass = 'flex items-center gap-2 h-8';

const switchTextClass = 'text-[13px] text-foreground';

const sectionClass = 'mt-4';

const sectionHeaderClass = 'flex items-center gap-2 mb-2.5';

const sectionTitleClass = 'text-[13px] font-semibold text-foreground-emphasis';

const sectionMetaClass = 'text-xs text-foreground-secondary';

const sectionSpacerClass = 'flex-1';

/** ElInput textarea 内部节点自带字号，utilities 需要 ! 才能覆盖 */
const codeTextareaClass = '[&_textarea]:font-mono! [&_textarea]:text-xs! [&_textarea]:leading-[1.6]!';

/** 新建/编辑数据源弹窗：sourceType 切换动态表单，admin 用 ElInput textarea 替代 monaco CodeEditor */
export default defineComponent({
  name: 'DataSourceFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    dataSource: { type: Object as () => DataSource | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const form = reactive<DataSourceForm>(createEmptyForm());
    const submitting = ref(false);
    const showMockPreview = ref(false);
    /** 本数据源前置/后置拦截器草稿（模块权威——页面引用该模块数据源时 wire 只读；静态/表达式不配置） */
    const interceptorsDraft = ref<RequestInterceptors | null>(null);

    const isEdit = () => !!props.dataSource;

    /**
     * body 型请求方法：与编辑器 `ApiDialog` 的 `isBodyMethod` 同口径（POST / PUT / DELETE）。
     * GET 没有请求体概念，只展示 Query 参数。
     */
    const isBodyMethod = computed(() => ['POST', 'PUT', 'DELETE'].includes(form.method));

    // 每次打开按 dataSource 初始化表单（编辑填充 / 新建清空）
    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const dataSource = props.dataSource;
        Object.assign(form, createEmptyForm());
        interceptorsDraft.value = null;
        if (!dataSource) return;
        form.code = dataSource.code;
        form.name = dataSource.name;
        form.moduleIds = [...(dataSource.moduleIds || [])];
        form.status = dataSource.status;
        form.sourceType = dataSource.sourceType;
        form.autoLoad = dataSource.autoLoad ?? true;
        form.description = dataSource.description || '';
        form.url = dataSource.url || '';
        form.method = (dataSource.method as Method) || 'GET';
        form.timeout = dataSource.timeout;
        form.baseApi = dataSource.baseApi || '';
        form.stgApi = dataSource.stgApi || '';
        form.preApi = dataSource.preApi || '';
        form.prdApi = dataSource.prdApi || '';
        form.headerRows = Object.entries(dataSource.headers || {}).map(([key, value]) => ({ key, value }));
        form.paramsText = stringify(dataSource.params);
        form.bodyText = stringify(dataSource.body);
        form.mockDataText = stringify(dataSource.mockData);
        form.resultCode = dataSource.result?.code || 'code';
        form.resultCodeValue = dataSource.result ? String(dataSource.result.codeValue) : '0';
        form.resultData = dataSource.result?.data || 'data';
        form.resultMsg = dataSource.result?.msg || 'msg';
        form.dataText = stringify(dataSource.data);
        form.expressionText = dataSource.expression || '';
        form.connection = dataSource.connection || '';
        form.sqlText = dataSource.sql || '';
        interceptorsDraft.value = dataSource.interceptors ? clone(dataSource.interceptors) : null;
        showMockPreview.value = false;
      },
    );

    const handleClose = () => emit('update:modelValue', false);

    const buildPayload = (): Partial<DataSource> => {
      const payload: Partial<DataSource> = {
        code: form.code.trim(),
        name: form.name.trim(),
        moduleIds: [...form.moduleIds],
        status: form.status,
        sourceType: form.sourceType,
        autoLoad: form.autoLoad,
        description: form.description.trim(),
      };
      if (form.sourceType === 'api') {
        const headers: Record<string, string> = {};
        form.headerRows.forEach((headerRow) => {
          if (headerRow.key.trim()) headers[headerRow.key.trim()] = headerRow.value;
        });
        payload.url = form.url.trim() || undefined;
        payload.method = form.method;
        payload.timeout = form.timeout ?? undefined;
        payload.baseApi = form.baseApi.trim() || undefined;
        payload.stgApi = form.stgApi.trim() || undefined;
        payload.preApi = form.preApi.trim() || undefined;
        payload.prdApi = form.prdApi.trim() || undefined;
        payload.headers = headers;
        payload.params = parseJson(form.paramsText);
        // Body 只在 body 型方法下携带（与编辑器 ApiDialog 的 toDef 一致；GET 没有请求体概念）。
        // 留空 = 不落 body 键，避免把空字符串当成请求体送出去。
        if (isBodyMethod.value && form.bodyText.trim()) payload.body = parseJson(form.bodyText);
        payload.mockData = parseJson(form.mockDataText);
        payload.result = {
          code: form.resultCode.trim() || 'code',
          codeValue: form.resultCodeValue.trim() ? Number(form.resultCodeValue.trim()) : 0,
          data: form.resultData.trim() || 'data',
          msg: form.resultMsg.trim() || 'msg',
        };
        // 拦截器：仅携带非空草稿（清空 → 不落键，避免编辑残留旧规则）
        if (interceptorsDraft.value) payload.interceptors = interceptorsDraft.value;
      } else if (form.sourceType === 'static') {
        payload.data = parseJson(form.dataText);
      } else if (form.sourceType === 'expression') {
        payload.expression = form.expressionText.trim();
      } else if (form.sourceType === 'database') {
        payload.connection = form.connection.trim();
        payload.sql = form.sqlText.trim();
      }
      return payload;
    };

    const handleSubmit = async () => {
      if (!form.code.trim() || !form.name.trim()) {
        ElMessage.warning('请填写数据源编码和名称');
        return;
      }
      if (!form.moduleIds.length) {
        ElMessage.warning('请选择归属模块');
        return;
      }
      const payload = buildPayload();
      submitting.value = true;
      try {
        if (isEdit()) {
          await updateDataSourceApi(props.dataSource!.id, payload);
          ElMessage.success('已保存');
        } else {
          await createDataSourceApi(payload);
          ElMessage.success('数据源创建成功');
        }
        emit('saved');
        handleClose();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    const mockPreviewContent = computed(() => {
      if (!form.mockDataText.trim()) return '未配置 mock 数据';
      try {
        return JSON.stringify(JSON.parse(form.mockDataText), null, 2);
      } catch {
        return form.mockDataText;
      }
    });

    /** 字段：标签在上，控件在下；full 为跨整行 */
    const renderField = (
      label: string,
      control: any,
      options?: { required?: boolean; full?: boolean; title?: string; fieldKey?: string },
    ) => (
      <div key={options?.fieldKey} class={cn(fieldClass, options?.full && fullRowClass)}>
        <span class={fieldLabelClass} title={options?.title}>
          {label}
          {options?.required ? <span class={requiredClass}>*</span> : null}
        </span>
        {control}
      </div>
    );

    const renderSection = (title: string, body: any, options?: { meta?: string; extra?: any }) => (
      <section class={sectionClass}>
        <div class={sectionHeaderClass}>
          <span class={sectionTitleClass}>{title}</span>
          {options?.meta ? <span class={sectionMetaClass}>{options.meta}</span> : null}
          <span class={sectionSpacerClass} />
          {options?.extra}
        </div>
        {body}
      </section>
    );

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={isEdit() ? '编辑数据源' : '新建数据源'}
        width="860px"
        contentPadding="12px 0 8px 0"
        autoHeight
        contentHeight="68vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div>
              <div class="grid grid-cols-3 gap-x-4 gap-y-3 pb-3.5 border-b border-border-light max-[900px]:grid-cols-2">
                {renderField(
                  '数据源编码',
                  <ElInput
                    v-model_trim={form.code}
                    placeholder="唯一编码，如 user_list"
                    maxlength={50}
                    disabled={isEdit()}
                  />,
                  { required: true, title: isEdit() ? '数据源编码创建后不可修改' : undefined },
                )}
                {renderField(
                  '数据源名称',
                  <ElInput v-model_trim={form.name} placeholder="如 用户列表" maxlength={50} />,
                  {
                    required: true,
                  },
                )}
                {renderField(
                  '归属模块',
                  <ElSelect
                    v-model={form.moduleIds}
                    style={{ width: '100%' }}
                    multiple
                    collapseTags
                    filterable
                    placeholder="选择模块（可多选）"
                  >
                    {props.modules.map((module) => (
                      <ElOption key={module.id} label={module.name} value={module.id} />
                    ))}
                  </ElSelect>,
                  { required: true },
                )}
                {renderField(
                  '类型',
                  <ElSelect v-model={form.sourceType} style={{ width: '100%' }}>
                    {SOURCE_TYPE_OPTIONS.map((option) => (
                      <ElOption key={option.value} label={option.label} value={option.value} />
                    ))}
                  </ElSelect>,
                )}
                {renderField(
                  '状态',
                  <div class={switchRowClass}>
                    <ElSwitch v-model={form.status} active-value="enabled" inactive-value="disabled" />
                    <span class={switchTextClass}>{form.status === 'enabled' ? '启用' : '停用'}</span>
                  </div>,
                )}
                {renderField(
                  '自动加载',
                  <div class={switchRowClass}>
                    <ElSwitch v-model={form.autoLoad} />
                    <span class={switchTextClass}>{form.autoLoad ? '加载时自动请求' : '手动触发'}</span>
                  </div>,
                )}
                {renderField(
                  '描述',
                  <ElInput
                    v-model={form.description}
                    type="textarea"
                    rows={2}
                    placeholder="数据源说明（可选）"
                    maxlength={200}
                  />,
                  { full: true },
                )}
              </div>

              {form.sourceType === 'api' && (
                <>
                  {renderSection(
                    '请求配置',
                    <div class={gridClass}>
                      {renderField(
                        '请求 URL',
                        <ElInput v-model={form.url} placeholder="/api/users" maxlength={200} />,
                        { full: true },
                      )}
                      {renderField(
                        '请求方式',
                        <ElSelect v-model={form.method} style={{ width: '100%' }}>
                          {METHODS.map((method) => (
                            <ElOption key={method} label={method} value={method} />
                          ))}
                        </ElSelect>,
                      )}
                      {renderField(
                        '超时（ms）',
                        <ElInputNumber v-model={form.timeout} min={0} step={1000} style={{ width: '100%' }} />,
                      )}
                      {ENV_FIELDS.map((envField) =>
                        renderField(
                          envField.label,
                          <ElInput v-model={form[envField.key]} placeholder={envField.placeholder} maxlength={200} />,
                          { fieldKey: envField.key },
                        ),
                      )}
                    </div>,
                  )}

                  {renderSection(
                    '请求头',
                    <div class="p-2 border border-border-light rounded-base bg-background-subtle">
                      {form.headerRows.length === 0 ? (
                        <div class="py-3 text-center text-xs text-[var(--el-text-color-placeholder)]">
                          暂无请求头，点击右上角「添加请求头」
                        </div>
                      ) : (
                        form.headerRows.map((headerRow, index) => (
                          <div
                            key={index}
                            class="flex items-center gap-2 px-2 py-1.5 mb-1.5 border border-border-light rounded-base bg-background-white last:mb-0"
                          >
                            <ElInput v-model={headerRow.key} class="w-[38%]!" placeholder="Header 名" />
                            <ElInput v-model={headerRow.value} class="flex-1 min-w-0" placeholder="值" />
                            <ElButton
                              link
                              type="danger"
                              icon={Delete}
                              onClick={async () => {
                                const targetHeader = form.headerRows[index];
                                if (!targetHeader) return;
                                const ok = await confirmDelete(
                                  `确定删除请求头「${targetHeader.key || `第 ${index + 1} 项`}」吗？`,
                                );
                                if (!ok) return;
                                form.headerRows.splice(index, 1);
                              }}
                            />
                          </div>
                        ))
                      )}
                    </div>,
                    {
                      meta: `${form.headerRows.length} 项`,
                      extra: (
                        <ElButton
                          size="small"
                          type="primary"
                          plain
                          icon={Plus}
                          onClick={() => form.headerRows.push({ key: '', value: '' })}
                        >
                          添加请求头
                        </ElButton>
                      ),
                    },
                  )}

                  {renderSection(
                    isBodyMethod.value ? 'Query 参数' : '请求参数（Query）',
                    <ElInput
                      v-model={form.paramsText}
                      type="textarea"
                      rows={3}
                      placeholder='JSON 对象，如 {"page":1,"pageSize":20}'
                      class={codeTextareaClass}
                    />,
                    { meta: '始终拼在 URL 查询串上' },
                  )}

                  {isBodyMethod.value &&
                    renderSection(
                      'Body 请求体',
                      <ElInput
                        v-model={form.bodyText}
                        type="textarea"
                        rows={4}
                        placeholder='JSON 请求体，如 {"id":1,"name":"张三"}'
                        class={codeTextareaClass}
                      />,
                      { meta: `仅 ${form.method} 携带，留空则不发送请求体` },
                    )}

                  {renderSection(
                    'Mock 数据',
                    <div>
                      <ElInput
                        v-model={form.mockDataText}
                        type="textarea"
                        rows={4}
                        placeholder="无后端时的本地 mock 响应（JSON），优先级最高"
                        class={codeTextareaClass}
                      />
                      <div class="mt-1.5">
                        <ElButton
                          size="small"
                          link
                          type="primary"
                          onClick={() => (showMockPreview.value = !showMockPreview.value)}
                        >
                          {showMockPreview.value ? '收起 Mock 预览' : '预览 Mock'}
                        </ElButton>
                      </div>
                      {showMockPreview.value && (
                        <ElScrollbar
                          maxHeight="220px"
                          class="mt-1.5 border border-border-light rounded-base bg-background-subtle"
                        >
                          <pre class="m-0 px-3 py-2.5 font-mono text-xs leading-[1.6] whitespace-pre-wrap break-all">
                            {mockPreviewContent.value}
                          </pre>
                        </ElScrollbar>
                      )}
                    </div>,
                    { meta: '优先级最高：配置后不再发出真实请求' },
                  )}

                  {renderSection(
                    '响应解析',
                    <div class={gridClass}>
                      {renderField('成功标识字段', <ElInput v-model={form.resultCode} placeholder="code" />)}
                      {renderField('成功标识值', <ElInput v-model={form.resultCodeValue} placeholder="0" />)}
                      {renderField('数据字段', <ElInput v-model={form.resultData} placeholder="data" />)}
                      {renderField('消息字段', <ElInput v-model={form.resultMsg} placeholder="msg" />)}
                    </div>,
                    { meta: '默认按 { code, data, msg } 解包' },
                  )}

                  {renderSection(
                    '请求拦截器',
                    <div>
                      <div class="mb-2 text-xs leading-[18px] text-foreground-secondary">
                        接口级（L3）：页面引用本模块数据源时，前置/后置为模块权威（页面只读，仅可追加页面后置）。
                      </div>
                      <InterceptorConfigEntry
                        caption="接口级拦截器"
                        modelValue={interceptorsDraft.value}
                        onUpdate:modelValue={(value: RequestInterceptors | null) => {
                          interceptorsDraft.value = value;
                        }}
                      />
                    </div>,
                  )}
                </>
              )}

              {form.sourceType === 'static' &&
                renderSection(
                  '静态数据',
                  <ElInput
                    v-model={form.dataText}
                    type="textarea"
                    rows={8}
                    placeholder="JSON 数据（对象或数组）"
                    class={codeTextareaClass}
                  />,
                  { meta: '直接作为数据源内容，不发起请求' },
                )}

              {form.sourceType === 'expression' &&
                renderSection(
                  '表达式',
                  <ElInput
                    v-model={form.expressionText}
                    type="textarea"
                    rows={6}
                    placeholder="自定义表达式，如 { a: vars.page }"
                    class={codeTextareaClass}
                  />,
                  { meta: '运行时求值，返回结果作为数据源内容' },
                )}

              {form.sourceType === 'database' &&
                renderSection(
                  '数据库',
                  <div class={gridClass}>
                    {renderField(
                      '连接名',
                      <ElInput v-model={form.connection} placeholder="数据源连接名" maxlength={100} />,
                      { full: true },
                    )}
                    {renderField(
                      '查询 SQL',
                      <ElInput
                        v-model={form.sqlText}
                        type="textarea"
                        rows={6}
                        placeholder="SELECT * FROM t_user"
                        class={codeTextareaClass}
                      />,
                      { full: true },
                    )}
                  </div>,
                  { meta: '按连接名执行查询并返回结果集' },
                )}
            </div>
          ),
          footer: () => (
            <div>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" loading={submitting.value} onClick={handleSubmit}>
                保存
              </ElButton>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
