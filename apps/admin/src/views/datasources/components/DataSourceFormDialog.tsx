import { computed, defineComponent, reactive, ref, watch } from 'vue';
import {
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElScrollbar,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import { Delete } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type { ApiSourceType, DataSource, DataSourceStatus, ModuleItem, RequestInterceptors } from '@free-code/types';
import { createDataSource, updateDataSource } from '@/api/dataSource';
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
  moduleId: string;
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
  moduleId: '',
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
        form.moduleId = dataSource.moduleId;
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
        moduleId: form.moduleId,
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
      if (!form.moduleId) {
        ElMessage.warning('请选择归属模块');
        return;
      }
      const payload = buildPayload();
      submitting.value = true;
      try {
        if (isEdit()) {
          const response = await updateDataSource(props.dataSource!.id, payload);
          if (response.code !== 0) {
            ElMessage.error(response.message);
            return;
          }
          ElMessage.success('已保存');
        } else {
          const response = await createDataSource(payload);
          if (response.code !== 0) {
            ElMessage.error(response.message);
            return;
          }
          ElMessage.success('数据源创建成功');
        }
        emit('saved');
        handleClose();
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

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={isEdit() ? '编辑数据源' : '新建数据源'}
        width="680px"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <ElForm labelWidth="110px">
              <ElScrollbar maxHeight="60vh">
                <div style={{ paddingRight: '8px' }}>
                  <ElFormItem label="数据源编码" required>
                    <ElInput
                      v-model={form.code}
                      placeholder="唯一编码，如 user_list"
                      maxlength={50}
                      disabled={isEdit()}
                    />
                  </ElFormItem>
                  <ElFormItem label="数据源名称" required>
                    <ElInput v-model={form.name} placeholder="如 用户列表" maxlength={50} />
                  </ElFormItem>
                  <ElFormItem label="归属模块" required>
                    <ElSelect v-model={form.moduleId} style={{ width: '100%' }} filterable placeholder="选择模块">
                      {props.modules.map((module) => (
                        <ElOption key={module.id} label={module.name} value={module.id} />
                      ))}
                    </ElSelect>
                  </ElFormItem>
                  <ElFormItem label="类型">
                    <ElSelect v-model={form.sourceType} style={{ width: '100%' }}>
                      {SOURCE_TYPE_OPTIONS.map((option) => (
                        <ElOption key={option.value} label={option.label} value={option.value} />
                      ))}
                    </ElSelect>
                  </ElFormItem>
                  <ElFormItem label="自动加载">
                    <ElSwitch v-model={form.autoLoad} />
                  </ElFormItem>
                  <ElFormItem label="状态">
                    <ElSelect v-model={form.status} style={{ width: '100%' }}>
                      <ElOption label="启用" value="enabled" />
                      <ElOption label="停用" value="disabled" />
                    </ElSelect>
                  </ElFormItem>
                  <ElFormItem label="描述">
                    <ElInput
                      v-model={form.description}
                      type="textarea"
                      rows={2}
                      placeholder="数据源说明"
                      maxlength={200}
                    />
                  </ElFormItem>

                  {form.sourceType === 'api' && (
                    <>
                      <ElFormItem label="请求 URL">
                        <ElInput v-model={form.url} placeholder="/api/users" maxlength={200} />
                      </ElFormItem>
                      <ElFormItem label="请求方式">
                        <ElSelect v-model={form.method} style={{ width: '100%' }}>
                          {METHODS.map((method) => (
                            <ElOption key={method} label={method} value={method} />
                          ))}
                        </ElSelect>
                      </ElFormItem>
                      {ENV_FIELDS.map((envField) => (
                        <ElFormItem key={envField.key} label={envField.label}>
                          <ElInput v-model={form[envField.key]} placeholder={envField.placeholder} maxlength={200} />
                        </ElFormItem>
                      ))}
                      <ElFormItem label="超时(ms)">
                        <ElInputNumber v-model={form.timeout} min={0} step={1000} style={{ width: '100%' }} />
                      </ElFormItem>
                      <ElFormItem label="请求头">
                        <div style={{ width: '100%' }}>
                          {form.headerRows.map((headerRow, index) => (
                            <div key={index} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                              <ElInput v-model={headerRow.key} placeholder="Header 名" style={{ width: '40%' }} />
                              <ElInput v-model={headerRow.value} placeholder="值" style={{ flex: 1 }} />
                              <ElButton icon={Delete} onClick={() => form.headerRows.splice(index, 1)} />
                            </div>
                          ))}
                          <ElButton size="small" onClick={() => form.headerRows.push({ key: '', value: '' })}>
                            + 添加请求头
                          </ElButton>
                        </div>
                      </ElFormItem>
                      <ElFormItem label="查询参数">
                        <ElInput
                          v-model={form.paramsText}
                          type="textarea"
                          rows={3}
                          placeholder='JSON 对象，如 {"page":1,"pageSize":20}'
                          class={css({ fontFamily: 'monospace', fontSize: '12px' })}
                        />
                      </ElFormItem>
                      <ElFormItem label="Mock 数据">
                        <ElInput
                          v-model={form.mockDataText}
                          type="textarea"
                          rows={4}
                          placeholder="无后端时的本地 mock 响应（JSON），优先级最高"
                          class={css({ fontFamily: 'monospace', fontSize: '12px' })}
                        />
                        <div style={{ width: '100%', marginTop: '4px' }}>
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
                          <pre
                            class={css({
                              width: '100%',
                              background: 'var(--el-fill-color-light)',
                              padding: '8px',
                              borderRadius: '4px',
                              marginTop: '4px',
                            })}
                          >
                            {mockPreviewContent.value}
                          </pre>
                        )}
                      </ElFormItem>
                      <ElFormItem label="成功标识">
                        <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                          <ElInput v-model={form.resultCode} placeholder="code" />
                          <ElInput v-model={form.resultCodeValue} placeholder="0" />
                        </div>
                      </ElFormItem>
                      <ElFormItem label="数据/消息字段">
                        <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                          <ElInput v-model={form.resultData} placeholder="data" />
                          <ElInput v-model={form.resultMsg} placeholder="msg" />
                        </div>
                      </ElFormItem>
                      <ElFormItem label="请求拦截器">
                        <div style={{ width: '100%' }}>
                          <div
                            class={css({
                              fontSize: '12px',
                              color: 'var(--el-text-color-secondary)',
                              marginBottom: '6px',
                              lineHeight: 1.5,
                            })}
                          >
                            L3 数据源级：页面引用本模块数据源时，前置/后置为模块权威（页面只读，仅可追加页面后置）。
                          </div>
                          <InterceptorConfigEntry
                            caption="L3 数据源拦截器"
                            modelValue={interceptorsDraft.value}
                            onUpdate:modelValue={(value: RequestInterceptors | null) => {
                              interceptorsDraft.value = value;
                            }}
                          />
                        </div>
                      </ElFormItem>
                    </>
                  )}

                  {form.sourceType === 'static' && (
                    <ElFormItem label="静态数据">
                      <ElInput
                        v-model={form.dataText}
                        type="textarea"
                        rows={6}
                        placeholder="JSON 数据（对象或数组）"
                        class={css({ fontFamily: 'monospace', fontSize: '12px' })}
                      />
                    </ElFormItem>
                  )}

                  {form.sourceType === 'expression' && (
                    <ElFormItem label="表达式">
                      <ElInput
                        v-model={form.expressionText}
                        type="textarea"
                        rows={4}
                        placeholder="自定义表达式，如 { a: vars.page }"
                        class={css({ fontFamily: 'monospace', fontSize: '12px' })}
                      />
                    </ElFormItem>
                  )}

                  {form.sourceType === 'database' && (
                    <>
                      <ElFormItem label="连接名">
                        <ElInput v-model={form.connection} placeholder="数据源连接名" maxlength={100} />
                      </ElFormItem>
                      <ElFormItem label="查询 SQL">
                        <ElInput
                          v-model={form.sqlText}
                          type="textarea"
                          rows={4}
                          placeholder="SELECT * FROM t_user"
                          class={css({ fontFamily: 'monospace', fontSize: '12px' })}
                        />
                      </ElFormItem>
                    </>
                  )}
                </div>
              </ElScrollbar>
            </ElForm>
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
