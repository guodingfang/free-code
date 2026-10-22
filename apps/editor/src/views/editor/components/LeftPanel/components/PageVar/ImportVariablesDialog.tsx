import { computed, defineComponent, reactive, ref, watch } from 'vue';
import { ElCheckbox, ElMessage, ElOption, ElSelect, ElTag } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import { usePageStore } from '@free-code/store';
import { cn } from '@/utils/cn';
import { getModuleVariablesApi, getModulesApi } from '@/api';
import type { ModuleItem, ModuleVariable } from '@free-code/types';

const row =
  'flex items-center gap-2 rounded-lg border border-border-light bg-background p-2 outline-none transition-[background-color,border-color,box-shadow] duration-150';
const rowEnabled =
  'cursor-pointer hover:border-primary/35 hover:bg-background-subtle focus-visible:border-[var(--border-color-focus)] focus-visible:shadow-token-focus';
const rowDisabled = 'cursor-not-allowed opacity-50';
const content = 'flex-1 min-w-0 flex items-center gap-1.5';
const nameText = 'inline-block max-w-40 overflow-hidden text-ellipsis whitespace-nowrap text-[13px]';
const codeText = 'text-[12px] text-foreground-secondary font-mono';
const emptyHint = 'text-[12px] text-foreground-disabled py-3 text-center';
const headRow = 'flex items-center gap-2 mb-2';

const VALUE_TYPE_LABEL: Record<string, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};

/**
 * 从模块导入变量到当前页面：
 * 每项独立选择「引用」或「快照」模式；已引用的项不可重复勾选。
 */
export default defineComponent({
  name: 'ImportVariablesDialog',
  props: {
    modelValue: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const modules = ref<ModuleItem[]>([]);
    const moduleId = ref('');
    const varList = ref<ModuleVariable[]>([]);
    const loading = ref(false);
    const checked = reactive<Record<string, boolean>>({});
    const itemModes = reactive<Record<string, 'reference' | 'snapshot'>>({});

    const loadVariables = async (sourceModuleId: string) => {
      Object.keys(checked).forEach((key) => delete checked[key]);
      Object.keys(itemModes).forEach((key) => delete itemModes[key]);
      if (!sourceModuleId) {
        varList.value = [];
        return;
      }
      loading.value = true;
      try {
        const result = await getModuleVariablesApi(sourceModuleId);
        varList.value = result.list;
      } catch {
        // 传输层错误已由 errorMessageResponseInterceptor 提示，列表留空
      } finally {
        loading.value = false;
      }
    };

    const onModuleChange = (selectedModuleId: string) => {
      moduleId.value = selectedModuleId;
      loadVariables(selectedModuleId);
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

    /** 已导入为引用模式的变量 code 集合 */
    const referencedSet = computed(() => {
      const set = new Set<string>();
      (pageStore.variables || []).forEach((variable) => {
        if (variable.source?.mode === 'reference') set.add(variable.name);
      });
      return set;
    });

    const isReferenced = (code: string) => referencedSet.value.has(code);
    const getMode = (id: string) => itemModes[id] || 'reference';
    const setMode = (id: string, mode: 'reference' | 'snapshot') => {
      itemModes[id] = mode;
    };

    const selectableList = computed(() => varList.value.filter((variable) => !isReferenced(variable.code)));
    const selectedCount = computed(() => selectableList.value.filter((variable) => checked[variable.id]).length);
    const allChecked = computed(
      () => selectableList.value.length > 0 && selectedCount.value === selectableList.value.length,
    );
    const toggleAll = (value: boolean) => selectableList.value.forEach((variable) => (checked[variable.id] = value));

    const handleClose = () => emit('update:modelValue', false);

    const handleImport = () => {
      const list = varList.value.filter((variable) => checked[variable.id] && !isReferenced(variable.code));
      if (!list.length) return;
      const module = modules.value.find((item) => item.id === moduleId.value);
      let overlapped = 0;
      list.forEach((variable) => {
        if (pageStore.variables?.some((pageVariable) => pageVariable.name === variable.code)) overlapped += 1;
        pageStore.upsertVariable({
          name: variable.code,
          type: variable.valueType,
          defaultValue: variable.value,
          description: variable.description || '',
          source: { mode: getMode(variable.id), moduleId: moduleId.value, moduleCode: module?.code },
        });
      });
      ElMessage.success(`已导入 ${list.length} 条变量${overlapped ? `，覆盖 ${overlapped} 条` : ''}`);
      handleClose();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title="从模块导入变量"
        width="560px"
        align-center
        v-slots={{
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>取消</Button>
              <Button type="primary" disabled={selectedCount.value === 0} onClick={handleImport}>
                导入{selectedCount.value ? `(${selectedCount.value})` : ''}
              </Button>
            </div>
          ),
        }}
      >
        <div class="flex flex-col gap-2">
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
            <span class="text-[12px] text-foreground-secondary">
              {loading.value ? '加载中…' : `共 ${varList.value.length} 条变量`}
            </span>
          </div>

          {!loading.value && varList.value.length === 0 ? (
            <div class={emptyHint}>该模块暂无已启用的变量</div>
          ) : (
            varList.value.map((variable) => {
              const referenced = isReferenced(variable.code);
              return (
                <div
                  key={variable.id}
                  class={cn(row, referenced ? rowDisabled : rowEnabled)}
                  role="checkbox"
                  aria-checked={referenced ? false : !!checked[variable.id]}
                  aria-disabled={referenced || undefined}
                  tabindex={referenced ? -1 : 0}
                  onClick={referenced ? undefined : () => (checked[variable.id] = !checked[variable.id])}
                  onKeydown={(event: KeyboardEvent) => {
                    if (referenced || (event.key !== 'Enter' && event.key !== ' ')) return;
                    event.preventDefault();
                    checked[variable.id] = !checked[variable.id];
                  }}
                >
                  <ElCheckbox
                    modelValue={referenced ? false : !!checked[variable.id]}
                    disabled={referenced}
                    style={{ pointerEvents: 'none' }}
                  />
                  <div class={content}>
                    <span class={nameText}>{variable.name}</span>
                    <span class={codeText}>{variable.code}</span>
                    <ElTag size="small" type="info">
                      {VALUE_TYPE_LABEL[variable.valueType] || variable.valueType}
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
                        modelValue={getMode(variable.id)}
                        onUpdate:modelValue={(value: any) => setMode(variable.id, value)}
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
