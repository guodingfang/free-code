import { computed, defineComponent, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { ElInput } from 'element-plus';
import { RenderIcon } from '@free-code/icons';
import { handbookComponents, handbookGroups } from '@/catalog';
import { cn } from '@/utils/cn';

const itemClass =
  'flex items-center gap-2 h-8 px-2 rounded-md text-[12.5px] text-foreground-secondary hover:bg-background-hover hover:text-foreground-emphasis transition-colors duration-150';
const activeClass = 'bg-primary/10 text-primary hover:text-primary';

/** 左侧导航：分类与组件条目全部由组件清单动态生成，不写死任何组件 */
export default defineComponent({
  name: 'HandbookSidebar',
  setup() {
    const route = useRoute();
    const keyword = ref('');

    const groups = computed(() => {
      const query = keyword.value.trim().toLowerCase();
      if (!query) return handbookGroups;
      return handbookGroups
        .map((group) => ({
          ...group,
          components: group.components.filter((component) =>
            `${component.title} ${component.type} ${group.title}`.toLowerCase().includes(query),
          ),
        }))
        .filter((group) => group.components.length > 0);
    });

    const isActive = (type: string) => route.name === 'component' && route.params.type === type;

    return () => (
      <aside class="w-[248px] shrink-0 flex flex-col border-r border-border-light bg-background-subtle">
        <RouterLink to="/" class="flex items-center gap-2.5 h-14 px-4 border-b border-border-light no-underline">
          <span class="w-7 h-7 rounded-md bg-primary/12 text-primary flex-c">
            <RenderIcon icon="lucide:book-open" size={16} />
          </span>
          <span class="min-w-0">
            <span class="block text-[13px] font-semibold text-foreground-emphasis">组件说明手册</span>
            <span class="block text-[10.5px] text-foreground-disabled">free-code components</span>
          </span>
        </RouterLink>

        <div class="px-3 py-3">
          <ElInput
            modelValue={keyword.value}
            onUpdate:modelValue={(value: string) => (keyword.value = value)}
            size="small"
            clearable
            placeholder="搜索组件名 / 类型"
            v-slots={{ prefix: () => <RenderIcon icon="lucide:search" size={13} /> }}
          />
        </div>

        <nav class="flex-1 min-h-0 overflow-y-auto px-2 pb-4">
          {groups.value.map((group) => (
            <div key={group.key}>
              <div class="px-2 pt-3 pb-1 text-[11px] font-medium tracking-wide text-foreground-disabled">
                {group.title}
              </div>
              {group.components.map((component) => (
                <RouterLink
                  key={component.type}
                  to={`/component/${component.type}`}
                  title={component.type}
                  class={cn(itemClass, isActive(component.type) && activeClass)}
                >
                  <RenderIcon icon={component.icon} size={14} class="shrink-0" />
                  <span class="min-w-0 flex-1 truncate">{component.title}</span>
                </RouterLink>
              ))}
            </div>
          ))}
          {groups.value.length === 0 ? (
            <div class="px-2 py-6 text-center text-[12px] text-foreground-disabled">没有匹配的组件</div>
          ) : null}
        </nav>

        <div class="h-10 shrink-0 flex items-center px-4 border-t border-border-light text-[11px] text-foreground-disabled">
          共 {handbookComponents.length} 个组件
        </div>
      </aside>
    );
  },
});
