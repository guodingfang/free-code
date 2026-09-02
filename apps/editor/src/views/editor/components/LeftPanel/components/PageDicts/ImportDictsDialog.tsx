import { computed, defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElCheckbox, ElMessage, ElOption, ElSelect, ElTag } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { usePageStore } from '@free-code/store';
import { getModules } from '@/api/dataSource';
import { getDictList } from '@/api/dict';
import type { ModuleItem, DictItem } from '@free-code/types';

const row = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px',
  border: '1px solid var(--border-color)',
  borderRadius: '4px',
  cursor: 'pointer',
  transition: 'background 0.15s',
  '&:hover': { background: 'rgba(0, 0, 0, 0.04)' },
});
const rowDisabled = css({
  opacity: 0.5,
  cursor: 'not-allowed',
  '&:hover': { background: 'transparent' },
});
const content = css({ flex: '1', minWidth: '0', display: 'flex', alignItems: 'center', gap: '6px' });
const nameText = css({
  display: 'inline-block',
  maxWidth: '160px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '14px',
});
const codeText = css({ fontSize: '12px', color: '#909399', fontFamily: 'monospace' });
const emptyHint = css({ fontSize: '12px', color: '#c0c4cc', padding: '12px 0', textAlign: 'center' });
const headRow = css({ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' });

/**
 * 从模块导入字典到当前页面：
 * 每项独立选择「引用」或「快照」模式；已引用的项不可重复勾选。
 */
export default defineComponent({
  name: 'ImportDictsDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const modules = ref<ModuleItem[]>([]);
    const moduleId = ref('');
    const dictList = ref<DictItem[]>([]);
    const loading = ref(false);
    const checked = reactive<Record<string, boolean>>({});
    /** 每项的导入模式：dictType → 'reference' | 'snapshot'，默认 'reference' */
    const itemModes = reactive<Record<string, 'reference' | 'snapshot'>>({});

    const loadDicts = async (mid: string) => {
      Object.keys(checked).forEach((k) => delete checked[k]);
      Object.keys(itemModes).forEach((k) => delete itemModes[k]);
      if (!mid) { dictList.value = []; return; }
      loading.value = true;
      try {
        const res = await getDictList(mid);
        if (res.code === 0) dictList.value = res.data?.list || [];
      } finally {
        loading.value = false;
      }
    };

    const onModuleChange = (val: string) => {
      moduleId.value = val;
      loadDicts(val);
    };

    watch(() => props.modelValue, async (visible) => {
      if (!visible) return;
      const res = await getModules();
      if (res.code === 0) modules.value = res.data?.list || [];
      const preset = pageStore.moduleId && modules.value.some((m) => m.id === pageStore.moduleId)
        ? pageStore.moduleId
        : modules.value[0]?.id || '';
      if (preset) onModuleChange(preset);
    });

    /** 已导入为引用模式的 dictType 集合（不可重复导入） */
    const referencedSet = computed(() => {
      const set = new Set<string>();
      (pageStore.dicts || []).forEach((d) => {
        if (d.source?.mode === 'reference') set.add(d.dictType);
      });
      return set;
    });

    const isReferenced = (dictType: string) => referencedSet.value.has(dictType);
    const getMode = (dictType: string) => itemModes[dictType] || 'reference';
    const setMode = (dictType: string, mode: 'reference' | 'snapshot') => { itemModes[dictType] = mode; };

    const selectableList = computed(() => dictList.value.filter((d) => !isReferenced(d.dictType)));
    const selectedCount = computed(() => selectableList.value.filter((d) => checked[d.dictType]).length);
    const allChecked = computed(() => selectableList.value.length > 0 && selectedCount.value === selectableList.value.length);
    const toggleAll = (v: boolean) => selectableList.value.forEach((d) => (checked[d.dictType] = v));

    const handleClose = () => emit('update:modelValue', false);

    const handleImport = () => {
      const list = dictList.value.filter((d) => checked[d.dictType] && !isReferenced(d.dictType));
      if (!list.length) return;
      const mod = modules.value.find((m) => m.id === moduleId.value);
      let overlapped = 0;
      list.forEach((d) => {
        if (pageStore.dicts?.some((pd) => pd.dictType === d.dictType)) overlapped += 1;
        pageStore.upsertDict({
          dictType: d.dictType,
          dictTypeName: d.dictTypeName,
          description: (d as any).remark || (d as any).description,
          source: { mode: getMode(d.dictType), moduleId: moduleId.value, moduleCode: mod?.code },
        });
      });
      ElMessage.success(`已导入 ${list.length} 个字典${overlapped ? `，覆盖 ${overlapped} 个` : ''}`);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
        title="从模块导入字典"
        width="560px"
        align-center
        v-slots={{
          footer: () => (
            <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
              <ElButton onClick={handleClose}>取消</ElButton>
              <ElButton type="primary" disabled={selectedCount.value === 0} onClick={handleImport}>
                导入{selectedCount.value ? `(${selectedCount.value})` : ''}
              </ElButton>
            </div>
          ),
        }}
      >
        <div class={css(cs.fd_c, cs.gap_x2)}>
          <ElSelect
            modelValue={moduleId.value}
            onUpdate:modelValue={(v: string) => onModuleChange(v)}
            placeholder="选择模块"
            style={{ width: '100%' }}
          >
            {modules.value.map((m) => (
              <ElOption key={m.id} value={m.id} label={`${m.name}（${m.code}）`} />
            ))}
          </ElSelect>

          <div class={headRow}>
            {selectableList.value.length ? (
              <ElCheckbox
                modelValue={allChecked.value}
                indeterminate={selectedCount.value > 0 && !allChecked.value}
                onUpdate:modelValue={(v: CheckboxValueType) => toggleAll(v === true)}
              >
                全选
              </ElCheckbox>
            ) : null}
            <span class={css(cs.fs_12, cs.co_Grey2)}>
              {loading.value ? '加载中…' : `共 ${dictList.value.length} 个字典`}
            </span>
          </div>

          {!loading.value && dictList.value.length === 0 ? (
            <div class={emptyHint}>该模块暂无字典</div>
          ) : (
            dictList.value.map((d) => {
              const ref = isReferenced(d.dictType);
              return (
                <div key={d.dictType} class={ref ? `${row} ${rowDisabled}` : row} onClick={ref ? undefined : () => (checked[d.dictType] = !checked[d.dictType])}>
                  <ElCheckbox modelValue={ref ? false : !!checked[d.dictType]} disabled={ref} style={{ pointerEvents: 'none' }} />
                  <div class={content}>
                    <span class={nameText}>{d.dictTypeName}</span>
                    <span class={codeText}>{d.dictType}</span>
                    <ElTag size="small" type="info">{d.items?.length || 0} 项</ElTag>
                    {ref ? <ElTag size="small" type="warning">已引用</ElTag> : null}
                  </div>
                  {!ref ? (
                    <div onClick={(e: Event) => e.stopPropagation()}>
                    <ElSelect
                      modelValue={getMode(d.dictType)}
                      onUpdate:modelValue={(v: any) => setMode(d.dictType, v)}
                      size="small"
                      style={{ width: '100px' }}
                    >
                      <ElOption value="reference" label="引用" />
                      <ElOption value="snapshot" label="快照" />
                    </ElSelect>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </Dialog>
    );
  },
});
