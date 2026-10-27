import { computed, defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElOption, ElSelect, ElTag } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { Button, Dialog } from '@free-code/ui';
import type { ModuleItem } from '@free-code/types';
import type { ModuleImportMode } from '@/composables/useModuleImport';
import { cn } from '@/utils/cn';
import {
  codeTextClass,
  contentClass,
  emptyHintClass,
  headRowClass,
  nameTextClass,
  rowClass,
  rowDisabledClass,
  rowEnabledClass,
} from './styles';
import type { ModuleImportRow } from './types';

/**
 * 「从模块导入」弹窗的公共骨架：模块选择 + 全选 + 逐项勾选与「引用 / 快照」模式。
 * 资源差异（名称/编码/标签、已引用判定、导入动作）由调用方通过 props 传入。
 */
export default defineComponent({
  name: 'ModuleImportDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, required: true },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    moduleId: { type: String, default: '' },
    rows: { type: Array as PropType<ModuleImportRow[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    checked: { type: Object as PropType<Record<string, boolean>>, default: () => ({}) },
    countText: { type: String, default: '' },
    emptyText: { type: String, default: '' },
    isReferenced: { type: Function as PropType<(key: string) => boolean>, required: true },
    getMode: { type: Function as PropType<(key: string) => ModuleImportMode>, required: true },
    onToggle: { type: Function as PropType<(key: string, value: boolean) => void>, required: true },
    onSetMode: { type: Function as PropType<(key: string, mode: ModuleImportMode) => void>, required: true },
    onModuleChange: { type: Function as PropType<(moduleId: string) => void>, required: true },
    onImport: { type: Function as PropType<() => void>, required: true },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const selectableRows = computed(() => props.rows.filter((row) => !props.isReferenced(row.key)));
    const selectedCount = computed(() => selectableRows.value.filter((row) => props.checked[row.key]).length);
    const allChecked = computed(
      () => selectableRows.value.length > 0 && selectedCount.value === selectableRows.value.length,
    );
    const toggleAll = (value: boolean) => selectableRows.value.forEach((row) => props.onToggle(row.key, value));

    const handleClose = () => emit('update:modelValue', false);

    const renderRow = (row: ModuleImportRow) => {
      const referenced = props.isReferenced(row.key);
      return (
        <div
          key={row.key}
          class={cn(rowClass, referenced ? rowDisabledClass : rowEnabledClass)}
          role="checkbox"
          aria-checked={referenced ? false : !!props.checked[row.key]}
          aria-disabled={referenced || undefined}
          tabindex={referenced ? -1 : 0}
          onClick={referenced ? undefined : () => props.onToggle(row.key, !props.checked[row.key])}
          onKeydown={(event: KeyboardEvent) => {
            if (referenced || (event.key !== 'Enter' && event.key !== ' ')) return;
            event.preventDefault();
            props.onToggle(row.key, !props.checked[row.key]);
          }}
        >
          <ElCheckbox
            modelValue={referenced ? false : !!props.checked[row.key]}
            disabled={referenced}
            style={{ pointerEvents: 'none' }}
          />
          <div class={contentClass}>
            <span class={nameTextClass}>{row.name}</span>
            <span class={codeTextClass}>{row.code}</span>
            <ElTag size="small" type="info">
              {row.tag}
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
                modelValue={props.getMode(row.key)}
                onUpdate:modelValue={(value: ModuleImportMode) => props.onSetMode(row.key, value)}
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
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={props.title}
        width="560px"
        align-center
        v-slots={{
          footer: () => (
            <div class="flex justify-end gap-2">
              <Button onClick={handleClose}>取消</Button>
              <Button type="primary" disabled={selectedCount.value === 0} onClick={props.onImport}>
                导入{selectedCount.value ? `(${selectedCount.value})` : ''}
              </Button>
            </div>
          ),
        }}
      >
        <div class="flex flex-col gap-2">
          <ElSelect
            modelValue={props.moduleId}
            onUpdate:modelValue={(value: string) => props.onModuleChange(value)}
            placeholder="选择模块"
            style={{ width: '100%' }}
          >
            {props.modules.map((module) => (
              <ElOption key={module.id} value={module.id} label={`${module.name}（${module.code}）`} />
            ))}
          </ElSelect>

          <div class={headRowClass}>
            {selectableRows.value.length ? (
              <ElCheckbox
                modelValue={allChecked.value}
                indeterminate={selectedCount.value > 0 && !allChecked.value}
                onUpdate:modelValue={(value: CheckboxValueType) => toggleAll(value === true)}
              >
                全选
              </ElCheckbox>
            ) : null}
            <span class="text-[12px] text-foreground-secondary">{props.loading ? '加载中…' : props.countText}</span>
          </div>

          {!props.loading && props.rows.length === 0 ? (
            <div class={emptyHintClass}>{props.emptyText}</div>
          ) : (
            props.rows.map(renderRow)
          )}
        </div>
      </Dialog>
    );
  },
});
