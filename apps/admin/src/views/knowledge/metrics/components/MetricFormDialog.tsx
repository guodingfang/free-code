import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import {
  createMetricApi,
  updateMetricApi,
  type KnowledgeCalcMode,
  type KnowledgeGranularity,
  type KnowledgeStatus,
  type MetricItem,
} from '@/api';
import { CALC_MODE_OPTIONS, GRANULARITY_OPTIONS, STATUS_OPTIONS } from '../../constants';
import { codeTextareaClass, dividerClass, formGridClass, mutedClass } from '../../styles';
import Field from '../../components/Field';

export default defineComponent({
  name: 'MetricFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    metric: { type: Object as PropType<MetricItem | null>, default: null },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const submitting = ref(false);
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
      },
    );

    const validate = (): boolean => {
      if (!form.code.trim()) {
        ElMessage.warning('请填写指标编码');
        return false;
      }
      if (!/^[A-Z0-9_-]{1,64}$/.test(form.code.trim().toUpperCase())) {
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
      return true;
    };

    const submit = async () => {
      if (!validate()) return;
      const dimensions = [...new Set(form.dimensions.map((item) => item.trim()).filter(Boolean))];
      const payload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        definition: form.definition.trim(),
        unit: form.unit.trim(),
        calcMode: form.calcMode,
        formulaRef: form.formulaRef.trim() || null,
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

    return () => (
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
              <Field label="指标编码" required hint={isEdit.value ? '编码创建后不可修改' : 'A-Z、0-9、_、-，长度 1–64'}>
                <ElInput
                  v-model={form.code}
                  disabled={isEdit.value}
                  maxlength={64}
                  placeholder="如 M001"
                  onInput={(value: string) => {
                    form.code = value.toUpperCase();
                  }}
                />
              </Field>
              <Field label="指标名称" required>
                <ElInput v-model={form.name} maxlength={100} placeholder="如 中长期贷款余额" />
              </Field>
              <Field label="计算方式">
                <ElSelect v-model={form.calcMode} style={{ width: '100%' }}>
                  {CALC_MODE_OPTIONS.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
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
              <Field label="公式 / 取值引用" full hint="纯文本；calcMode=local 时 P0 只存不执行">
                <ElInput
                  v-model={form.formulaRef}
                  class={codeTextareaClass}
                  type="textarea"
                  rows={4}
                  maxlength={5000}
                  placeholder="如 sum(balance) by month"
                />
              </Field>
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-between gap-2">
              <span class={mutedClass}>保存后可在指标详情里绑定数据源与字段映射</span>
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
    );
  },
});
