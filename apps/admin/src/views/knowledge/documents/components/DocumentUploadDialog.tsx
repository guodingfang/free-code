import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import { ElInput, ElMessage, ElOption, ElProgress, ElSelect, ElUpload } from 'element-plus';
import type { UploadFile, UploadInstance, UploadUserFile } from 'element-plus';
import FileText from '~icons/lucide/file-text';
import Info from '~icons/lucide/info';
import UploadIcon from '~icons/lucide/upload';
import type { ModuleItem } from '@free-code/types';
import { Button, Dialog } from '@free-code/ui';
import { ApiError } from '@free-code/utils';
import { uploadDocumentApi, type KnowledgeDocType, type KnowledgeOcrMode, type KnowledgeSensitivity } from '@/api';
import { cn } from '@/utils/cn';
import { DOC_TYPE_LABEL, SENSITIVITY_LABEL, taskStageLabel } from '../../constants';
import {
  dividerClass,
  fieldHintClass,
  formGridClass,
  mutedClass,
  uploadRuleClass,
  uploadRuleIconClass,
  uploadRuleRowClass,
} from '../../styles';
import Field from '../../components/Field';
import DocumentMetaFields from './DocumentMetaFields';
import type { DocumentFormSource } from './DocumentFormDialog';
import {
  KNOWLEDGE_UPLOAD_ACCEPT,
  KNOWLEDGE_UPLOAD_FORMAT_TEXT,
  KNOWLEDGE_UPLOAD_MAX_BYTES,
  KNOWLEDGE_UPLOAD_SIZE_TEXT,
  isKnowledgeImageFile,
  isKnowledgePdfFile,
  validateKnowledgeUploadFile,
} from '../uploadFile';
import { describeKnowledgeError } from '../requestError';
import { announceImportResult } from '../importResult';
import { OCR_POLL_INTERVAL_MS, createOcrTaskWatcher } from '../ocrTask';
import {
  loadOcrStatus,
  markOcrUnavailable,
  OCR_UNAVAILABLE_CODE,
  ocrStatus,
  ocrUnavailable,
  ocrUnavailableReason,
  OCR_UNAVAILABLE_HINT,
} from '../../ocrAvailability';
import { announceDocumentMetricSuggestions } from '../metricSuggestionNotice';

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
    const router = useRouter();
    const uploadRef = ref<UploadInstance>();
    const fileList = ref<UploadUserFile[]>([]);
    const selectedFile = ref<File | null>(null);
    const uploading = ref(false);
    const progress = ref(0);
    const errorText = ref('');
    /** auto 让后端按文本层判断；只有 text 层坏了才需要 force */
    const ocrMode = ref<KnowledgeOcrMode>('auto');
    // 异步 OCR：上传立即返回 taskId，正文在后台识别，弹框留在原地展示进度
    const { snapshot: ocrTask, polling: ocrPolling, watchTask, stop: stopOcrPolling } = createOcrTaskWatcher();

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
        ocrMode.value = 'auto';
        stopOcrPolling();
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
      const invalidReason = validateKnowledgeUploadFile(raw, { maxImageBytes: ocrStatus.value?.maxImageBytes });
      if (invalidReason) {
        rejectFile(invalidReason);
        return;
      }
      selectedFile.value = raw;
      fileList.value = [uploadFile];
      // 图片与扫描件才需要 OCR：进到这一步再探测，避免每次打开弹框都打一次
      if (isKnowledgeImageFile(raw.name) || isKnowledgePdfFile(raw.name)) void loadOcrStatus();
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

    /** 图片上限由后端按 OCR 配置给（通常比文档小），探测到之前先按统一上限展示 */
    const sizeLimitText = computed(() => {
      const imageLimit = ocrStatus.value?.maxImageBytes;
      if (!imageLimit || imageLimit >= KNOWLEDGE_UPLOAD_MAX_BYTES) {
        return `单个文件不超过 ${KNOWLEDGE_UPLOAD_SIZE_TEXT}`;
      }
      return `文档不超过 ${KNOWLEDGE_UPLOAD_SIZE_TEXT}，图片不超过 ${Math.floor(imageLimit / (1024 * 1024))}MB`;
    });

    /** 选中的是图片 / 扫描件才会走 OCR 分支；数字 PDF 由后端按文本层自行判断 */
    const needsOcrChoice = computed(() => {
      const file = selectedFile.value;
      if (!file) return false;
      return isKnowledgeImageFile(file.name) || isKnowledgePdfFile(file.name);
    });

    const canSubmit = computed(() => !uploading.value && !ocrPolling.value);

    /** 识别结束后统一收尾：成功 / 超时都算已入库（文档已创建，只是正文稍后补齐） */
    const finishAsyncOcr = (outcome: 'succeeded' | 'failed' | 'timeout' | 'cancelled', lastError: string) => {
      if (outcome === 'succeeded') {
        ElMessage.success('识别完成，正文已入库');
        emit('saved');
        emit('update:modelValue', false);
        return;
      }
      if (outcome === 'timeout') {
        ElMessage.info('仍在识别中，可稍后在文档列表查看结果');
        emit('saved');
        emit('update:modelValue', false);
        return;
      }
      errorText.value = lastError || '识别失败，可到「任务记录」重试';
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
          {
            file: selectedFile.value,
            ...buildPayload(),
            ocr: needsOcrChoice.value ? ocrMode.value : undefined,
          },
          {
            onUploadProgress: (event) => {
              progress.value = event.total ? Math.min(99, Math.round((event.loaded / event.total) * 100)) : 0;
            },
          },
        );
        progress.value = 100;
        // 异步 OCR：文档已建但正文还在识别，留在弹框展示进度比直接关掉有用
        if (result.ocrPending && result.taskId) {
          watchTask(result.taskId, (outcome, task) => finishAsyncOcr(outcome, task?.lastError || ''));
          return;
        }
        announceImportResult(result);
        emit('saved');
        emit('update:modelValue', false);
        // 入库后后端已同步抽取候选，这里补一条带 documentId 的提示；弹框已关闭，不阻塞交互
        if (!result.unchanged) {
          void announceDocumentMetricSuggestions(result.documentId, () => {
            router.push({
              path: '/admin/knowledge/metrics',
              query: { tab: 'suggestions', documentId: result.documentId },
            });
          });
        }
      } catch (error) {
        // 1203 = OCR 未启用 / 未配置 / 引擎未就绪：置灰入口，不引导用户在原地重试
        if (error instanceof ApiError && error.code === OCR_UNAVAILABLE_CODE) {
          markOcrUnavailable(error.message);
        }
        errorText.value = describeKnowledgeError(error);
      } finally {
        uploading.value = false;
      }
    };

    const footerHint = computed(() => {
      if (ocrPolling.value) return '正文识别中，可关闭弹框稍后到文档列表查看';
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

              <Field label="文件" required full>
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
                <div class={uploadRuleClass}>
                  <span class={uploadRuleRowClass}>
                    <FileText class={uploadRuleIconClass} />
                    <span>
                      支持 {KNOWLEDGE_UPLOAD_FORMAT_TEXT}，{sizeLimitText.value}
                    </span>
                  </span>
                  {ocrUnavailable.value ? (
                    <span class={cn(uploadRuleRowClass, 'text-warning')}>
                      <Info class={uploadRuleIconClass} />
                      <span>{ocrUnavailableReason.value || OCR_UNAVAILABLE_HINT}</span>
                    </span>
                  ) : (
                    <span class={uploadRuleRowClass}>
                      <Info class={uploadRuleIconClass} />
                      <span>扫描件与图片会自动识别文字（只取文字，不带排版），不能当生成页面的素材</span>
                    </span>
                  )}
                </div>
                {selectedFile.value ? (
                  <span class={fieldHintClass}>
                    已选择 {selectedFile.value.name}（{formatSize(selectedFile.value.size)}）
                  </span>
                ) : null}
              </Field>

              {needsOcrChoice.value ? (
                <>
                  <Field
                    label="文字识别"
                    hint="默认按文本层判断：有可复制文字就直接取，没有才 OCR。文本层乱码 / 方块时才用「强制识别」"
                  >
                    <ElSelect
                      v-model={ocrMode.value}
                      disabled={uploading.value || ocrPolling.value}
                      style={{ width: '100%' }}
                    >
                      <ElOption label="自动（推荐）" value="auto" />
                      <ElOption label="强制识别（文本层损坏时用）" value="force" />
                      <ElOption label="关闭（图片会被拒绝）" value="off" />
                    </ElSelect>
                  </Field>
                  <div class="col-span-full rounded-base border border-border-light bg-background-subtle/40 px-3 py-2 text-[11px] leading-4 text-foreground-secondary">
                    图片只会提取文字，<span class="text-foreground">不会保留布局与控件</span>； 想让 AI
                    按截图生成页面，请到编辑器用 AI 助手的「传图生成」。
                  </div>
                </>
              ) : null}

              {!isAppend.value ? (
                <>
                  <Field label="文档标题" full hint="留空时按解析标题 / 文件名生成">
                    <ElInput v-model={form.title} maxlength={255} placeholder="留空自动取文件名或文档标题" />
                  </Field>
                  <DocumentMetaFields form={form} modules={props.modules} tagOptions={props.tagOptions} />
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

              {ocrPolling.value ? (
                <div class="col-span-full flex flex-col gap-1.5">
                  <ElProgress percentage={ocrTask.value?.progress ?? 0} strokeWidth={6} status="warning" />
                  <span class={fieldHintClass}>
                    {ocrTask.value?.stage ? `正在识别：${taskStageLabel(ocrTask.value.stage)}` : '已开始识别，正在排队'}
                    {` （每 ${OCR_POLL_INTERVAL_MS / 1000} 秒刷新一次，可关闭弹框稍后到文档列表查看）`}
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
                  {ocrPolling.value ? '后台识别，关闭' : '取消'}
                </Button>
                <Button type="primary" loading={uploading.value} disabled={!canSubmit.value} onClick={submit}>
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
