import { computed, defineAsyncComponent, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import Dices from '~icons/lucide/dices';
import { Button, Dialog } from '@free-code/ui';
import {
  createMetricFromSuggestionApi,
  type KnowledgeCalcMode,
  type KnowledgeGranularity,
  type MetricSuggestionCreateDTO,
  type MetricSuggestionVO,
} from '@/api';
import { CALC_MODE_OPTIONS, GRANULARITY_OPTIONS } from '../../constants';
import {
  dividerClass,
  formGridClass,
  mutedClass,
  segmentGroupClass,
  segmentItemActiveClass,
  segmentItemClass,
  segmentItemIdleClass,
} from '../../styles';
import { cn } from '@/utils/cn';
import Field from '../../components/Field';
import { METRIC_CODE_PATTERN, createRandomMetricCode } from '../metricCode';

/** 证据片段与口径预览共用 md-editor 异步 chunk（调用方懒加载，不进列表首屏） */
const MarkdownPreview = defineAsyncComponent(() => import('../../components/MarkdownPreview'));

/** 一键创建：名称 / 单位 / 口径按证据预填，编码留空由后端生成 M{id} */
export default defineComponent({
  name: 'MetricSuggestionCreateDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    suggestion: { type: Object as PropType<MetricSuggestionVO | null>, default: null },
  },
  emits: ['update:modelValue', 'created', 'stale'],
  setup(props, { emit }) {
    const submitting = ref(false);
    const definitionView = ref<'edit' | 'preview'>('edit');
    const form = reactive({
      name: '',
      code: '',
      unit: '',
      definition: '',
      calcMode: 'remote' as KnowledgeCalcMode,
      granularity: '' as KnowledgeGranularity | '',
      dimensions: [] as string[],
    });

    const title = computed(() => (props.suggestion ? `创建指标 · ${props.suggestion.name}` : '创建指标'));

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const suggestion = props.suggestion;
        form.name = suggestion?.name ?? '';
        form.code = '';
        form.unit = suggestion?.unitHint ?? '';
        form.definition = suggestion?.definitionSnippet ?? '';
        form.calcMode = 'remote';
        form.granularity = '';
        form.dimensions = [];
        definitionView.value = 'edit';
      },
    );

    const validate = (): boolean => {
      if (!form.name.trim()) {
        ElMessage.warning('请填写指标名称');
        return false;
      }
      const code = form.code.trim().toUpperCase();
      if (code && !METRIC_CODE_PATTERN.test(code)) {
        ElMessage.warning('指标编码只能包含 A-Z、0-9、_、-，长度 1–64');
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
      const suggestion = props.suggestion;
      if (!suggestion || !validate()) return;
      const dimensions = [...new Set(form.dimensions.map((item) => item.trim()).filter(Boolean))];
      const payload: MetricSuggestionCreateDTO = {
        id: suggestion.id,
        name: form.name.trim(),
        calcMode: form.calcMode,
      };
      const code = form.code.trim().toUpperCase();
      if (code) payload.code = code;
      if (form.unit.trim()) payload.unit = form.unit.trim();
      if (form.definition.trim()) payload.definition = form.definition.trim();
      if (form.granularity) payload.granularity = form.granularity;
      if (dimensions.length) payload.dimensions = dimensions;

      submitting.value = true;
      try {
        const result = await createMetricFromSuggestionApi(payload);
        ElMessage.success('已创建为草稿指标，请补全口径后启用');
        emit('created', result);
        emit('update:modelValue', false);
      } catch (error) {
        // 1100 / 1200：候选已不存在或已被别人处理，关掉弹窗交给父级刷新该行状态
        const candidate = error as { code?: unknown; data?: { code?: unknown } } | null;
        const code = Number(candidate?.data?.code ?? candidate?.code);
        if (code === 1100 || code === 1200) {
          emit('stale');
          emit('update:modelValue', false);
        }
      } finally {
        submitting.value = false;
      }
    };

    const renderViewSwitch = () => (
      <div class={segmentGroupClass} role="tablist">
        {(
          [
            { value: 'edit', label: '编辑' },
            { value: 'preview', label: '预览' },
          ] as const
        ).map((option) => (
          <Button
            key={option.value}
            link
            role="tab"
            aria-selected={definitionView.value === option.value}
            class={cn(
              segmentItemClass,
              definitionView.value === option.value ? segmentItemActiveClass : segmentItemIdleClass,
            )}
            onClick={() => {
              definitionView.value = option.value;
            }}
          >
            {option.label}
          </Button>
        ))}
      </div>
    );

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={title.value}
        width="720px"
        contentHeight="66vh"
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={formGridClass}>
              {props.suggestion ? (
                <div class="col-span-full flex flex-col gap-1.5 rounded-base border border-border-light bg-background-subtle/40 px-4 py-3">
                  <span class="text-[12px] leading-5 text-foreground-secondary">
                    来源：{props.suggestion.documentTitle || props.suggestion.documentId}
                    {props.suggestion.frequency ? ` · 正文出现 ${props.suggestion.frequency} 次` : ''}
                  </span>
                  {props.suggestion.definitionSnippet ? (
                    <div class="max-h-[180px] overflow-auto">
                      <MarkdownPreview modelValue={props.suggestion.definitionSnippet} />
                    </div>
                  ) : null}
                </div>
              ) : null}

              <Field label="指标名称" required>
                <ElInput v-model={form.name} maxlength={100} placeholder="如 不良贷款率" />
              </Field>
              <Field label="指标编码" hint="留空由后端生成 M{候选ID}">
                {{
                  extra: () => (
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
                      maxlength={64}
                      placeholder="如 M001"
                      onInput={(value: string) => {
                        form.code = value.toUpperCase();
                      }}
                    />
                  ),
                }}
              </Field>
              <Field label="单位" hint={props.suggestion?.unitHint ? '按证据猜测，可修改' : '未识别，可留空'}>
                <ElInput v-model={form.unit} maxlength={20} placeholder="如 %" />
              </Field>
              <Field label="计算方式">
                <ElSelect v-model={form.calcMode} style={{ width: '100%' }}>
                  {CALC_MODE_OPTIONS.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
              </Field>
              <Field label="统计粒度">
                <ElSelect v-model={form.granularity} clearable style={{ width: '100%' }}>
                  {GRANULARITY_OPTIONS.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
              </Field>

              <div class={['col-span-full', dividerClass]} />

              <Field label="指标口径" full hint="默认取证据片段，建议补齐计算公式与统计范围">
                {{
                  extra: renderViewSwitch,
                  default: () =>
                    definitionView.value === 'edit' ? (
                      <ElInput v-model={form.definition} type="textarea" rows={4} maxlength={2000} />
                    ) : form.definition.trim() ? (
                      <div class="max-h-[240px] min-h-[104px] overflow-auto rounded-base border border-border-light bg-background-subtle/40 px-4 py-3">
                        <MarkdownPreview modelValue={form.definition} />
                      </div>
                    ) : (
                      <div class="flex min-h-[104px] items-center justify-center rounded-base border border-border-light bg-background-subtle/40 px-4 py-3 text-[12px] leading-5 text-foreground-secondary">
                        暂无口径内容，切回「编辑」填写
                      </div>
                    ),
                }}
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
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-between gap-2">
              <span class={mutedClass}>创建为草稿指标，补全口径并启用后才会进入 AI 规划</span>
              <div class="flex items-center gap-2">
                <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
                <Button type="primary" loading={submitting.value} onClick={submit}>
                  创建指标
                </Button>
              </div>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
