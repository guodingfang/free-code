import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElInput, ElMessage, ElOption, ElProgress, ElSelect, ElUpload } from 'element-plus';
import type { UploadFile, UploadInstance, UploadUserFile } from 'element-plus';
import { Upload as UploadIcon } from '@free-code/icons';
import type { MaterialApi, MaterialConfig, MaterialSpaceVO, MaterialType, MaterialVO } from '@free-code/types';
import {
  formatMaterialSize,
  inferMaterialType,
  MATERIAL_TYPE_LABELS,
  MATERIAL_TYPES,
  normalizeMaterialTags,
  validateMaterialFileDeep,
  validateMaterialTags,
} from '@free-code/utils';
import Dialog from '../Dialog/Dialog';
import { Button } from '../General/Button';
import { MaterialTagSelect } from './MaterialTagSelect';

const stackStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '14px' };
const fieldStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: '6px' };
const labelStyle: CSSProperties = {
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
};
const hintStyle: CSSProperties = {
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
};
const errorStyle: CSSProperties = {
  padding: '8px 10px',
  borderRadius: '6px',
  background: 'color-mix(in srgb, var(--danger-color) 8%, transparent)',
  color: 'var(--danger-color)',
  fontSize: '12px',
  lineHeight: '18px',
};
const footerStyle: CSSProperties = { display: 'flex', justifyContent: 'flex-end', gap: '8px' };
const uploadBoxStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '6px',
  padding: '18px 0',
  fontSize: '13px',
  color: 'var(--foreground-color-secondary)',
};
const linkStyle: CSSProperties = { color: 'var(--primary-color)' };

function displayNameOf(filename: string): string {
  return (filename || '').replace(/\.[^.]+$/, '').slice(0, 100);
}

