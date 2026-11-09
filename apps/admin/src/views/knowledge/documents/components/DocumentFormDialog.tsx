import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import {
  importDocumentApi,
  updateDocumentApi,
  type DocumentItem,
  type KnowledgeDocType,
  type KnowledgeSensitivity,
  type KnowledgeStatus,
} from '@/api';
import {
  DOC_TYPE_LABEL,
  DOC_TYPE_OPTIONS,
  SENSITIVITY_LABEL,
  SENSITIVITY_OPTIONS,
  STATUS_OPTIONS,
} from '../../constants';
import { codeTextareaClass, dividerClass, fieldHintClass, formGridClass, mutedClass } from '../../styles';
import Field from '../../components/Field';

export type DocumentFormMode = 'create' | 'edit' | 'append';

/** 表单只读元数据；DocumentDetail 的 currentVersion 是对象，不能直接当 DocumentItem 用。 */
export type DocumentFormSource = Pick<
  DocumentItem,
  'id' | 'title' | 'moduleId' | 'docType' | 'tags' | 'sensitivity' | 'status'
>;

const CONTENT_MAX_LENGTH = 2_000_000;

export default defineComponent({
  name: 'DocumentFormDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    mode: { type: String as PropType<DocumentFormMode>, default: 'create' },
    document: { type: Object as PropType<DocumentFormSource | null>, default: null },
    /** 追加版本时用来判断后端是否因内容未变而返回旧版本 */
    currentVersion: { type: Number, default: 0 },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const submitting = ref(false);
    const form = reactive({
      title: '',
      moduleId: '',
      docType: 'requirement' as KnowledgeDocType,
      tags: [] as string[],
      sensitivity: 'internal' as KnowledgeSensitivity,
      status: 'active' as KnowledgeStatus,
      contentMd: '',
    });

    const isEdit = computed(() => props.mode === 'edit');
    const isAppend = computed(() => props.mode === 'append');
    const title = computed(() => {
      if (isEdit.value) return '编辑文档元数据';
      return isAppend.value ? '追加版本' : '新建文档';
    });
    const moduleName = computed(() => {
      if (!form.moduleId) return '全局';
      return props.modules.find((module) => module.id === form.moduleId)?.name || form.moduleId;
    });
    const footerHint = computed(() => {
      if (isEdit.value) return '元数据修改不会产生新版本';
      if (isAppend.value) return '新版本保存后自动解析并切块，旧版本保留';
      return '保存后自动解析并按标题切块';
    });

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        const document = props.document;
        form.title = document?.title ?? '';
        form.moduleId = document?.moduleId ?? '';
        form.docType = document?.docType ?? 'requirement';
        form.tags = [...(document?.tags ?? [])];
        form.sensitivity = document?.sensitivity ?? 'internal';
        form.status = document?.status ?? 'active';
        form.contentMd = '';
      },
    );

    const normalizeTags = () => [...new Set(form.tags.map((tag) => tag.trim()).filter(Boolean))];

    const validate = (): boolean => {
      if (!form.title.trim()) {
        ElMessage.warning('请填写文档标题');
        return false;
      }
      if (form.title.trim().length > 255) {
        ElMessage.warning('文档标题不能超过 255 个字符');
        return false;
      }
      const tags = normalizeTags();
      if (tags.length > 20) {
        ElMessage.warning('标签最多 20 个');
        return false;
      }
      if (tags.some((tag) => tag.length > 50)) {
        ElMessage.warning('单个标签不能超过 50 个字符');
        return false;
      }
      if (!isEdit.value) {
        if (!form.contentMd.trim()) {
          ElMessage.warning('请填写 Markdown 正文');
          return false;
        }
        if (form.contentMd.length > CONTENT_MAX_LENGTH) {
          ElMessage.warning('正文不能超过 2,000,000 个字符');
          return false;
        }
      }
      return true;
    };

    const submit = async () => {
      if (!validate()) return;
      const tags = normalizeTags();
      submitting.value = true;
      try {
        if (isEdit.value) {
          await updateDocumentApi({
            id: props.document!.id,
            title: form.title.trim(),
            // P0 的 moduleId: null 表示不修改，因此清空模块不会生效
            ...(form.moduleId ? { moduleId: form.moduleId } : {}),
            docType: form.docType,
            tags,
            sensitivity: form.sensitivity,
            status: form.status,
          });
          ElMessage.success('已保存');
        } else {
          const result = await importDocumentApi({
            title: form.title.trim(),
            ...(form.moduleId ? { moduleId: form.moduleId } : {}),
            docType: form.docType,
            tags,
            sensitivity: form.sensitivity,
            contentMd: form.contentMd,
            ...(isAppend.value && props.document ? { documentId: props.document.id } : {}),
          });
          if (isAppend.value && (result.unchanged || result.version === props.currentVersion)) {
            // 正文与历史版本一致时后端复用旧版本，不会生成 v+1
            ElMessage.info(`内容未变化，仍为 v${result.version}`);
          } else if (result.ingestStatus === 'failed') {
            ElMessage.warning(`已保存 v${result.version}，但切块失败：${result.errorMessage || '未知原因'}`);
          } else {
            ElMessage.success(`已保存 v${result.version}，切块 ${result.chunkCount} 个`);
          }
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
        title={title.value}
        width="760px"
        contentHeight="68vh"
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class={formGridClass}>
              {isAppend.value ? (
                <div class="col-span-full flex flex-col gap-2 rounded-base border border-border-light bg-background-subtle/40 px-4 py-3">
                  <span class="text-[13px] font-medium text-foreground-emphasis">{form.title}</span>
                  <div class="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-foreground-secondary">
                    <span>归属模块：{moduleName.value}</span>
                    <span>文档类型：{DOC_TYPE_LABEL[form.docType]}</span>
                    <span>密级：{SENSITIVITY_LABEL[form.sensitivity]}</span>
                    <span>标签：{form.tags.length ? form.tags.join('、') : '—'}</span>
                  </div>
                  <span class={mutedClass}>元数据跟随文档，本次只追加正文；如需修改请使用「编辑元数据」。</span>
                </div>
              ) : (
                <>
                  <Field label="文档标题" required full>
                    <ElInput v-model={form.title} maxlength={255} placeholder="如 中长期贷款需求" />
                  </Field>
                  <Field label="归属模块" hint={isEdit.value ? 'P0 不支持把已有文档移出模块' : '不选 = 全局文档'}>
                    <ElSelect v-model={form.moduleId} clearable filterable placeholder="全局" style={{ width: '100%' }}>
                      {props.modules.map((module) => (
                        <ElOption key={module.id} label={module.name} value={module.id} />
                      ))}
                    </ElSelect>
                  </Field>
                  <Field label="文档类型" required>
                    <ElSelect v-model={form.docType} style={{ width: '100%' }}>
                      {DOC_TYPE_OPTIONS.map((option) => (
                        <ElOption key={option.value} label={option.label} value={option.value} />
                      ))}
                    </ElSelect>
                  </Field>
                  <Field label="密级" required>
                    <ElSelect v-model={form.sensitivity} style={{ width: '100%' }}>
                      {SENSITIVITY_OPTIONS.map((option) => (
                        <ElOption key={option.value} label={option.label} value={option.value} />
                      ))}
                    </ElSelect>
                  </Field>
                  {isEdit.value ? (
                    <Field label="状态">
                      <ElSelect v-model={form.status} style={{ width: '100%' }}>
                        {STATUS_OPTIONS.map((option) => (
                          <ElOption key={option.value} label={option.label} value={option.value} />
                        ))}
                      </ElSelect>
                    </Field>
                  ) : null}
                  <Field label="标签" full hint="最多 20 个，输入后回车创建">
                    <ElSelect
                      v-model={form.tags}
                      multiple
                      filterable
                      allow-create
                      default-first-option
                      placeholder="选择或输入标签"
                      style={{ width: '100%' }}
                    >
                      {props.tagOptions.map((tag) => (
                        <ElOption key={tag} label={tag} value={tag} />
                      ))}
                    </ElSelect>
                  </Field>
                </>
              )}
              <div class={['col-span-full', dividerClass]} />
              {!isEdit.value ? (
                <Field
                  label={isAppend.value ? '新版本正文（Markdown）' : '文档正文（Markdown）'}
                  required
                  full
                  hint={isAppend.value ? undefined : '同步解析、切块；正文不超过 2,000,000 字符'}
                >
                  <ElInput
                    v-model={form.contentMd}
                    class={codeTextareaClass}
                    type="textarea"
                    rows={14}
                    placeholder={'# 需求标题\n\n正文...'}
                  />
                  <span class={fieldHintClass}>
                    {form.contentMd.length.toLocaleString()} / {CONTENT_MAX_LENGTH.toLocaleString()} 字符
                  </span>
                </Field>
              ) : (
                <div class={[mutedClass, 'col-span-full']}>修改正文请使用「追加版本」；元数据修改不会产生新版本。</div>
              )}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-between gap-2">
              <span class={mutedClass}>{footerHint.value}</span>
              <div class="flex items-center gap-2">
                <Button onClick={() => emit('update:modelValue', false)}>取消</Button>
                <Button type="primary" loading={submitting.value} onClick={submit}>
                  {isEdit.value ? '保存' : isAppend.value ? '追加版本' : '保存并切块'}
                </Button>
              </div>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
