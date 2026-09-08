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

const clone = <T,>(v: T): T => (v == null ? v : JSON.parse(JSON.stringify(v)));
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
      const res = await getModuleDetail(moduleId);
      if (res.code !== 0) {
        ElMessage.error(res.message);
        return;
      }
      const m = res.data;
      detail.value = m;
      basicForm.name = m.name;
      basicForm.status = m.status;
      basicForm.description = m.description || '';
      basicForm.leader = m.leader || '';
      basicForm.icon = m.icon || '';
      checkedStyleSetIds.value = m.styleSetIds || [];
      ENV_KEYS.forEach((k) => {
        const e = m.envs?.[k];
        envForm[k].apiPrefix = e?.apiPrefix || '';
        envForm[k].baseUrl = e?.baseUrl || '';
        envForm[k].timeout = e?.timeout;
        envForm[k].headerRows = Object.entries(e?.headers || {}).map(([key, value]) => ({ key, value }));
        envForm[k].interceptors = e?.interceptors ? clone(e.interceptors) : null;
      });
    };

    const loadDicts = async () => {
      dictLoading.value = true;
      try {
        const res = await getDictList({ moduleId, page: 1, pageSize: 100 });
        if (res.code === 0) dictList.value = res.data.list.filter((d) => d.moduleId === moduleId);
      } finally {
        dictLoading.value = false;
      }
    };

    const loadStyleSets = async () => {
      styleSetLoading.value = true;
      try {
        const res = await getStyleSetList({ page: 1, pageSize: 100 });
        if (res.code === 0) styleSets.value = res.data.list;
      } finally {
        styleSetLoading.value = false;
      }
    };

    const loadDataSources = async () => {
      dataSourceLoading.value = true;
      try {
        const res = await getDataSourceList({ moduleId, page: 1, pageSize: 100 });
        if (res.code === 0) dataSources.value = res.data.list;
      } finally {
        dataSourceLoading.value = false;
      }
    };

    const loadComponents = async () => {
      componentLoading.value = true;
      try {
        const res = await getComponentList({ moduleId, page: 1, pageSize: 100 });
        if (res.code === 0) components.value = res.data.list;
      } finally {
        componentLoading.value = false;
      }
    };

    const loadVariables = async () => {
      variableLoading.value = true;
      try {
        const res = await getVariableList({ moduleId, page: 1, pageSize: 100 });
        if (res.code === 0) variables.value = res.data.list;
      } finally {
        variableLoading.value = false;
      }
    };

    const saveStyleSets = async () => {
      styleSetSaving.value = true;
      try {
        const res = await updateModule(moduleId, { styleSetIds: checkedStyleSetIds.value });
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        ElMessage.success('关联样式已保存');
        detail.value = { ...detail.value!, ...res.data };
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
        const res = await updateModule(moduleId, {
          name: basicForm.name.trim(),
          status: basicForm.status,
          description: basicForm.description.trim(),
          leader: basicForm.leader.trim() || undefined,
          icon: basicForm.icon.trim() || undefined,
        });
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        ElMessage.success('基本信息已保存');
        detail.value = { ...detail.value!, ...res.data };
      } finally {
        basicSaving.value = false;
      }
    };

    const saveEnv = async () => {
      envSaving.value = true;
      try {
        const envs: ModuleItem['envs'] = {};
        ENV_KEYS.forEach((k) => {
          const f = envForm[k];
          const headers: Record<string, string> = {};
          f.headerRows.forEach((r) => {
            if (r.key.trim()) headers[r.key.trim()] = r.value;
          });
          const block: ModuleItem['envs'][EnvKey] = {
            apiPrefix: f.apiPrefix.trim(),
            baseUrl: f.baseUrl.trim(),
            timeout: f.timeout ?? undefined,
            headers,
          };
          // 拦截器清空则不带（避免残留旧值覆盖运行时）
          if (f.interceptors) block.interceptors = f.interceptors;
          envs[k] = block;
        });
        const res = await updateModule(moduleId, { envs });
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        ElMessage.success('环境配置已保存');
        detail.value = { ...detail.value!, ...res.data };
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
                {ENV_KEYS.map((k) => (
                  <ElTabPane label={ENV_LABEL[k]} name={k}>
                    <ElForm labelWidth="100px" class={css({ maxWidth: '680px' })}>
                      <ElFormItem label="API 前缀">
                        <ElInput v-model={envForm[k].apiPrefix} placeholder="/api" maxlength={100} />
                      </ElFormItem>
                      <ElFormItem label="Base URL">
                        <ElInput v-model={envForm[k].baseUrl} placeholder="https://api.example.com" maxlength={200} />
                      </ElFormItem>
                      <ElFormItem label="超时(ms)">
                        <ElInputNumber v-model={envForm[k].timeout} min={0} step={1000} style={{ width: '100%' }} />
                      </ElFormItem>
                      <ElFormItem label="请求头">
                        <div style={{ width: '100%' }}>
                          {envForm[k].headerRows.map((r, i) => (
                            <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                              <ElInput v-model={r.key} placeholder="Header 名" style={{ width: '40%' }} />
                              <ElInput v-model={r.value} placeholder="值" style={{ flex: 1 }} />
                              <ElButton icon={Delete} onClick={() => envForm[k].headerRows.splice(i, 1)} />
                            </div>
                          ))}
                          <ElButton size="small" onClick={() => envForm[k].headerRows.push({ key: '', value: '' })}>
                            + 添加请求头
                          </ElButton>
                        </div>
                      </ElFormItem>
                      <ElFormItem label="请求拦截器">
                        <InterceptorConfigEntry
                          caption={`L1 模块级（${ENV_LABEL[k]}）`}
                          modelValue={envForm[k].interceptors}
                          onUpdate:modelValue={(v: RequestInterceptors | null) => {
                            envForm[k].interceptors = v;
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
                  {styleSets.value.map((s) => (
                    <div
                      key={s.id}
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
                      <ElCheckbox value={s.id}>
                        <span class={css({ fontWeight: 500 })}>{s.name}</span>
                        <span
                          class={css({ color: 'var(--el-text-color-secondary)', fontSize: '13px', marginLeft: '8px' })}
                        >
                          {s.code}
                        </span>
                      </ElCheckbox>
                      <span class={css({ color: 'var(--el-text-color-secondary)', fontSize: '12px' })}>
                        {s.description || ''}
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
