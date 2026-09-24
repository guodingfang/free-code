import { defineComponent, reactive, ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ElButton,
  ElCheckbox,
  ElCheckboxGroup,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElOption,
  ElSelect,
  ElTabPane,
  ElTabs,
  ElTag,
} from 'element-plus';
import { ArrowLeft, Delete } from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import type {
  ComponentAsset,
  DataSource,
  DictItem,
  ModuleItem,
  ModuleStatus,
  ModuleVariable,
  RequestInterceptors,
  StyleSet,
} from '@free-code/types';
import { getModuleDetail, updateModule } from '@/api/module';
import { getDictList } from '@/api/dict';
import { getStyleSetList } from '@/api/styleSet';
import { getDataSourceList } from '@/api/dataSource';
import { getComponentList } from '@/api/component';
import { getVariableList } from '@/api/variable';
import { VxeGridWrap, TableGrid, type ITableColumn } from '@free-code/plugins/vxe-grid';
import { Card, Page, InterceptorConfigEntry } from '@free-code/ui';

type EnvKey = 'dev' | 'stg' | 'pre' | 'prd';
const ENV_KEYS: EnvKey[] = ['dev', 'stg', 'pre', 'prd'];
const ENV_LABEL: Record<EnvKey, string> = {
  dev: '开发环境',
  stg: '测试环境',
  pre: '预发布环境',
  prd: '生产环境',
};

interface EnvForm {
  apiPrefix: string;
  baseUrl: string;
  timeout: number | undefined;
  headerRows: { key: string; value: string }[];
  /** 模块级全局请求拦截器（L1；该模块 reference 数据源运行时按当前 env 生效） */
  interceptors: RequestInterceptors | null;
}

const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));
const emptyEnv = (): EnvForm => ({
  apiPrefix: '',
  baseUrl: '',
  timeout: undefined,
  headerRows: [],
  interceptors: null,
});

