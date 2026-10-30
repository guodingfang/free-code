import { defineComponent } from 'vue';
import { RouterLink } from 'vue-router';
import { RenderIcon } from '@free-code/icons';
import { handbookComponents, handbookGroups } from '@/catalog';
import type { HandbookComponent } from '@/catalog';

const countOf = (component: HandbookComponent) => {
  const schema = component.schema || {};
  const attrs = (schema.attrs || []) as Array<{ type: string }>;
  const configCount = attrs.filter((attr) => attr && attr.type !== 'Title' && attr.type !== 'function').length;
  const eventCount = (schema.events || []).length;
  const slotCount = (schema.slots || []).length;
  return { configCount, eventCount, slotCount };
};

/** 总览：分组与条目全部来自 componentCatalog / 注册表，不在这里维护任何组件列表 */
export default defineComponent({
  name: 'OverviewPage',
  setup() {
    return () => (
      <div class="px-6 lg:px-8 py-6 max-w-[1180px] mx-auto flex flex-col gap-7">
        <div>
          <h1 class="text-[22px] font-semibold text-foreground-emphasis">组件总览</h1>
          <p class="mt-2 max-w-[720px] text-[12.5px] leading-[1.8] text-foreground-secondary">
            手册直接读取 <span class="font-mono text-[11.5px]">@free-code/components</span> 的 componentRegistry 与
            configRegistry：可渲染的组件、属性 Schema、事件声明、默认配置都来自运行时本身，新增组件不需要改动手册。共{' '}
            {handbookComponents.length} 个组件，分 {handbookGroups.length} 组。
          </p>
        </div>

        {handbookGroups.map((group) => (
          <section key={group.key} class="flex flex-col gap-3">
            <div class="flex items-baseline gap-2">
              <h2 class="text-[14px] font-semibold text-foreground-emphasis">{group.title}</h2>
              <span class="text-[11px] text-foreground-disabled">{group.components.length}</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {group.components.map((component) => {
                const { configCount, eventCount, slotCount } = countOf(component);
                return (
                  <RouterLink
                    key={component.type}
                    to={`/component/${component.type}`}
                    class="group flex items-start gap-3 p-3.5 rounded-lg border border-border-light bg-background no-underline transition-colors duration-150 hover:border-primary/40 hover:bg-background-hover"
                  >
                    <span class="w-9 h-9 rounded-md bg-background-subtle text-foreground-secondary flex-c shrink-0 transition-colors duration-150 group-hover:bg-primary/10 group-hover:text-primary">
                      <RenderIcon icon={component.icon} size={17} />
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="block text-[13px] font-medium text-foreground-emphasis truncate">
                        {component.title}
                      </span>
                      <span class="block mt-0.5 font-mono text-[10.5px] text-foreground-disabled truncate">
                        {component.type}
                      </span>
                      <span class="block mt-1.5 text-[11px] text-foreground-disabled">
                        {configCount} 项配置 · {eventCount} 个事件 · {slotCount} 个插槽
                      </span>
                    </span>
                  </RouterLink>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    );
  },
});
