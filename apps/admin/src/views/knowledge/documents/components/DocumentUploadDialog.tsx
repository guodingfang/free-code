import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElMessage, ElOption, ElProgress, ElSelect, ElUpload } from 'element-plus';
import type { UploadFile, UploadInstance, UploadUserFile } from 'element-plus';
import UploadIcon from '~icons/lucide/upload';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import { uploadDocumentApi, type KnowledgeDocType, type KnowledgeSensitivity } from '@/api';
import { DOC_TYPE_LABEL, DOC_TYPE_OPTIONS, SENSITIVITY_LABEL, SENSITIVITY_OPTIONS } from '../../constants';
import { dividerClass, fieldHintClass, formGridClass, mutedClass } from '../../styles';
import Field from '../../components/Field';
import type { DocumentFormSource } from './DocumentFormDialog';
import { KNOWLEDGE_UPLOAD_ACCEPT, validateKnowledgeUploadFile } from '../uploadFile';
import { describeKnowledgeError } from '../requestError';
import { announceImportResult } from '../importResult';

export type DocumentUploadMode = 'create' | 'append';

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

/** 上传文件：后端只保存转换后的 Markdown，原始文件不落库；一次只传一个文件 */
export default defineComponent({
  name: 'DocumentUploadDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    mode: { type: String as PropType<DocumentUploadMode>, default: 'create' },
    document: { type: Object as PropType<DocumentFormSource | null>, default: null },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const uploadRef = ref<UploadInstance>();
    const fileList = ref<UploadUserFile[]>([]);
    const selectedFile = ref<File | null>(null);
    const uploading = ref(false);
    const progress = ref(0);
    const errorText = ref('');

    const form = reactive({
      title: '',
      moduleId: '',
      docType: 'requirement' as KnowledgeDocType,
      tags: [] as string[],
      sensitivity: 'internal' as KnowledgeSensitivity,
    });

    const isAppend = computed(() => props.mode === 'append');
    const title = computed(() => (isAppend.value ? '上传新版本' : '上传文档'));

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        fileList.value = [];
        selectedFile.value = null;
        errorText.value = '';
        progress.value = 0;
        form.title = isAppend.value ? (props.document?.title ?? '') : '';
        form.moduleId = props.document?.moduleId ?? '';
        form.docType = props.document?.docType ?? 'requirement';
        form.tags = [...(props.document?.tags ?? [])];
        form.sensitivity = props.document?.sensitivity ?? 'internal';
        uploadRef.value?.clearFiles();
      },
    );

    const rejectFile = (message: string) => {
      selectedFile.value = null;
      fileList.value = [];
      uploadRef.value?.clearFiles();
      ElMessage.warning(message);
    };

    const handleChange = (uploadFile: UploadFile) => {
      errorText.value = '';
      const raw = uploadFile.raw;
      if (!raw) return;
      const invalidReason = validateKnowledgeUploadFile(raw);
      if (invalidReason) {
        rejectFile(invalidReason);
        return;
      }
      selectedFile.value = raw;
      fileList.value = [uploadFile];
    };

    const normalizeTags = () => [...new Set(form.tags.map((tag) => tag.trim()).filter(Boolean))];

    /**
     * 追加版本只带 documentId + file：后端已明确「传了 documentId 时，未传的
     * title / moduleId / docType / sensitivity / tags 一律保留原值」，不再全量回传元数据。
     */
    const buildPayload = () => {
      const source = props.document;
      if (isAppend.value && source) return { documentId: source.id };
      return {
        ...(form.title.trim() ? { title: form.title.trim() } : {}),
        ...(form.moduleId ? { moduleId: form.moduleId } : {}),
        docType: form.docType,
        sensitivity: form.sensitivity,
        tags: normalizeTags(),
      };
    };

    const submit = async () => {
      if (!selectedFile.value) {
        ElMessage.warning('请选择要上传的文件');
        return;
      }
      errorText.value = '';
      uploading.value = true;
      progress.value = 0;
      try {
        const result = await uploadDocumentApi(
          { file: selectedFile.value, ...buildPayload() },
          {
            onUploadProgress: (event) => {
              progress.value = event.total ? Math.min(99, Math.round((event.loaded / event.total) * 100)) : 0;
            },
          },
        );
        progress.value = 100;
        announceImportResult(result);
        emit('saved');
        emit('update:modelValue', false);
      } catch (error) {
        errorText.value = describeKnowledgeError(error);
      } finally {
        uploading.value = false;
      }
    };

    const footerHint = computed(() => {
      if (uploading.value) return selectedFile.value ? `正在上传 ${selectedFile.value.name}` : '正在上传';
      if (isAppend.value) return '内容未变化时不会创建新版本，原版本保留';
      return '上传后自动解析并按标题切块；同名文件不会自动去重';
    });

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={title.value}
        width="720px"
        contentHeight="66vh"
        appendToBody
        showClose={!uploading.value}
        closeOnPressEscape={!uploading.value}
        onUpdate:modelValue={(value: boolean) => {
          if (!uploading.value) emit('update:modelValue', value);
        }}
      >
        {{
          default: () => (
            <div class={formGridClass}>
              {isAppend.value && props.document ? (
                <div class="col-span-full flex flex-col gap-1.5 rounded-base border border-border-light bg-background-subtle/40 px-4 py-3">
                  <span class="text-[13px] font-medium text-foreground-emphasis">{props.document.title}</span>
                  <span class={mutedClass}>元数据跟随文档，本次只追加正文；如需修改请使用「编辑元数据」。</span>
                </div>
              ) : null}

              <Field
                label="文件"
                required
                full
                hint="支持 Markdown / TXT / PDF / DOCX，单文件不超过 50MB；扫描版 PDF 不做 OCR"
              >
                <ElUpload
                  ref={uploadRef}
                  drag
                  action="#"
                  autoUpload={false}
                  limit={1}
                  accept={KNOWLEDGE_UPLOAD_ACCEPT}
                  v-model:fileList={fileList.value}
                  disabled={uploading.value}
                  onChange={handleChange}
                  onExceed={() => ElMessage.warning('一次只能上传一个文件，请先移除已选文件')}
                  v-slots={{
                    default: () => (
                      <div class="flex flex-col items-center gap-1.5 py-5">
                        <UploadIcon class="size-7 text-foreground-secondary" />
                        <div class="text-[13px] text-foreground">
                          将文件拖到此处，或<span class="text-primary">点击选择</span>
                        </div>
                      </div>
                    ),
                  }}
                />
                {selectedFile.value ? (
                  <span class={fieldHintClass}>
                    已选择 {selectedFile.value.name}（{formatSize(selectedFile.value.size)}）
                  </span>
                ) : null}
              </Field>

              {!isAppend.value ? (
                <>
                  <Field label="文档标题" full hint="留空时按解析标题 / 文件名生成">
                    <ElInput v-model={form.title} maxlength={255} placeholder="留空自动取文件名或文档标题" />
                  </Field>
                  <Field label="归属模块" hint="不选 = 全局文档">
                    <ElSelect v-model={form.moduleId} clearable filterable placeholder="全局" style={{ width: '100%' }}>
                      {props.modules.map((module) => (
                        <ElOption key={module.id} label={module.name} value={module.id} />
                      ))}
                    </ElSelect>
                  </Field>
                  <Field label="文档类型">
                    <ElSelect v-model={form.docType} style={{ width: '100%' }}>
                      {DOC_TYPE_OPTIONS.map((option) => (
                        <ElOption key={option.value} label={option.label} value={option.value} />
                      ))}
                    </ElSelect>
                  </Field>
                  <Field label="密级">
                    <ElSelect v-model={form.sensitivity} style={{ width: '100%' }}>
                      {SENSITIVITY_OPTIONS.map((option) => (
                        <ElOption key={option.value} label={option.label} value={option.value} />
                      ))}
                    </ElSelect>
                  </Field>
                  <Field label="标签" hint="最多 20 个，输入后回车创建">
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
              ) : null}

              {uploading.value ? (
                <div class="col-span-full flex flex-col gap-1.5">
                  <ElProgress percentage={progress.value} strokeWidth={6} />
                  <span class={fieldHintClass}>
                    {progress.value > 0 ? `已上传 ${progress.value}%` : '正在上传，大文件请保持页面打开'}
                  </span>
                </div>
              ) : null}

              {errorText.value ? (
                <div class="col-span-full rounded-base border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-5 text-danger">
                  {errorText.value}
                </div>
              ) : null}

              {isAppend.value ? <div class={['col-span-full', dividerClass]} /> : null}
              <div class={['col-span-full', mutedClass]}>
                当前设置：{DOC_TYPE_LABEL[form.docType]} · {SENSITIVITY_LABEL[form.sensitivity]}
                {form.moduleId
                  ? ` · ${props.modules.find((module) => module.id === form.moduleId)?.name || form.moduleId}`
                  : ' · 全局'}
              </div>
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-between gap-2">
              <span class={mutedClass}>{footerHint.value}</span>
              <div class="flex items-center gap-2">
                <Button disabled={uploading.value} onClick={() => emit('update:modelValue', false)}>
                  取消
                </Button>
                <Button type="primary" loading={uploading.value} onClick={submit}>
                  {isAppend.value ? '上传并追加版本' : '上传并入库'}
                </Button>
              </div>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