/** 物料上传弹框：选文件后按内容 / 扩展名预判类型，并用 /materials/config 做上传前校验 */
export const MaterialUploadDialog = defineComponent({
  name: 'MaterialUploadDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    api: { type: Object as PropType<MaterialApi>, required: true },
    config: { type: Object as PropType<MaterialConfig | null>, default: null },
    spaces: { type: Array as PropType<MaterialSpaceVO[]>, default: () => [] },
    defaultSpaceId: { type: String, default: '' },
  },
  emits: ['update:modelValue', 'uploaded'],
  setup(props, { emit }) {
    const uploadRef = ref<UploadInstance>();
    const fileList = ref<UploadUserFile[]>([]);
    const selectedFile = ref<File | null>(null);
    const uploading = ref(false);
    const progress = ref(0);
    const localConfig = ref<MaterialConfig | null>(null);
    const configLoaded = ref(false);
    const configError = ref('');
    const loadedSpaces = ref<MaterialSpaceVO[]>([]);
    const tagOptions = ref<string[]>([]);
    const validationError = ref('');
    const validating = ref(false);
    let validateSequence = 0;
    let tagRequestSequence = 0;

    const form = reactive({
      name: '',
      type: 'file' as MaterialType,
      spaceId: '',
      tags: [] as string[],
    });

    const effectiveConfig = computed(() => props.config ?? localConfig.value);
    const spaceOptions = computed(() => (props.spaces?.length ? props.spaces : loadedSpaces.value));
    const tagError = computed(() => validateMaterialTags(form.tags, effectiveConfig.value));
    const tagHint = computed(() => {
      const config = effectiveConfig.value;
      const maxTags = config?.maxTags && config.maxTags > 0 ? config.maxTags : 10;
      const maxTagLength = config?.maxTagLength && config.maxTagLength > 0 ? config.maxTagLength : 20;
      return `最多 ${maxTags} 个标签，单个不超过 ${maxTagLength} 个字符；可选择已有标签或输入新标签`;
    });

    const loadConfig = async () => {
      configLoaded.value = false;
      configError.value = '';
      if (props.config) {
        localConfig.value = props.config;
      } else {
        try {
          localConfig.value = await props.api.config();
        } catch {
          localConfig.value = null;
        }
      }
      configLoaded.value = true;
      if (!localConfig.value) configError.value = '无法获取物料上传配置，请稍后重试';
      else if (!localConfig.value.enabled) configError.value = '物料功能已关闭，暂时不能上传';
      if (!props.spaces?.length) {
        try {
          loadedSpaces.value = await props.api.spaces();
        } catch {
          loadedSpaces.value = [];
        }
      }
      const options = spaceOptions.value;
      if (!options.some((space) => space.id === form.spaceId)) {
        const preferred = props.defaultSpaceId && options.some((space) => space.id === props.defaultSpaceId);
        form.spaceId = preferred
          ? props.defaultSpaceId
          : options.find((space) => space.isDefault)?.id || options[0]?.id || '';
      }
    };

    const loadTagOptions = async (spaceId: string) => {
      const sequence = ++tagRequestSequence;
      try {
        const tags = await props.api.tags(spaceId || undefined);
        if (sequence !== tagRequestSequence) return;
        tagOptions.value = tags.map((item) => item.tag);
      } catch {
        if (sequence !== tagRequestSequence) return;
        tagOptions.value = [];
      }
    };

    const runValidation = async () => {
      const sequence = ++validateSequence;
      validationError.value = '';
      if (!selectedFile.value) {
        validating.value = false;
        return;
      }
      validating.value = true;
      try {
        const error = await validateMaterialFileDeep(selectedFile.value, effectiveConfig.value, form.type);
        if (sequence !== validateSequence) return;
        validationError.value = error || '';
      } finally {
        if (sequence === validateSequence) validating.value = false;
      }
    };

    const reset = () => {
      validateSequence += 1;
      fileList.value = [];
      selectedFile.value = null;
      uploading.value = false;
      progress.value = 0;
      validationError.value = '';
      validating.value = false;
      form.name = '';
      form.type = 'file';
      form.spaceId = props.defaultSpaceId || '';
      form.tags = [];
      tagOptions.value = [];
      uploadRef.value?.clearFiles();
    };

    watch(
      () => props.modelValue,
      async (visible) => {
        if (!visible) return;
        reset();
        await loadConfig();
        if (props.modelValue) void loadTagOptions(form.spaceId);
      },
      { immediate: true },
    );

    watch(
      () => props.config,
      (value) => {
        if (!value) return;
        localConfig.value = value;
        configLoaded.value = true;
        configError.value = value.enabled ? '' : '物料功能已关闭，暂时不能上传';
        if (selectedFile.value) void runValidation();
      },
    );

    watch(
      () => props.spaces,
      (value) => {
        if (!value?.length) return;
        if (!value.some((space) => space.id === form.spaceId)) {
          form.spaceId =
            props.defaultSpaceId && value.some((space) => space.id === props.defaultSpaceId)
              ? props.defaultSpaceId
              : value.find((space) => space.isDefault)?.id || value[0]?.id || '';
        }
      },
    );

    watch(
      () => form.spaceId,
      (spaceId) => {
        if (!props.modelValue) return;
        void loadTagOptions(spaceId);
      },
    );

    watch([selectedFile, () => form.type, effectiveConfig], () => {
      if (props.modelValue) void runValidation();
    });

    const handleChange = (uploadFile: UploadFile) => {
      const raw = uploadFile.raw;
      if (!raw) return;
      selectedFile.value = raw;
      form.name = displayNameOf(raw.name);
      form.type = inferMaterialType({ filename: raw.name, contentType: raw.type });
    };

    const handleRemove = () => {
      selectedFile.value = null;
      form.name = '';
      validationError.value = '';
    };

    const canSubmit = computed(
      () =>
        !uploading.value &&
        Boolean(selectedFile.value) &&
        configLoaded.value &&
        !configError.value &&
        !tagError.value &&
        !validating.value &&
        !validationError.value,
    );

    const hintText = computed(() => {
      const config = effectiveConfig.value;
      const sizeLimit = config?.maxBytes ? `，单文件不超过 ${formatMaterialSize(config.maxBytes)}` : '';
      return `支持图片、图标（含 SVG / ICO）、JSON 与通用文件${sizeLimit}`;
    });

    const submit = async () => {
      if (!selectedFile.value || !canSubmit.value) return;
      const uploadTags = normalizeMaterialTags(form.tags);
      uploading.value = true;
      progress.value = 0;
      try {
        const material = await props.api.upload(
          {
            file: selectedFile.value,
            name: form.name.trim() || undefined,
            type: form.type,
            spaceId: form.spaceId || undefined,
            tags: uploadTags,
          },
          { onProgress: (percent) => (progress.value = percent) },
        );
        ElMessage.success('上传成功');
        emit('uploaded', material as MaterialVO);
        emit('update:modelValue', false);
      } catch {
        /* 业务失败 / 网络错误已由平台拦截器提示 */
      } finally {
        uploading.value = false;
      }
    };

    const close = () => {
      if (!uploading.value) emit('update:modelValue', false);
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => {
          if (!uploading.value) emit('update:modelValue', value);
        }}
        title="上传物料"
        width="640px"
        appendToBody
        showClose={!uploading.value}
        closeOnPressEscape={!uploading.value}
        v-slots={{
          default: () => (
            <div style={stackStyle}>
              <div style={fieldStyle}>
                <span style={labelStyle}>文件</span>
                <ElUpload
                  ref={uploadRef}
                  drag
                  action="#"
                  autoUpload={false}
                  limit={1}
                  v-model:fileList={fileList.value}
                  disabled={uploading.value}
                  onChange={handleChange}
                  onRemove={handleRemove}
                  onExceed={() => ElMessage.warning('一次只能上传一个文件，请先移除已选文件')}
                  v-slots={{
                    default: () => (
                      <div style={uploadBoxStyle}>
                        <UploadIcon size={26} />
                        <span>
                          将文件拖到此处，或<span style={linkStyle}>点击选择</span>
                        </span>
                      </div>
                    ),
                  }}
                />
                <span style={hintStyle}>{hintText.value}</span>
                {selectedFile.value ? (
                  <span style={hintStyle}>
                    已选择 {selectedFile.value.name}（{formatMaterialSize(selectedFile.value.size)}）
                  </span>
                ) : null}
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>展示名称</span>
                <ElInput
                  modelValue={form.name}
                  onUpdate:modelValue={(value: string) => (form.name = value)}
                  maxlength={100}
                  showWordLimit
                  disabled={uploading.value}
                  placeholder="留空取文件名去扩展名"
                />
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>类型</span>
                <ElSelect
                  modelValue={form.type}
                  onUpdate:modelValue={(value: MaterialType) => (form.type = value)}
                  disabled={uploading.value}
                  style={{ width: '100%' }}
                >
                  {MATERIAL_TYPES.map((type) => (
                    <ElOption key={type} label={MATERIAL_TYPE_LABELS[type]} value={type} />
                  ))}
                </ElSelect>
                <span style={hintStyle}>按文件内容预判，上传前可手动调整；类型必须与文件内容兼容</span>
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>所属空间</span>
                <ElSelect
                  modelValue={form.spaceId}
                  onUpdate:modelValue={(value: string) => (form.spaceId = value)}
                  disabled={uploading.value}
                  placeholder="默认空间"
                  style={{ width: '100%' }}
                >
                  {spaceOptions.value.map((space) => (
                    <ElOption key={space.id} label={space.name} value={space.id} />
                  ))}
                </ElSelect>
                <span style={hintStyle}>不选则上传到默认空间</span>
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>标签</span>
                <MaterialTagSelect
                  modelValue={form.tags}
                  options={tagOptions.value}
                  disabled={uploading.value}
                  onUpdate:modelValue={(value: string[]) => (form.tags = value)}
                />
                <span style={hintStyle}>{tagHint.value}</span>
              </div>
              {configError.value || validationError.value || tagError.value ? (
                <div style={errorStyle}>{configError.value || validationError.value || tagError.value}</div>
              ) : null}
              {uploading.value ? <ElProgress percentage={progress.value} strokeWidth={6} /> : null}
            </div>
          ),
          footer: () => (
            <div style={footerStyle}>
              <Button disabled={uploading.value} onClick={close}>
                取消
              </Button>
              <Button
                type="primary"
                loading={uploading.value}
                disabled={!canSubmit.value}
                onClick={() => void submit()}
              >
                上传
              </Button>
            </div>
          ),
        }}
      />
    );
  },
});
