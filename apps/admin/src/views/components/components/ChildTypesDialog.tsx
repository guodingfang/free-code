import { defineComponent, ref, watch, computed } from 'vue';
import {
  ElDialog,
  ElButton,
  ElMessage,
  ElSelect,
  ElOption,
  ElInput,
  ElTag,
  ElSpace,
  ElDivider,
  ElEmpty,
} from 'element-plus';
import { css } from '@emotion/css';
import type { ComponentConfigItem } from '@free-code/types';
import { getComponentConfigList, updateComponentConfig } from '@/api/componentConfig';
import { configRegistry } from '@free-code/components';

/** 从组件 Schema 中读取插槽声明（过滤掉 virtual 内部插槽） */
function getSchemaSlots(type: string): Array<{ name: string; label: string }> {
  const config = configRegistry[type];
  if (!config?.slots) return [];
  return (config.slots as Array<{ name: string; label?: string; virtual?: boolean }>)
    .filter((s) => !s.virtual)
    .map((s) => ({ name: s.name, label: s.label || s.name }));
}

/** 插槽限制编辑弹窗 */
export default defineComponent({
  name: 'ChildTypesDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    item: { type: Object as () => ComponentConfigItem | null, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const visible = ref(false);
    const saving = ref(false);

    /** 所有可用的组件 type 列表（用于选择子组件） */
    const allTypes = ref<string[]>([]);

    /**
     * 编辑中的 childTypes 数据。
     * 结构: [{ slot: 'default', types: ['Input', 'Select'] }, ...]
     */
    const entries = ref<Array<{ slot: string; types: string[] }>>([]);

    /** 当前组件 Schema 中声明的插槽列表 */
    const schemaSlots = computed(() => {
      if (!props.item?.type) return [];
      return getSchemaSlots(props.item.type);
    });

    /** Schema 中尚未添加到 entries 的插槽（用于下拉选择新增） */
    const unusedSchemaSlots = computed(() => {
      const used = new Set(entries.value.map((e) => e.slot));
      return schemaSlots.value.filter((s) => !used.has(s.name));
    });

    /** 加载全量组件类型列表 */
    const loadTypes = async () => {
      const res = await getComponentConfigList();
      if (res.code === 0 && res.data) {
        allTypes.value = res.data.map((c) => c.type);
      }
    };

    /** 将 item.childTypes 转为 entries 格式 */
    const syncFromItem = () => {
      if (!props.item?.childTypes) {
        entries.value = [];
        return;
      }
      entries.value = Object.entries(props.item.childTypes).map(([slot, types]) => ({
        slot,
        types: [...types],
      }));
    };

    watch(
      () => props.modelValue,
      async (val) => {
        visible.value = val;
        if (val) {
          await loadTypes();
          syncFromItem();
        }
      },
    );

    watch(visible, (val) => {
      emit('update:modelValue', val);
    });

    /** 从 Schema 插槽列表中选择添加 */
    const handleAddSlot = (slotName: string) => {
      if (!slotName) return;
      entries.value.push({ slot: slotName, types: [] });
    };

    /** 保留手动输入兜底（自定义组件可能没有 Schema） */
    const handleAddCustomSlot = () => {
      const name = customSlotName.value.trim();
      if (!name) {
        ElMessage.warning('请输入插槽名称');
        return;
      }
      const used = new Set(entries.value.map((e) => e.slot));
      if (used.has(name)) {
        ElMessage.warning('该插槽已存在');
        return;
      }
      entries.value.push({ slot: name, types: [] });
      customSlotName.value = '';
    };

    const customSlotName = ref('');

    /** 删除一条插槽限制 */
    const handleRemoveSlot = (index: number) => {
      entries.value.splice(index, 1);
    };

    /** 保存 */
    const handleSave = async () => {
      if (!props.item) return;

      let childTypes: Record<string, string[]> | null = null;
      if (entries.value.length > 0) {
        childTypes = {};
        for (const entry of entries.value) {
          if (entry.slot && entry.types.length > 0) {
            childTypes[entry.slot] = [...entry.types];
          }
        }
        if (Object.keys(childTypes).length === 0) childTypes = null;
      }

      saving.value = true;
      try {
        const res = await updateComponentConfig(props.item.id, { childTypes });
        if (res.code !== 0) {
          ElMessage.error(res.message);
          return;
        }
        ElMessage.success('保存成功');
        emit('saved');
      } finally {
        saving.value = false;
      }
    };

    return () => (
      <ElDialog
        modelValue={visible.value}
        onUpdate:modelValue={(v: boolean) => (visible.value = v)}
        title={`编辑子组件限制 — ${props.item?.name || props.item?.type || ''}`}
        width={640}
        closeOnClickModal={false}
        v-slots={{
          footer: () => (
            <ElSpace>
              <ElButton onClick={() => (visible.value = false)}>取消</ElButton>
              <ElButton onClick={handleSave} type="primary" loading={saving.value}>
                保存
              </ElButton>
            </ElSpace>
          ),
        }}
      >
        <div class={css({ marginBottom: '16px', color: 'var(--el-text-color-secondary)', fontSize: '13px' })}>
          配置此组件的各插槽允许拖入哪些子组件。不配置则不限制。
        </div>

        {/* 已有的插槽限制列表 */}
        {entries.value.length === 0 && <ElEmpty description="暂无限制配置" imageSize={80} />}

        {entries.value.map((entry, index) => {
          const slotLabel = schemaSlots.value.find((s) => s.name === entry.slot)?.label;
          return (
            <div
              key={entry.slot}
              class={css({
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                padding: '12px',
                marginBottom: '8px',
                background: 'var(--el-fill-color-light)',
                borderRadius: '6px',
              })}
            >
              <div class={css({ minWidth: '110px', paddingTop: '6px' })}>
                <ElTag type="info" effect="plain">
                  {slotLabel ? `${entry.slot}（${slotLabel}）` : entry.slot}
                </ElTag>
              </div>
              <div class={css({ flex: 1 })}>
                <ElSelect
                  modelValue={entry.types}
                  onUpdate:modelValue={(val: string[]) => (entry.types = val)}
                  multiple
                  filterable
                  collapseTags
                  collapseTagsTooltip
                  placeholder="选择允许的子组件"
                  class={css({ width: '100%' })}
                >
                  {allTypes.value.map((t) => (
                    <ElOption key={t} label={t} value={t} />
                  ))}
                </ElSelect>
              </div>
              <ElButton type="danger" link onClick={() => handleRemoveSlot(index)} class={css({ marginTop: '6px' })}>
                删除
              </ElButton>
            </div>
          );
        })}

        <ElDivider />

        {/* 新增插槽：优先从 Schema 下拉选择，也可手动输入 */}
        <div class={css({ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' })}>
          {unusedSchemaSlots.value.length > 0 && (
            <ElSelect
              modelValue=""
              onUpdate:modelValue={(val: string) => handleAddSlot(val)}
              placeholder="从组件插槽添加"
              style={{ width: '200px' }}
            >
              {unusedSchemaSlots.value.map((s) => (
                <ElOption key={s.name} label={s.label ? `${s.name}（${s.label}）` : s.name} value={s.name} />
              ))}
            </ElSelect>
          )}
          <ElSpace>
            <ElInput
              modelValue={customSlotName.value}
              onUpdate:modelValue={(v: string) => (customSlotName.value = v)}
              placeholder="手动输入插槽名"
              style={{ width: '180px' }}
              onKeydown={(e: KeyboardEvent) => {
                if (e.key === 'Enter') handleAddCustomSlot();
              }}
            />
            <ElButton onClick={handleAddCustomSlot}>手动添加</ElButton>
          </ElSpace>
        </div>
      </ElDialog>
    );
  },
});
