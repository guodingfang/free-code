import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElInput, ElInputNumber, ElMessage, ElOption, ElSelect } from 'element-plus';
import { Plus, Delete } from '@element-plus/icons-vue';
import type { DataSource } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import {
  bindDataSourceLinkApi,
  getDataSourceDetailApi,
  getDataSourceListApi,
  type FieldMapping,
  type MetricEnv,
  type MetricItem,
} from '@/api';
import { ENV_OPTIONS } from '../../constants';
import { contractPathsOf } from '../../utils';
import { formGridClass, mutedClass } from '../../styles';
import Field from '../../components/Field';

interface MappingRow extends FieldMapping {
  key: number;
}

export default defineComponent({
  name: 'DataSourceBindDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    metric: { type: Object as PropType<MetricItem | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const submitting = ref(false);
    const loadingSources = ref(false);
    const loadingContract = ref(false);
    const dataSources = ref<DataSource[]>([]);
    const sourcePaths = ref<string[]>([]);
    const nextKey = ref(1);
    const form = reactive({
      dataSourceId: '',
      env: 'prod' as MetricEnv,
      priority: 0,
      mappings: [] as MappingRow[],
    });

    const metricFieldOptions = computed(() => {
      const base = ['value', 'code', 'name', 'unit', 'month', 'region'];
      return [...new Set([...(props.metric?.dimensions ?? []), ...base])];
    });

    const addMapping = () => {
      form.mappings.push({ key: nextKey.value++, sourcePath: '', metricField: '', transform: '' });
    };

    const loadDataSources = async () => {
      loadingSources.value = true;
      try {
        const { list } = await getDataSourceListApi({ page: 1, pageSize: 100 });
        dataSources.value = list;
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loadingSources.value = false;
      }
    };

    const loadContract = async () => {
      sourcePaths.value = [];
      if (!form.dataSourceId) return;
      loadingContract.value = true;
      try {
        const detail = await getDataSourceDetailApi(form.dataSourceId);
        sourcePaths.value = contractPathsOf(detail?.contract);
        if (!sourcePaths.value.length) {
          ElMessage.info('该数据源还没有契约字段，可先手工填写 sourcePath');
        }
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loadingContract.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        form.dataSourceId = '';
        form.env = 'prod';
        form.priority = 0;
        form.mappings = [];
        nextKey.value = 1;
        sourcePaths.value = [];
        addMapping();
        loadDataSources();
      },
    );

    const submit = async () => {
      if (!form.dataSourceId) {
        ElMessage.warning('请选择数据源');
        return;
      }
      const fieldMappings = form.mappings
        .map((mapping) => ({
          sourcePath: mapping.sourcePath.trim(),
          metricField: mapping.metricField.trim(),
          ...(mapping.transform?.trim() ? { transform: mapping.transform.trim() } : {}),
        }))
        .filter((mapping) => mapping.sourcePath && mapping.metricField);
      submitting.value = true;
      try {
        await bindDataSourceLinkApi({
          metricId: props.metric!.id,
          dataSourceId: form.dataSourceId,
          env: form.env,
          priority: form.priority || 0,
          fieldMappings,
        });
        ElMessage.success('已绑定');
        emit('saved');
        emit('update:modelValue', false);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title="绑定数据源"
        width="820px"
        contentHeight="64vh"
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={formGridClass}>
              <Field label="数据源" required full>
                <ElSelect
                  v-model={form.dataSourceId}
                  filterable
                  loading={loadingSources.value}
                  placeholder="选择数据源"
                  style={{ width: '100%' }}
                  onChange={loadContract}
                >
                  {dataSources.value.map((source) => (
                    <ElOption key={source.id} label={`${source.code} · ${source.name}`} value={source.id} />
                  ))}
                </ElSelect>
              </Field>
              <Field label="环境" required>
                <ElSelect v-model={form.env} style={{ width: '100%' }}>
                  {ENV_OPTIONS.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
              </Field>
              <Field label="优先级" hint="越小越优先；同一数据源多环境是多条记录">
                <ElInputNumber v-model={form.priority} min={0} controls={false} style={{ width: '100%' }} />
              </Field>

              <div class="col-span-full flex flex-col gap-2">
                <div class="flex items-center gap-2">
                  <span class="text-xs text-foreground-secondary">字段映射</span>
                  <span class={mutedClass}>
                    {loadingContract.value ? '正在读取契约字段…' : `契约字段 ${sourcePaths.value.length} 个`}
                  </span>
                  <span class="flex-1" />
                  <Button size="small" onClick={addMapping}>
                    <Plus />
                    添加映射
                  </Button>
                </div>
                <div class="grid grid-cols-[1.2fr_1fr_1fr_auto] items-center gap-2 text-[11px] text-foreground-secondary">
                  <span>契约字段（sourcePath）</span>
                  <span>指标字段</span>
                  <span>转换（可选）</span>
                  <span class="w-8" />
                </div>
                {form.mappings.map((mapping, index) => (
                  <div key={mapping.key} class="grid grid-cols-[1.2fr_1fr_1fr_auto] items-center gap-2">
                    <ElSelect
                      v-model={mapping.sourcePath}
                      filterable
                      allow-create
                      default-first-option
                      placeholder="sourcePath，如 list[].amount"
                      style={{ width: '100%' }}
                    >
                      {sourcePaths.value.map((path) => (
                        <ElOption key={path} label={path} value={path} />
                      ))}
                    </ElSelect>
                    <ElSelect
                      v-model={mapping.metricField}
                      filterable
                      allow-create
                      default-first-option
                      placeholder="指标字段，如 value"
                      style={{ width: '100%' }}
                    >
                      {metricFieldOptions.value.map((field) => (
                        <ElOption key={field} label={field} value={field} />
                      ))}
                    </ElSelect>
                    <ElInput v-model={mapping.transform} placeholder="transform（可选）" />
                    <ElButton
                      text
                      type="danger"
                      disabled={form.mappings.length <= 1}
                      onClick={() => form.mappings.splice(index, 1)}
                    >
                      <Delete />
                    </ElButton>
                  </div>
                ))}
                <span class={mutedClass}>
                  sourcePath 相对数据源契约的 responseData；P0 后端只存储，不校验字段是否存在。
                </span>
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
              <Button type="primary" loading={submitting.value} onClick={submit}>
                绑定
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
