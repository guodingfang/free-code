import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElTag } from 'element-plus';
import Ban from '~icons/lucide/ban';
import Check from '~icons/lucide/check';
import Info from '~icons/lucide/info';
import Search from '~icons/lucide/search';
import { Button } from '@free-code/ui';
import { cn } from '@/utils/cn';
import { useChildTypePicker } from '../composables/useChildTypePicker';
import type { ComponentFormState } from '../constants';

export default defineComponent({
  name: 'ComponentChildTypesPanel',
  props: {
    model: { type: Object as PropType<ComponentFormState>, required: true },
    /** 已保存的子组件类型，用来保留已下线 / 历史的候选 */
    savedChildTypes: { type: Array as PropType<string[]>, default: () => [] },
  },
  setup(props) {
    const picker = useChildTypePicker({
      selectedTypes: () => props.model.childTypes,
      setSelectedTypes: (types: string[]) => {
        props.model.childTypes = types;
      },
      savedTypes: () => props.savedChildTypes,
    });

    return () => (
      <div class="flex min-h-0 flex-1 flex-col">
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-border-light px-6 py-3">
          <ElInput
            v-model={picker.keyword.value}
            size="small"
            clearable
            prefix-icon={Search}
            placeholder="搜索组件名称或编码"
            style={{ width: '220px' }}
          />
          <span class="text-xs text-foreground-secondary">
            {picker.forbidsChildren.value ? (
              <span class="font-medium text-warning">禁止子组件</span>
            ) : (
              <>
                已选 <span class="font-medium text-primary tabular-nums">{picker.selectedCount.value}</span> 项
              </>
            )}
          </span>
          <div class="flex-1" />
          <Button
            size="small"
            link
            type="primary"
            disabled={picker.visibleGroupCount.value === 0}
            onClick={picker.selectVisible}
          >
            全选
          </Button>
          <Button size="small" link type="danger" disabled={props.model.childTypes.length === 0} onClick={picker.clear}>
            清空
          </Button>
        </div>

        <div class="min-h-0 flex-1 overflow-auto px-6 py-4">
          {picker.forbidsChildren.value ? (
            <div class="mb-4 flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-foreground-secondary">
              <Ban class="size-3.5 shrink-0 text-warning" />
              已选择「禁止子组件」：任何组件都不能拖入该组件（含组合组件）。
            </div>
          ) : props.model.childTypes.length === 0 ? (
            <div class="mb-4 flex items-center gap-2 rounded-lg border border-dashed border-border-light bg-background-subtle px-3 py-2 text-xs text-foreground-secondary">
              <Info class="size-3.5 shrink-0" />
              未选择任何类型，表示不限制（任何组件都可以拖入）。
            </div>
          ) : (
            <div class="mb-4 flex flex-wrap items-center gap-1.5 rounded-lg bg-background-subtle px-3 py-2">
              <span class="mr-1 text-xs text-foreground-secondary">已选</span>
              {props.model.childTypes.map((type) => (
                <ElTag key={type} size="small" type="primary" closable onClose={() => picker.toggle(type)}>
                  {picker.labelMap.value.get(type) || type}
                </ElTag>
              ))}
            </div>
          )}

          {picker.categoryGroups.value.length === 0 ? (
            <div class="flex flex-col items-center gap-1 py-10 text-center">
              <span class="text-[13px] text-foreground-secondary">没有匹配的组件类型</span>
              <span class="text-xs text-foreground-secondary">换个关键词，或清空搜索查看全部</span>
            </div>
          ) : (
            <div class="flex flex-col gap-6">
              {picker.categoryGroups.value.map((category) => (
                <section key={category.key}>
                  <div class="mb-3 flex items-center gap-2 border-b border-border-light pb-2">
                    <span class="text-[13px] font-semibold text-foreground-emphasis">{category.title}</span>
                    {category.hint ? <span class="text-[11px] text-foreground-secondary">{category.hint}</span> : null}
                    <span class="ml-auto rounded-full bg-background-subtle px-2 text-[11px] leading-4.5 text-foreground-secondary tabular-nums">
                      {category.selectedCount}/{category.itemCount}
                    </span>
                  </div>
                  <div class="flex flex-col gap-3">
                    {category.groups.map((group) => (
                      <div key={group.key}>
                        {category.groups.length > 1 || group.title !== category.title ? (
                          <div class="mb-2 flex items-center gap-2">
                            <span class="text-xs font-medium text-foreground-secondary">{group.title}</span>
                            <span class="rounded-full bg-background-subtle px-1.5 text-[11px] leading-4.5 text-foreground-secondary tabular-nums">
                              {group.items.filter((item) => props.model.childTypes.includes(item.type)).length}/
                              {group.items.length}
                            </span>{' '}
                          </div>
                        ) : null}
                        <div class="grid grid-cols-3 gap-2">
                          {group.items.map((item) => {
                            const selected = props.model.childTypes.includes(item.type);
                            return (
                              <Button
                                link
                                key={item.type}
                                class={cn(
                                  'flex h-auto! w-full! min-w-0 cursor-pointer items-center justify-start! gap-2 rounded-lg border! px-3! py-2! text-left! transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary [&>span]:flex [&>span]:w-full [&>span]:min-w-0 [&>span]:items-center [&>span]:gap-2',
                                  selected
                                    ? 'border-primary/60! bg-primary/10!'
                                    : 'border-border-light! bg-background-white! hover:border-primary/40! hover:bg-background-hover!',
                                )}
                                onClick={() => picker.toggle(item.type)}
                              >
                                <span class="flex min-w-0 flex-1 flex-col">
                                  <span
                                    class={cn(
                                      'truncate text-[13px] leading-5',
                                      selected ? 'font-medium text-primary' : 'text-foreground-emphasis',
                                    )}
                                  >
                                    {item.name}
                                  </span>
                                  <span class="truncate font-mono text-[11px] leading-4 text-foreground-secondary">
                                    {item.type}
                                  </span>
                                </span>
                                <span
                                  class={cn(
                                    'flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                                    selected
                                      ? 'border-primary bg-primary text-primary-foreground'
                                      : 'border-border-light text-transparent',
                                  )}
                                >
                                  <Check class="size-3" />
                                </span>
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  },
});
