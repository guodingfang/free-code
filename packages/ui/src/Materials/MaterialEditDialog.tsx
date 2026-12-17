import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElInput, ElMessage, ElOption, ElSelect } from 'element-plus';
import type { MaterialApi, MaterialConfig, MaterialSpaceVO, MaterialType, MaterialVO } from '@free-code/types';
import {
  ApiError,
  compatibleMaterialTypes,
  formatMaterialSize,
  MATERIAL_TYPE_LABELS,
  MATERIAL_TYPES,
  normalizeMaterialTags,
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
const metaStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
  padding: '10px 12px',
  borderRadius: '6px',
  border: '1px solid var(--border-color-light)',
  background: 'var(--background-color-subtle)',
  fontSize: '12px',
  lineHeight: '18px',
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

/** 物料编辑：改展示名称 / 类型 / 标签 / 所属空间，不支持替换文件内容 */
export const MaterialEditDialog = defineComponent({
  name: 'MaterialEditDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    api: { type: Object as PropType<MaterialApi>, required: true },
    material: { type: Object as PropType<MaterialVO | null>, default: null },
    config: { type: Object as PropType<MaterialConfig | null>, default: null },
    spaces: { type: Array as PropType<MaterialSpaceVO[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'saved', 'missing'],
  setup(props, { emit }) {
    const saving = ref(false);
    const localConfig = ref<MaterialConfig | null>(null);
    const loadedSpaces = ref<MaterialSpaceVO[]>([]);
    const tagOptions = ref<string[]>([]);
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
      return `最多 ${maxTags} 个标签，单个不超过 ${maxTagLength} 个字符`;
    });

    const loadConfig = async () => {
      if (props.config) {
        localConfig.value = props.config;
        return;
      }
      try {
        localConfig.value = await props.api.config();
      } catch {
        localConfig.value = null;
      }
    };

    const loadSpaces = async () => {
      if (props.spaces?.length) {
        loadedSpaces.value = props.spaces;
        return;
      }
      try {
        loadedSpaces.value = await props.api.spaces();
      } catch {
        loadedSpaces.value = [];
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

    watch(
      () => props.modelValue,
      async (visible) => {
        if (!visible) return;
        saving.value = false;
        form.name = props.material?.name || '';
        form.type = props.material?.type || 'file';
        form.spaceId = props.material?.spaceId || '';
        form.tags = [...(props.material?.tags || [])];
        tagOptions.value = [];
        await loadConfig();
        await loadSpaces();
        if (!spaceOptions.value.some((space) => space.id === form.spaceId) && spaceOptions.value.length) {
          form.spaceId = spaceOptions.value.find((space) => space.isDefault)?.id || spaceOptions.value[0]?.id || '';
        }
        if (props.modelValue) void loadTagOptions(form.spaceId);
      },
      { immediate: true },
    );

    watch(
      () => props.config,
      (value) => {
        if (value) localConfig.value = value;
      },
    );

    watch(
      () => props.spaces,
      (value) => {
        if (!value?.length) return;
        loadedSpaces.value = value;
        if (!value.some((space) => space.id === form.spaceId)) {
          form.spaceId = value.find((space) => space.isDefault)?.id || value[0]?.id || '';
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

    const typeOptions = computed<MaterialType[]>(() => {
      const material = props.material;
      const config = effectiveConfig.value;
      if (!material) return [...MATERIAL_TYPES];
      if (!config?.types?.length) return [...MATERIAL_TYPES];
      const compatible = compatibleMaterialTypes(material.filename, material.contentType, config);
      return MATERIAL_TYPES.filter((type) => type === material.type || compatible.includes(type));
    });

    const disabledByConfig = computed(() => effectiveConfig.value?.enabled === false);

    const metaText = computed(() => {
      const material = props.material;
      if (!material) return '';
      const parts = [
        material.filename,
        material.spaceName,
        material.contentType,
        formatMaterialSize(material.size),
        material.width && material.height ? `${material.width}×${material.height}` : '',
      ];
      return parts.filter(Boolean).join(' · ');
    });

    const close = () => {
      if (!saving.value) emit('update:modelValue', false);
    };

    const submit = async () => {
      const material = props.material;
      if (!material || saving.value) return;
      const name = form.name.trim();
      if (!name) {
        ElMessage.warning('请输入展示名称');
        return;
      }
      if (tagError.value) return;
      saving.value = true;
      try {
        const updated = await props.api.update({
          id: material.id,
          name,
          type: form.type,
          tags: normalizeMaterialTags(form.tags),
          spaceId: form.spaceId || undefined,
        });
        ElMessage.success('已保存');
        emit('saved', updated);
        emit('update:modelValue', false);
      } catch (error) {
        /* 业务失败 / 网络错误已由平台拦截器提示；物料已不存在时让调用方刷新列表 */
        if (error instanceof ApiError && error.code === 1100) {
          emit('missing');
          emit('update:modelValue', false);
        }
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => {
          if (!saving.value) emit('update:modelValue', value);
        }}
        title="编辑物料"
        width="520px"
        appendToBody
        showClose={!saving.value}
        v-slots={{
          default: () => (
            <div style={stackStyle}>
              {props.material ? <div style={metaStyle}>{metaText.value}</div> : null}
              <div style={fieldStyle}>
                <span style={labelStyle}>展示名称</span>
                <ElInput
                  modelValue={form.name}
                  onUpdate:modelValue={(value: string) => (form.name = value)}
                  maxlength={100}
                  showWordLimit
                  disabled={saving.value}
                  placeholder="物料展示名称"
                />
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>类型</span>
                <ElSelect
                  modelValue={form.type}
                  onUpdate:modelValue={(value: MaterialType) => (form.type = value)}
                  disabled={saving.value}
                  style={{ width: '100%' }}
                >
                  {typeOptions.value.map((type) => (
                    <ElOption key={type} label={MATERIAL_TYPE_LABELS[type]} value={type} />
                  ))}
                </ElSelect>
                <span style={hintStyle}>类型必须与已有文件内容兼容；不支持替换文件内容，换文件请重新上传</span>
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>所属空间</span>
                <ElSelect
                  modelValue={form.spaceId}
                  onUpdate:modelValue={(value: string) => (form.spaceId = value)}
                  disabled={saving.value}
                  placeholder="默认空间"
                  style={{ width: '100%' }}
                >
                  {spaceOptions.value.map((space) => (
                    <ElOption key={space.id} label={space.name} value={space.id} />
                  ))}
                </ElSelect>
                <span style={hintStyle}>修改所属空间即把物料迁移过去</span>
              </div>
              <div style={fieldStyle}>
                <span style={labelStyle}>标签</span>
                <MaterialTagSelect
                  modelValue={form.tags}
                  options={tagOptions.value}
                  disabled={saving.value}
                  onUpdate:modelValue={(value: string[]) => (form.tags = value)}
                />
                <span style={hintStyle}>{tagHint.value}</span>
              </div>
              {disabledByConfig.value ? <div style={errorStyle}>物料功能已关闭，暂时不能保存修改</div> : null}
              {tagError.value ? <div style={errorStyle}>{tagError.value}</div> : null}
            </div>
          ),
          footer: () => (
            <div style={footerStyle}>
              <Button disabled={saving.value} onClick={close}>
                取消
              </Button>
              <Button
                type="primary"
                loading={saving.value}
                disabled={saving.value || disabledByConfig.value || !props.material || Boolean(tagError.value)}
                onClick={() => void submit()}
              >
                保存
              </Button>
            </div>
          ),
        }}
      />
    );
  },
});
