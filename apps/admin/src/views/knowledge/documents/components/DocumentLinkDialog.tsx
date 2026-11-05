import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElInputNumber, ElMessage, ElOption, ElSelect } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import {
  bindMetricLinkApi,
  bindPageLinkApi,
  getMetricListApi,
  getPageListApi,
  type DocumentChunk,
  type MetricLinkType,
  type PageLinkType,
} from '@/api';
import { METRIC_LINK_TYPE_OPTIONS, PAGE_LINK_TYPE_OPTIONS } from '../../constants';
import { formGridClass, mutedClass } from '../../styles';
import Field from '../../components/Field';

type LinkKind = 'page' | 'metric';

interface PickerOption {
  id: string;
  name: string;
}

export default defineComponent({
  name: 'DocumentLinkDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    documentId: { type: String, required: true },
    kind: { type: String as PropType<LinkKind>, default: 'page' },
    chunks: { type: Array as PropType<DocumentChunk[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const submitting = ref(false);
    const optionsLoading = ref(false);
    const options = ref<PickerOption[]>([]);
    const form = reactive({
      targetId: '',
      linkType: 'implements' as string,
      pageVersion: undefined as number | undefined,
      evidenceChunkId: '',
    });

    const isPage = computed(() => props.kind === 'page');
    const title = computed(() => (isPage.value ? '关联页面' : '关联指标'));

    const loadOptions = async (keyword = '') => {
      optionsLoading.value = true;
      try {
        if (isPage.value) {
          const { list } = await getPageListApi({ keyword, page: 1, pageSize: 20 });
          options.value = list.map((page) => ({ id: page.id, name: page.name }));
        } else {
          const { list } = await getMetricListApi({ keyword, page: 1, pageSize: 20 });
          options.value = list.map((metric) => ({ id: metric.id, name: `${metric.code} · ${metric.name}` }));
        }
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        optionsLoading.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        form.targetId = '';
        form.linkType = isPage.value ? 'implements' : 'defines';
        form.pageVersion = undefined;
        form.evidenceChunkId = '';
        loadOptions();
      },
    );

    const submit = async () => {
      if (!form.targetId) {
        ElMessage.warning(isPage.value ? '请选择页面' : '请选择指标');
        return;
      }
      submitting.value = true;
      try {
        if (isPage.value) {
          await bindPageLinkApi({
            documentId: props.documentId,
            pageId: form.targetId,
            linkType: form.linkType as PageLinkType,
            pageVersion: form.pageVersion ?? null,
          });
        } else {
          await bindMetricLinkApi({
            documentId: props.documentId,
            metricId: form.targetId,
            linkType: form.linkType as MetricLinkType,
            evidenceChunkId: form.evidenceChunkId || null,
          });
        }
        ElMessage.success('已关联');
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
        title={title.value}
        width="560px"
        autoHeight
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={formGridClass}>
              <Field label={isPage.value ? '页面' : '指标'} required full>
                <ElSelect
                  v-model={form.targetId}
                  filterable
                  remote
                  remoteMethod={loadOptions}
                  loading={optionsLoading.value}
                  placeholder={isPage.value ? '输入页面名称搜索' : '输入指标编码 / 名称搜索'}
                  style={{ width: '100%' }}
                >
                  {options.value.map((option) => (
                    <ElOption key={option.id} label={option.name} value={option.id} />
                  ))}
                </ElSelect>
              </Field>
              <Field label="关联类型" required>
                <ElSelect v-model={form.linkType} style={{ width: '100%' }}>
                  {(isPage.value ? PAGE_LINK_TYPE_OPTIONS : METRIC_LINK_TYPE_OPTIONS).map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
              </Field>
              {isPage.value ? (
                <Field label="页面版本" hint="留空 = 当前版本；填数字 = 关联时的版本快照">
                  <ElInputNumber
                    v-model={form.pageVersion}
                    min={1}
                    controls={false}
                    placeholder="当前版本"
                    style={{ width: '100%' }}
                  />
                </Field>
              ) : (
                <Field label="证据切块" hint="可选；必须属于当前文档">
                  <ElSelect
                    v-model={form.evidenceChunkId}
                    clearable
                    filterable
                    placeholder="不指定"
                    style={{ width: '100%' }}
                  >
                    {props.chunks.map((chunk) => (
                      <ElOption
                        key={chunk.id}
                        label={`#${chunk.chunkNo} ${chunk.headingPath || chunk.text.slice(0, 30)}`}
                        value={chunk.id}
                      />
                    ))}
                  </ElSelect>
                </Field>
              )}
              <div class={[mutedClass, 'col-span-full']}>
                重复关联会按业务键更新，不会报错；目标失效时后端会返回 stale 标记。
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
              <Button type="primary" loading={submitting.value} onClick={submit}>
                关联
              </Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
