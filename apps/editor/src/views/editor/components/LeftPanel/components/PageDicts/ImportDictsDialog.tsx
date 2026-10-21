import { computed, defineComponent, reactive, ref, watch } from 'vue';
import { ElButton, ElCheckbox, ElMessage, ElOption, ElSelect, ElTag } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { usePageStore } from '@free-code/store';
import { getDictListApi, getModulesApi } from '@/api';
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

    const loadDicts = async (sourceModuleId: string) => {
      Object.keys(checked).forEach((key) => delete checked[key]);
      Object.keys(itemModes).forEach((key) => delete itemModes[key]);
      if (!sourceModuleId) {
        dictList.value = [];
        return;
      }
      loading.value = true;
      try {
        const result = await getDictListApi(sourceModuleId);
        dictList.value = result.list;
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示，列表留空
      } finally {
        loading.value = false;
      }
    };

    const onModuleChange = (selectedModuleId: string) => {
      moduleId.value = selectedModuleId;
      loadDicts(selectedModuleId);
    };

    watch(
      () => props.modelValue,
      async (visible) => {
        if (!visible) return;
        try {
          const result = await getModulesApi();
          modules.value = result.list;
        } catch {
          // 传输层错误已由 errorMessageResponseInterceptor 提示：模块列表保持原样，下面的 preset 落空
        }
        const preset =
          pageStore.moduleId && modules.value.some((module) => module.id === pageStore.moduleId)
            ? pageStore.moduleId
            : modules.value[0]?.id || '';
        if (preset) onModuleChange(preset);
      },
    );

    /** 已导入为引用模式的 dictType 集合（不可重复导入） */
    const referencedSet = computed(() => {
      const set = new Set<string>();
      (pageStore.dicts || []).forEach((dict) => {
        if (dict.source?.mode === 'reference') set.add(dict.dictType);
      });
      return set;
    });

    const isReferenced = (dictType: string) => referencedSet.value.has(dictType);
    const getMode = (dictType: string) => itemModes[dictType] || 'reference';
    const setMode = (dictType: string, mode: 'reference' | 'snapshot') => {
      itemModes[dictType] = mode;
    };

    const selectableList = computed(() => dictList.value.filter((dict) => !isReferenced(dict.dictType)));
    const selectedCount = computed(() => selectableList.value.filter((dict) => checked[dict.dictType]).length);
    const allChecked = computed(
      () => selectableList.value.length > 0 && selectedCount.value === selectableList.value.length,
    );
    const toggleAll = (value: boolean) => selectableList.value.forEach((dict) => (checked[dict.dictType] = value));

    const handleClose = () => emit('update:modelValue', false);

    const handleImport = () => {
      const list = dictList.value.filter((dict) => checked[dict.dictType] && !isReferenced(dict.dictType));
      if (!list.length) return;
      const module = modules.value.find((item) => item.id === moduleId.value);
      let overlapped = 0;
      list.forEach((dict) => {
        if (pageStore.dicts?.some((pageDict) => pageDict.dictType === dict.dictType)) overlapped += 1;
        const mode = getMode(dict.dictType);
        pageStore.upsertDict({
          dictType: dict.dictType,
          dictTypeName: dict.dictTypeName,
          description: (dict as any).remark || (dict as any).description,
          // 快照：条目一并复制进页面 JSON，之后与模块断开；引用：不落条目，运行时实时拉取
          ...(mode === 'snapshot' ? { items: dict.items || [] } : {}),
          source: { mode, moduleId: moduleId.value, moduleCode: module?.code },
        });
      });
      ElMessage.success(`已导入 ${list.length} 个字典${overlapped ? `，覆盖 ${overlapped} 个` : ''}`);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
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
            onUpdate:modelValue={(value: string) => onModuleChange(value)}
            placeholder="选择模块"
            style={{ width: '100%' }}
          >
            {modules.value.map((module) => (
              <ElOption key={module.id} value={module.id} label={`${module.name}（${module.code}）`} />
            ))}
          </ElSelect>

          <div class={headRow}>
            {selectableList.value.length ? (
              <ElCheckbox
                modelValue={allChecked.value}
                indeterminate={selectedCount.value > 0 && !allChecked.value}
                onUpdate:modelValue={(value: CheckboxValueType) => toggleAll(value === true)}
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
            dictList.value.map((dict) => {
              const referenced = isReferenced(dict.dictType);
              return (
                <div
                  key={dict.dictType}
                  class={referenced ? `${row} ${rowDisabled}` : row}
                  onClick={referenced ? undefined : () => (checked[dict.dictType] = !checked[dict.dictType])}
                >
                  <ElCheckbox
                    modelValue={referenced ? false : !!checked[dict.dictType]}
                    disabled={referenced}
                    style={{ pointerEvents: 'none' }}
                  />
                  <div class={content}>
                    <span class={nameText}>{dict.dictTypeName}</span>
                    <span class={codeText}>{dict.dictType}</span>
                    <ElTag size="small" type="info">
                      {dict.items?.length || 0} 项
                    </ElTag>
                    {referenced ? (
                      <ElTag size="small" type="warning">
                        已引用
                      </ElTag>
                    ) : null}
                  </div>
                  {!referenced ? (
                    <div onClick={(event: Event) => event.stopPropagation()}>
                      <ElSelect
                        modelValue={getMode(dict.dictType)}
                        onUpdate:modelValue={(value: any) => setMode(dict.dictType, value)}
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
