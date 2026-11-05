import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElOption, ElSelect, ElSwitch } from 'element-plus';
import type { DataSource, ModuleItem } from '@free-code/types';
import type { ModuleDataSourceDraft } from '@free-code/ai/drafts';
import { Button, Dialog } from '@free-code/ui';
import { SOURCE_TYPE_OPTIONS } from './constants';
import { useDataSourceForm } from './composables/useDataSourceForm';
import { basicGridClass, switchRowClass, switchTextClass } from './styles';
import ContractSection from './components/ContractSection';
import EnvSection from './components/EnvSection';
import FieldRow from './components/FieldRow';
import HeaderRowsEditor from './components/HeaderRowsEditor';
import InterceptorSection from './components/InterceptorSection';
import QueryBodySection from './components/QueryBodySection';
import ResponsePreview from './components/ResponsePreview';
import ResultMappingSection from './components/ResultMappingSection';
import SourceTypeFields from './components/SourceTypeFields';

/** 新建/编辑数据源弹窗：sourceType 切换动态表单，admin 用 ElInput textarea 替代 monaco CodeEditor */
export default defineComponent({
  name: 'DataSourceFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    dataSource: { type: Object as () => DataSource | null, default: null },
    modules: { type: Array as () => ModuleItem[], default: () => [] },
    /** AI 生成的草稿：新建时预填编码 / 地址 / 参数 / 响应映射（保存仍由用户确认） */
    draft: { type: Object as () => ModuleDataSourceDraft | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const dataSourceForm = useDataSourceForm({
      visible: () => props.modelValue,
      dataSource: () => props.dataSource,
      draft: () => props.draft,
      onSaved: () => emit('saved'),
      onClose: () => emit('update:modelValue', false),
    });
    const { form } = dataSourceForm;

    const handleClose = () => emit('update:modelValue', false);

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={dataSourceForm.isEdit() ? '编辑数据源' : '新建数据源'}
        width="860px"
        contentPadding="12px 0 8px 0"
        autoHeight
        contentHeight="68vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div>
              <div class={basicGridClass}>
                <FieldRow
                  label="数据源编码"
                  required
                  title={dataSourceForm.isEdit() ? '数据源编码创建后不可修改' : undefined}
                >
                  <ElInput
                    v-model_trim={form.code}
                    placeholder="唯一编码，如 user_list"
                    maxlength={50}
                    disabled={dataSourceForm.isEdit()}
                  />
                </FieldRow>
                <FieldRow label="数据源名称" required>
                  <ElInput v-model_trim={form.name} placeholder="如 用户列表" maxlength={50} />
                </FieldRow>
                <FieldRow label="归属模块" required>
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
                  </ElSelect>
                </FieldRow>
                <FieldRow label="类型">
                  <ElSelect v-model={form.sourceType} style={{ width: '100%' }}>
                    {SOURCE_TYPE_OPTIONS.map((option) => (
                      <ElOption key={option.value} label={option.label} value={option.value} />
                    ))}
                  </ElSelect>
                </FieldRow>
                <FieldRow label="状态">
                  <div class={switchRowClass}>
                    <ElSwitch v-model={form.status} active-value="enabled" inactive-value="disabled" />
                    <span class={switchTextClass}>{form.status === 'enabled' ? '启用' : '停用'}</span>
                  </div>
                </FieldRow>
                <FieldRow label="自动加载">
                  <div class={switchRowClass}>
                    <ElSwitch v-model={form.autoLoad} />
                    <span class={switchTextClass}>{form.autoLoad ? '加载时自动请求' : '手动触发'}</span>
                  </div>
                </FieldRow>
                <FieldRow label="描述" full>
                  <ElInput
                    v-model={form.description}
                    type="textarea"
                    rows={2}
                    placeholder="数据源说明（可选）"
                    maxlength={200}
                  />
                </FieldRow>
              </div>

              {form.sourceType === 'api' && (
                <>
                  <EnvSection form={form} />
                  <HeaderRowsEditor rows={form.headerRows} />
                  <QueryBodySection form={form} bodyMethod={dataSourceForm.isBodyMethod.value} />
                  <ResponsePreview
                    form={form}
                    showPreview={dataSourceForm.showMockPreview.value}
                    previewContent={dataSourceForm.mockPreviewContent.value}
                    onTogglePreview={() => {
                      dataSourceForm.showMockPreview.value = !dataSourceForm.showMockPreview.value;
                    }}
                  />
                  <ResultMappingSection form={form} />
                  <ContractSection
                    contract={form.contract}
                    showBody={dataSourceForm.isBodyMethod.value}
                    onUpdateContract={(value) => {
                      form.contract = value;
                    }}
                  />
                  <InterceptorSection
                    draft={dataSourceForm.interceptorsDraft.value}
                    onUpdateDraft={(value) => {
                      dataSourceForm.interceptorsDraft.value = value;
                    }}
                  />
                </>
              )}

              <SourceTypeFields form={form} />
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>取消</Button>
              <Button type="primary" loading={dataSourceForm.submitting.value} onClick={dataSourceForm.submit}>
                保存
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
