import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { NO_CHILD_COMPONENT_TYPE } from '@free-code/types';
import type { ComponentCategory, ComponentVO } from '@free-code/types';
import type { DetailSectionDef } from '@/components/DetailSectionNav';
import { getComponentDetailApi, updateComponentApi } from '@/api';
import { resolveComponentIcon } from '../../../utils';
import type { ComponentFormState, SectionKey } from '../constants';
import { SECTION_META } from '../constants';

interface UseComponentFormOptions {
  visible: () => boolean;
  category: () => ComponentCategory;
  component: () => ComponentVO | null;
  onSaved: () => void;
  onClose: () => void;
}

export function useComponentForm(options: UseComponentFormOptions) {
  const form = reactive<ComponentFormState>({
    code: '',
    name: '',
    groupName: '',
    icon: '',
    description: '',
    status: 1,
    sort: undefined,
    version: '',
    childTypes: [],
  });
  const activeSection = ref<SectionKey>('basic');
  const schemaData = ref<Record<string, unknown> | null>(null);
  const submitting = ref(false);
  const detailLoading = ref(false);

  const isSystemLike = computed(() => options.category() !== 'composite');

  const selectedChildTypeCount = computed(
    () => form.childTypes.filter((type) => type !== NO_CHILD_COMPONENT_TYPE).length,
  );
  const forbidsChildren = computed(() => form.childTypes.includes(NO_CHILD_COMPONENT_TYPE));

  const sections = computed<DetailSectionDef[]>(() =>
    SECTION_META.map((section) => ({
      ...section,
      count:
        section.key === 'childTypes'
          ? forbidsChildren.value
            ? 1
            : selectedChildTypeCount.value || undefined
          : undefined,
      description:
        section.key === 'descriptor' && !isSystemLike.value ? '组合组件的内容由编辑器维护。' : section.description,
    })),
  );

  const fill = (component: ComponentVO | null) => {
    form.code = component?.code || '';
    form.name = component?.name || '';
    form.groupName = component?.groupName || '';
    // 库里还没有图标时回落到编辑器组件库的默认图标，保存后即落库
    form.icon = component ? component.icon || resolveComponentIcon(component) : '';
    form.description = component?.description || '';
    form.status = component?.status ?? 1;
    form.sort = component?.sort ?? undefined;
    form.version = component?.version || '';
    form.childTypes = [...(component?.childTypes || [])];
    schemaData.value = null;
  };

  /** 详情请求的序号：弹窗关掉再换成别的组件打开时，早先的响应不能盖掉新的 */
  let detailSeq = 0;

  watch(options.visible, async (visible) => {
    if (!visible) return;
    activeSection.value = 'basic';
    fill(options.component());
    // 列表不返回 schema，编辑 system/business 时按 id 取完整描述符（只读展示）
    const component = options.component();
    if (!component || !isSystemLike.value) return;
    const seq = ++detailSeq;
    detailLoading.value = true;
    try {
      const detail = await getComponentDetailApi(component.id);
      if (seq !== detailSeq) return;
      schemaData.value = (detail?.schema as Record<string, unknown> | null | undefined) ?? null;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      if (seq === detailSeq) detailLoading.value = false;
    }
  });

  const submit = async () => {
    const component = options.component();
    if (!component) return;
    if (!form.name.trim()) {
      ElMessage.warning('请填写组件名称');
      return;
    }

    submitting.value = true;
    try {
      await updateComponentApi({
        id: component.id,
        // 编码不可修改，但后端要求原样回传比对
        code: form.code.trim(),
        name: form.name.trim(),
        type: options.category(),
        groupName: form.groupName.trim() || undefined,
        icon: form.icon.trim() || undefined,
        description: form.description.trim() || undefined,
        status: form.status,
        sort: form.sort,
        version: form.version.trim() || undefined,
        childTypes: form.childTypes,
      });
      ElMessage.success('已保存');
      options.onSaved();
      options.onClose();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      submitting.value = false;
    }
  };

  return {
    form,
    activeSection,
    schemaData,
    submitting,
    detailLoading,
    isSystemLike,
    sections,
    submit,
  };
}

export type ComponentFormStore = ReturnType<typeof useComponentForm>;
