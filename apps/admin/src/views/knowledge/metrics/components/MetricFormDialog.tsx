import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import Dices from '~icons/lucide/dices';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import {
  createMetricApi,
  getLinksApi,
  updateMetricApi,
  type KnowledgeCalcMode,
  type KnowledgeGranularity,
  type KnowledgeStatus,
  type LinkItem,
  type MetricEnv,
  type MetricItem,
} from '@/api';
import { ENV_LABEL, GRANULARITY_OPTIONS, METRIC_FORMULA_MAX_LENGTH, STATUS_OPTIONS } from '../../constants';
import { dividerClass, fieldHintClass, formGridClass, mutedClass } from '../../styles';
import Field from '../../components/Field';
import { LazyCodeEditor } from '@/components/code/lazyCodeEditor';
import CalcModePicker from './CalcModePicker';
import DataSourceBindDialog from './DataSourceBindDialog';
import { METRIC_CODE_PATTERN, createRandomMetricCode } from '../metricCode';

export default defineComponent({
  name: 'MetricFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    metric: { type: Object as PropType<MetricItem | null>, default: null },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved', 'changed'],
  setup(props, { emit }) {
    const submitting = ref(false);
    const bindings = ref<LinkItem[]>([]);
    const bindingsLoading = ref(false);
    const bindVisible = ref(false);
    const form = reactive({
      code: '',
      name: '',
      definition: '',
      unit: '',
      calcMode: 'remote' as KnowledgeCalcMode,
      formulaRef: '',
      granularity: '' as KnowledgeGranularity | '',
      dimensions: [] as string[],
      moduleId: '',
      status: 'active' as KnowledgeStatus,
    });

    const isEdit = computed(() => !!props.metric);
    const isRemote = computed(() => form.calcMode === 'remote');
    const bindingEnvs = computed(() => {
      const envs = [...new Set(bindings.value.map((link) => link.env).filter((env): env is MetricEnv => !!env))];
      return envs.map((env) => ENV_LABEL[env]).join(' / ');
    });
    const formulaLabel = computed(() => (form.calcMode === 'metric_service' ? '指标服务引用' : '公式 / 取值引用'));
    const formulaHint = computed(() =>
      form.calcMode === 'metric_service' ? 'P0 只保存，不会调用外部服务' : 'P0 只保存不执行；支持表达式 / 取值引用',
    );
    const formulaOverflow = computed(() => form.formulaRef.length > METRIC_FORMULA_MAX_LENGTH);
    const footerHint = computed(() => {
      if (isRemote.value) {
        return isEdit.value ? '绑定可在这里管理；保存指标不会影响已有绑定' : '保存后可在指标详情里绑定数据源与字段映射';
      }
      return footerHintOf(form.calcMode);
    });

    const loadBindings = async () => {
      if (!props.metric) {
        bindings.value = [];
        return;
      }
      bindingsLoading.value = true;
      try {
        bindings.value = await getLinksApi({
          sourceType: 'metric',
          sourceId: props.metric.id,
          targetType: 'dataSource',
        });
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        bindingsLoading.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const metric = props.metric;
        form.code = metric?.code ?? '';
        form.name = metric?.name ?? '';
        form.definition = metric?.definition ?? '';
        form.unit = metric?.unit ?? '';
        form.calcMode = metric?.calcMode ?? 'remote';
        form.formulaRef = metric?.formulaRef ?? '';
        form.granularity = metric?.granularity ?? '';
        form.dimensions = [...(metric?.dimensions ?? [])];
        form.moduleId = metric?.moduleId ?? '';
        form.status = metric?.status ?? 'active';
        bindings.value = [];
        if (metric) loadBindings();
      },
    );

    const validate = (): boolean => {
      if (!form.code.trim()) {
        ElMessage.warning('请填写指标编码');
        return false;
      }
      if (!METRIC_CODE_PATTERN.test(form.code.trim().toUpperCase())) {
        ElMessage.warning('指标编码只能包含 A-Z、0-9、_、-，长度 1–64');
        return false;
      }
      if (!form.name.trim()) {
        ElMessage.warning('请填写指标名称');
        return false;
      }
      const dimensions = [...new Set(form.dimensions.map((item) => item.trim()).filter(Boolean))];
      if (dimensions.length > 20) {
        ElMessage.warning('维度最多 20 个');
        return false;
      }
      if (dimensions.some((item) => item.length > 50)) {
        ElMessage.warning('单个维度不能超过 50 个字符');
        return false;
      }
      if (!isRemote.value && formulaOverflow.value) {
        ElMessage.warning(`公式不能超过 ${METRIC_FORMULA_MAX_LENGTH.toLocaleString()} 个字符`);
        return false;
      }
      return true;
    };

    const submit = async () => {
      if (!validate()) return;
      const dimensions = [...new Set(form.dimensions.map((item) => item.trim()).filter(Boolean))];
      // 远程取数不保存公式：切换模式时内容仍留在表单里，落库时才清理
      const formulaRef = isRemote.value ? null : form.formulaRef.trim() || null;
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        definition: form.definition.trim(),
        unit: form.unit.trim(),
        calcMode: form.calcMode,
        formulaRef,
        granularity: form.granularity || null,
        dimensions,
        moduleId: form.moduleId || null,
        status: form.status,
      };
      submitting.value = true;
      try {
        if (isEdit.value) {
          await updateMetricApi(props.metric!.id, payload);
          ElMessage.success('已保存');
        } else {
          await createMetricApi(payload);
          ElMessage.success('指标创建成功');
        }
        emit('saved');
        emit('update:modelValue', false);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        submitting.value = false;
      }
    };

    const renderRemoteConfig = () => {
      if (!isEdit.value) {
        return (
          <div class="col-span-full rounded-base border border-dashed border-border-light bg-background-subtle/40 px-3.5 py-3 text-[12px] leading-5 text-foreground-secondary">
            保存后可在指标详情里绑定数据源与字段映射；远程取数不保存公式。
          </div>
        );
      }
      return (
        <div class="col-span-full flex items-center justify-between gap-3 rounded-base border border-border-light bg-background-subtle/40 px-3.5 py-3">
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="text-[13px] font-medium text-foreground-emphasis">
              {bindingsLoading.value ? '读取绑定…' : `已绑定 ${bindings.value.length} 条数据源`}
            </span>
            <span class="text-[11px] leading-4 text-foreground-secondary">
              {bindingEnvs.value ? `涉及环境：${bindingEnvs.value}` : '字段映射决定每个取数字段从哪个接口取得'}
            </span>
          </div>
          <Button size="small" onClick={() => (bindVisible.value = true)}>
            绑定数据源
          </Button>
        </div>
      );
    };

    const renderFormulaConfig = () => (
      <Field label={formulaLabel.value} full hint={formulaHint.value}>
        <LazyCodeEditor
          v-model={form.formulaRef}
          language="plaintext"
          height="180px"
          expandable={false}
          showFormat={false}
          title={formulaLabel.value}
        />
        <span class={[fieldHintClass, formulaOverflow.value ? 'text-danger' : '']}>
          {form.formulaRef.length.toLocaleString()} / {METRIC_FORMULA_MAX_LENGTH.toLocaleString()} 字符
        </span>
      </Field>
    );

    return () => (
      <>
        <Dialog
          modelValue={props.modelValue}
          title={isEdit.value ? '编辑指标' : '新建指标'}
          width="720px"
          contentHeight="66vh"
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            default: () => (
              <div class={formGridClass}>
                <Field
                  label="指标编码"
                  required
                  hint={isEdit.value ? '编码创建后不可修改' : 'A-Z、0-9、_、-，长度 1–64'}
                >
                  {{
                    extra: () =>
                      isEdit.value ? null : (
                        <Button
                          link
                          size="small"
                          onClick={() => {
                            form.code = createRandomMetricCode();
                          }}
                        >
                          <Dices class="size-3.5" />
                          随机生成
                        </Button>
                      ),
                    default: () => (
                      <ElInput
                        v-model={form.code}
                        disabled={isEdit.value}
                        maxlength={64}
                        placeholder="如 M001"
                        onInput={(value: string) => {
                          form.code = value.toUpperCase();
                        }}
                      />
                    ),
                  }}
                </Field>
                <Field label="指标名称" required>
                  <ElInput v-model={form.name} maxlength={100} placeholder="如 中长期贷款余额" />
                </Field>
                <Field label="计算方式" full hint="切换后下方配置区随之变化，已填写的公式按模式保留">
                  <CalcModePicker v-model={form.calcMode} />
                </Field>
                <Field label="单位">
                  <ElInput v-model={form.unit} maxlength={20} placeholder="如 万元" />
                </Field>
                <Field label="统计粒度">
                  <ElSelect v-model={form.granularity} clearable style={{ width: '100%' }}>
                    {GRANULARITY_OPTIONS.map((option) => (
                      <ElOption key={option.value} label={option.label} value={option.value} />
                    ))}
                  </ElSelect>
                </Field>
                <Field label="归属模块" hint="不选 = 全局指标">
                  <ElSelect v-model={form.moduleId} clearable filterable style={{ width: '100%' }}>
                    {props.modules.map((module) => (
                      <ElOption key={module.id} label={module.name} value={module.id} />
                    ))}
                  </ElSelect>
                </Field>
                <Field label="状态">
                  <ElSelect v-model={form.status} style={{ width: '100%' }}>
                    {STATUS_OPTIONS.map((option) => (
                      <ElOption key={option.value} label={option.label} value={option.value} />
                    ))}
                  </ElSelect>
                </Field>
                <Field label="维度" full hint="自由字符串，最多 20 个，输入后回车创建">
                  <ElSelect
                    v-model={form.dimensions}
                    multiple
                    filterable
                    allow-create
                    default-first-option
                    placeholder="如 month / region / productType"
                    style={{ width: '100%' }}
                  >
                    {form.dimensions.map((dimension) => (
                      <ElOption key={dimension} label={dimension} value={dimension} />
                    ))}
                  </ElSelect>
                </Field>
                <div class={['col-span-full', dividerClass]} />
                <Field label="指标定义" full>
                  <ElInput v-model={form.definition} type="textarea" rows={3} maxlength={2000} placeholder="口径说明" />
                </Field>
                {isRemote.value ? renderRemoteConfig() : renderFormulaConfig()}
              </div>
            ),
            footer: () => (
              <div class="flex items-center justify-between gap-2">
                <span class={mutedClass}>{footerHint.value}</span>
                <div class="flex items-center gap-2">
                  <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
                  <Button type="primary" loading={submitting.value} onClick={submit}>
                    {isEdit.value ? '保存' : '创建指标'}
                  </Button>
                </div>
              </div>
            ),
          }}
        </Dialog>
        {props.metric ? (
          <DataSourceBindDialog
            v-model={bindVisible.value}
            metric={props.metric}
            onSaved={() => {
              loadBindings();
              emit('changed');
            }}
          />
        ) : null}
      </>
    );
  },
});

function footerHintOf(mode: KnowledgeCalcMode) {
  return mode === 'metric_service' ? '指标服务引用仅保存，P0 不调用外部服务' : '公式仅保存，P0 不执行';
}