/** 模块详情聚合页：基本信息 / 环境配置 / 关联字典 三个 Tab */
export default defineComponent({
  name: 'ModuleDetail',
  setup() {
    const route = useRoute();
    const router = useRouter();
    const moduleId = String(route.params.id);

    const detail = ref<ModuleItem | null>(null);

    const activeTab = ref('basic');
    const basicSaving = ref(false);
    const envSaving = ref(false);

    const basicForm = reactive({
      name: '',
      status: 'enabled' as ModuleStatus,
      description: '',
      leader: '',
      icon: '',
    });

    const activeEnv = ref<EnvKey>('dev');
    const envForm = reactive<Record<EnvKey, EnvForm>>({
      dev: emptyEnv(),
      stg: emptyEnv(),
      pre: emptyEnv(),
      prd: emptyEnv(),
    });

    const dictList = ref<DictItem[]>([]);
    const dictLoading = ref(false);

    const styleSets = ref<StyleSet[]>([]);
    const styleSetLoading = ref(false);
    const checkedStyleSetIds = ref<string[]>([]);
    const styleSetSaving = ref(false);

    const dataSources = ref<DataSource[]>([]);
    const dataSourceLoading = ref(false);

    const components = ref<ComponentAsset[]>([]);
    const componentLoading = ref(false);

    const variables = ref<ModuleVariable[]>([]);
    const variableLoading = ref(false);

    const load = async () => {
      const response = await getModuleDetail(moduleId);
      if (response.code !== 0) {
        ElMessage.error(response.message);
        return;
      }
      const module = response.data;
      detail.value = module;
      basicForm.name = module.name;
      basicForm.status = module.status;
      basicForm.description = module.description || '';
      basicForm.leader = module.leader || '';
      basicForm.icon = module.icon || '';
      checkedStyleSetIds.value = module.styleSetIds || [];
      ENV_KEYS.forEach((envKey) => {
        const env = module.envs?.[envKey];
        envForm[envKey].apiPrefix = env?.apiPrefix || '';
        envForm[envKey].baseUrl = env?.baseUrl || '';
        envForm[envKey].timeout = env?.timeout;
        envForm[envKey].headerRows = Object.entries(env?.headers || {}).map(([key, value]) => ({ key, value }));
        envForm[envKey].interceptors = env?.interceptors ? clone(env.interceptors) : null;
      });
    };

    const loadDicts = async () => {
      dictLoading.value = true;
      try {
        const response = await getDictList({ moduleId, page: 1, pageSize: 100 });
        if (response.code === 0) dictList.value = response.data.list.filter((dict) => dict.moduleId === moduleId);
      } finally {
        dictLoading.value = false;
      }
    };

    const loadStyleSets = async () => {
      styleSetLoading.value = true;
      try {
        const response = await getStyleSetList({ page: 1, pageSize: 100 });
        if (response.code === 0) styleSets.value = response.data.list;
      } finally {
        styleSetLoading.value = false;
      }
    };

    const loadDataSources = async () => {
      dataSourceLoading.value = true;
      try {
        const response = await getDataSourceList({ moduleId, page: 1, pageSize: 100 });
        if (response.code === 0) dataSources.value = response.data.list;
      } finally {
        dataSourceLoading.value = false;
      }
    };

    const loadComponents = async () => {
      componentLoading.value = true;
      try {
        const response = await getComponentList({ moduleId, page: 1, pageSize: 100 });
        if (response.code === 0) components.value = response.data.list;
      } finally {
        componentLoading.value = false;
      }
    };

    const loadVariables = async () => {
      variableLoading.value = true;
      try {
        const response = await getVariableList({ moduleId, page: 1, pageSize: 100 });
        if (response.code === 0) variables.value = response.data.list;
      } finally {
        variableLoading.value = false;
      }
    };

    const saveStyleSets = async () => {
      styleSetSaving.value = true;
      try {
        const response = await updateModule(moduleId, { styleSetIds: checkedStyleSetIds.value });
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        ElMessage.success('关联样式已保存');
        detail.value = { ...detail.value!, ...response.data };
      } finally {
        styleSetSaving.value = false;
      }
    };

    const saveBasic = async () => {
      if (!basicForm.name.trim()) {
        ElMessage.warning('请填写模块名称');
        return;
      }
      basicSaving.value = true;
      try {
        const response = await updateModule(moduleId, {
          name: basicForm.name.trim(),
          status: basicForm.status,
          description: basicForm.description.trim(),
          leader: basicForm.leader.trim() || undefined,
          icon: basicForm.icon.trim() || undefined,
        });
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        ElMessage.success('基本信息已保存');
        detail.value = { ...detail.value!, ...response.data };
      } finally {
        basicSaving.value = false;
      }
    };

    const saveEnv = async () => {
      envSaving.value = true;
      try {
        const envs: ModuleItem['envs'] = {};
        ENV_KEYS.forEach((envKey) => {
          const env = envForm[envKey];
          const headers: Record<string, string> = {};
          env.headerRows.forEach((headerRow) => {
            if (headerRow.key.trim()) headers[headerRow.key.trim()] = headerRow.value;
          });
          const block: ModuleItem['envs'][EnvKey] = {
            apiPrefix: env.apiPrefix.trim(),
            baseUrl: env.baseUrl.trim(),
            timeout: env.timeout ?? undefined,
            headers,
          };
          // 拦截器清空则不带（避免残留旧值覆盖运行时）
          if (env.interceptors) block.interceptors = env.interceptors;
          envs[envKey] = block;
        });
        const response = await updateModule(moduleId, { envs });
        if (response.code !== 0) {
          ElMessage.error(response.message);
          return;
        }
        ElMessage.success('环境配置已保存');
        detail.value = { ...detail.value!, ...response.data };
      } finally {
        envSaving.value = false;
      }
    };

    const dictColumns: ITableColumn[] = [
      { field: 'dictType', title: '字典类型', width: 180 },
      { field: 'dictTypeName', title: '字典名称', width: 180 },
      { field: 'items', title: '条目数', width: 90, slots: { default: 'items' } },
      { field: 'remark', title: '备注', minWidth: 160, align: 'left', slots: { default: 'remark' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    const sourceTypeLabel: Record<string, string> = {
      api: 'HTTP 接口',
      static: '静态数据',
      expression: '自定义表达式',
      database: 'SQL 数据库',
    };

    const dataSourceColumns: ITableColumn[] = [
      { field: 'code', title: '编码', width: 150 },
      { field: 'name', title: '名称', width: 160 },
      { field: 'sourceType', title: '类型', width: 130, slots: { default: 'sourceType' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'description', title: '描述', minWidth: 180, align: 'left', slots: { default: 'description' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    const componentStatusLabel: Record<string, string> = {
      draft: '草稿',
      published: '已发布',
      offline: '已下线',
      deprecated: '已废弃',
    };
    const componentVisibilityLabel: Record<string, string> = {
      platform: '平台内置',
      shared: '团队共享',
      module: '模块私有',
    };

    const componentColumns: ITableColumn[] = [
      { field: 'code', title: '编码', width: 150 },
      { field: 'name', title: '名称', width: 160 },
      { field: 'visibility', title: '可见性', width: 100, slots: { default: 'visibility' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'version', title: '版本', width: 70, align: 'center' },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    const variableValueTypeLabel: Record<string, string> = {
      string: '字符串',
      number: '数字',
      boolean: '布尔',
      object: '对象',
    };
    const variableStatusLabel: Record<string, string> = { enabled: '启用', disabled: '停用' };

    const variableColumns: ITableColumn[] = [
      { field: 'code', title: '编码', width: 150 },
      { field: 'name', title: '名称', width: 160 },
      { field: 'valueType', title: '值类型', width: 100, slots: { default: 'valueType' } },
      { field: 'value', title: '默认值', minWidth: 160, align: 'left', slots: { default: 'value' } },
      { field: 'status', title: '状态', width: 90, slots: { default: 'status' } },
      { field: 'updatedAt', title: '更新时间', width: 175 },
    ];

    onMounted(() => {
      load();
      loadDicts();
      loadStyleSets();
      loadDataSources();
      loadComponents();
      loadVariables();
    });

    return () => (
      <Page class={css({ height: '100%', display: 'flex', flexDirection: 'column', gap: '12px' })}>
        <Card padding="12px 20px">
          <div class={css({ display: 'flex', alignItems: 'center', gap: '12px' })}>
            <ElButton link onClick={() => router.push('/admin/modules')}>
              <ArrowLeft />
              返回
            </ElButton>
            <span class={css({ fontSize: '16px', fontWeight: 600 })}>{detail.value?.name || '模块详情'}</span>
            {detail.value && (
              <ElTag size="small" type="info">
                {detail.value.code}
              </ElTag>
            )}
          </div>
        </Card>

        <Card class={css({ flex: 1, minHeight: 0 })} padding="20px">
          <ElTabs v-model={activeTab.value}>
            <ElTabPane label="基本信息" name="basic">
              <ElForm labelWidth="90px" class={css({ maxWidth: '520px' })}>
                <ElFormItem label="模块编码">
                  <ElInput modelValue={detail.value?.code || ''} disabled />
                </ElFormItem>
                <ElFormItem label="模块名称" required>
                  <ElInput v-model={basicForm.name} placeholder="如 山西新能源" maxlength={50} />
                </ElFormItem>
                <ElFormItem label="状态">
                  <ElSelect v-model={basicForm.status} style={{ width: '100%' }}>
                    <ElOption label="启用" value="enabled" />
                    <ElOption label="停用" value="disabled" />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem label="负责人">
                  <ElInput v-model={basicForm.leader} placeholder="负责人姓名" maxlength={50} />
                </ElFormItem>
                <ElFormItem label="图标">
                  <ElInput v-model={basicForm.icon} placeholder="图标名（可选，如 ep/box）" maxlength={50} />
                </ElFormItem>
                <ElFormItem label="描述">
                  <ElInput
                    v-model={basicForm.description}
                    type="textarea"
                    rows={3}
                    placeholder="模块描述"
                    maxlength={200}
                  />
                </ElFormItem>
                <ElFormItem>
                  <ElButton type="primary" loading={basicSaving.value} onClick={saveBasic}>
                    保存
                  </ElButton>
                </ElFormItem>
              </ElForm>
            </ElTabPane>

            <ElTabPane label="环境配置" name="env">
              <ElTabs v-model={activeEnv.value} type="card">
                {ENV_KEYS.map((envKey) => (
                  <ElTabPane label={ENV_LABEL[envKey]} name={envKey}>
                    <ElForm labelWidth="100px" class={css({ maxWidth: '680px' })}>
                      <ElFormItem label="API 前缀">
                        <ElInput v-model={envForm[envKey].apiPrefix} placeholder="/api" maxlength={100} />
                      </ElFormItem>
                      <ElFormItem label="Base URL">
                        <ElInput
                          v-model={envForm[envKey].baseUrl}
                          placeholder="https://api.example.com"
                          maxlength={200}
                        />
                      </ElFormItem>
                      <ElFormItem label="超时(ms)">
                        <ElInputNumber
                          v-model={envForm[envKey].timeout}
                          min={0}
                          step={1000}
                          style={{ width: '100%' }}
                        />
                      </ElFormItem>
                      <ElFormItem label="请求头">
                        <div style={{ width: '100%' }}>
                          {envForm[envKey].headerRows.map((headerRow, index) => (
                            <div key={index} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                              <ElInput v-model={headerRow.key} placeholder="Header 名" style={{ width: '40%' }} />
                              <ElInput v-model={headerRow.value} placeholder="值" style={{ flex: 1 }} />
                              <ElButton icon={Delete} onClick={() => envForm[envKey].headerRows.splice(index, 1)} />
                            </div>
                          ))}
                          <ElButton
                            size="small"
                            onClick={() => envForm[envKey].headerRows.push({ key: '', value: '' })}
                          >
                            + 添加请求头
                          </ElButton>
                        </div>
                      </ElFormItem>
                      <ElFormItem label="请求拦截器">
                        <InterceptorConfigEntry
                          caption={`L1 模块级（${ENV_LABEL[envKey]}）`}
                          modelValue={envForm[envKey].interceptors}
                          onUpdate:modelValue={(value: RequestInterceptors | null) => {
                            envForm[envKey].interceptors = value;
                          }}
                        />
                      </ElFormItem>
                    </ElForm>
                  </ElTabPane>
                ))}
              </ElTabs>
              <div class={css({ marginTop: '16px' })}>
                <ElButton type="primary" loading={envSaving.value} onClick={saveEnv}>
                  保存环境配置
                </ElButton>
              </div>
            </ElTabPane>

            <ElTabPane label={`关联字典（${dictList.value.length}）`} name="dicts">
              <VxeGridWrap columns={dictColumns} data={dictList.value} loading={dictLoading.value} autoHeight>
                {{
                  default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                    <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                      {{
                        items: ({ row }: any) => row.items?.length ?? 0,
                        remark: ({ row }: any) => <span class={css({ textAlign: 'left' })}>{row.remark || '—'}</span>,
                      }}
                    </TableGrid>
                  ),
                }}
              </VxeGridWrap>
            </ElTabPane>

            <ElTabPane label={`关联样式（${checkedStyleSetIds.value.length}）`} name="stylesets">
              <div class={css({ maxWidth: '560px' })}>
                <ElCheckboxGroup v-model={checkedStyleSetIds.value}>
                  {styleSets.value.map((styleSet) => (
                    <div
                      key={styleSet.id}
                      class={css({
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        marginBottom: '8px',
                        border: '1px solid var(--el-border-color-light)',
                        borderRadius: '4px',
                      })}
                    >
                      <ElCheckbox value={styleSet.id}>
                        <span class={css({ fontWeight: 500 })}>{styleSet.name}</span>
                        <span
                          class={css({ color: 'var(--el-text-color-secondary)', fontSize: '13px', marginLeft: '8px' })}
                        >
                          {styleSet.code}
                        </span>
                      </ElCheckbox>
                      <span class={css({ color: 'var(--el-text-color-secondary)', fontSize: '12px' })}>
                        {styleSet.description || ''}
                      </span>
                    </div>
                  ))}
                </ElCheckboxGroup>
                {styleSets.value.length === 0 && !styleSetLoading.value && (
                  <div class={css({ color: 'var(--el-text-color-secondary)' })}>
                    暂无样式集，请先在「样式集管理」中创建
                  </div>
                )}
                <div class={css({ marginTop: '16px' })}>
                  <ElButton type="primary" loading={styleSetSaving.value} onClick={saveStyleSets}>
                    保存关联样式
                  </ElButton>
                </div>
              </div>
            </ElTabPane>

            <ElTabPane label={`数据源（${dataSources.value.length}）`} name="datasources">
              <VxeGridWrap
                columns={dataSourceColumns}
                data={dataSources.value}
                loading={dataSourceLoading.value}
                autoHeight
              >
                {{
                  default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                    <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                      {{
                        sourceType: ({ row }: any) => (
                          <ElTag size="small">{sourceTypeLabel[row.sourceType] || row.sourceType}</ElTag>
                        ),
                        status: ({ row }: any) => (
                          <ElTag size="small" type={row.status === 'enabled' ? 'success' : 'info'}>
                            {row.status === 'enabled' ? '启用' : '停用'}
                          </ElTag>
                        ),
                        description: ({ row }: any) => (
                          <span class={css({ textAlign: 'left' })}>{row.description || '—'}</span>
                        ),
                      }}
                    </TableGrid>
                  ),
                }}
              </VxeGridWrap>
              {dataSources.value.length === 0 && !dataSourceLoading.value && (
                <div class={css({ color: 'var(--el-text-color-secondary)', marginTop: '12px' })}>
                  暂无数据源，请先在「数据源管理」中创建
                </div>
              )}
            </ElTabPane>

            <ElTabPane label={`变量（${variables.value.length}）`} name="variables">
              <VxeGridWrap columns={variableColumns} data={variables.value} loading={variableLoading.value} autoHeight>
                {{
                  default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                    <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                      {{
                        valueType: ({ row }: any) => (
                          <ElTag size="small" type="info">
                            {variableValueTypeLabel[row.valueType] || row.valueType}
                          </ElTag>
                        ),
                        value: ({ row }: any) => (
                          <span class={css({ fontFamily: 'monospace', fontSize: '12px' })}>
                            {row.value == null || row.value === ''
                              ? '—'
                              : typeof row.value === 'object'
                                ? JSON.stringify(row.value)
                                : String(row.value)}
                          </span>
                        ),
                        status: ({ row }: any) => (
                          <ElTag size="small" type={row.status === 'enabled' ? 'success' : 'info'}>
                            {variableStatusLabel[row.status] || row.status}
                          </ElTag>
                        ),
                      }}
                    </TableGrid>
                  ),
                }}
              </VxeGridWrap>
              {variables.value.length === 0 && !variableLoading.value && (
                <div class={css({ color: 'var(--el-text-color-secondary)', marginTop: '12px' })}>
                  暂无模块变量，请先在「变量管理」中创建
                </div>
              )}
            </ElTabPane>

            <ElTabPane label={`组件（${components.value.length}）`} name="components">
              <VxeGridWrap
                columns={componentColumns}
                data={components.value}
                loading={componentLoading.value}
                autoHeight
              >
                {{
                  default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
                    <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
                      {{
                        visibility: ({ row }: any) => (
                          <ElTag size="small" type="primary">
                            {componentVisibilityLabel[row.visibility] || row.visibility}
                          </ElTag>
                        ),
                        status: ({ row }: any) => (
                          <ElTag
                            size="small"
                            type={
                              row.status === 'published'
                                ? 'success'
                                : row.status === 'draft'
                                  ? 'warning'
                                  : row.status === 'offline'
                                    ? 'info'
                                    : 'danger'
                            }
                          >
                            {componentStatusLabel[row.status] || row.status}
                          </ElTag>
                        ),
                      }}
                    </TableGrid>
                  ),
                }}
              </VxeGridWrap>
              {components.value.length === 0 && !componentLoading.value && (
                <div class={css({ color: 'var(--el-text-color-secondary)', marginTop: '12px' })}>
                  暂无组合组件，请在编辑器中选中元素后「存为组合组件」
                </div>
              )}
            </ElTabPane>
          </ElTabs>
        </Card>
      </Page>
    );
  },
});
