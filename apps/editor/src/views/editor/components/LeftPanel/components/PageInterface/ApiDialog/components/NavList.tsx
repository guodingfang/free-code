import { defineComponent, h, type PropType } from 'vue';
import { ElScrollbar } from 'element-plus';
import { cn } from '@/utils/cn';
import type { ApiPanelSection } from '../types';
import { navClass, navCountClass, navInnerClass, navItemActiveClass, navItemClass, navSuffixClass } from '../styles';

/** 左侧分区导航：图标 + 名称 + 数量 */
export default defineComponent({
  name: 'ApiDialogNavList',
  props: {
    sections: { type: Array as PropType<ApiPanelSection[]>, required: true },
    activeTab: { type: String, required: true },
    onSelect: { type: Function as PropType<(key: string) => void>, required: true },
  },
  setup(props) {
    return () => (
      <ElScrollbar class={navClass}>
        <div class={navInnerClass}>
          {props.sections.map((section) => {
            const active = props.activeTab === section.key;
            return (
              <button
                type="button"
                key={section.key}
                class={cn(navItemClass, active && navItemActiveClass)}
                data-active={active ? 'true' : undefined}
                onClick={() => props.onSelect(section.key)}
              >
                <span class="nav-icon">{h(section.icon)}</span>
                <span>{section.label}</span>
                {section.suffix ? (
                  <span class={navSuffixClass}>{section.suffix}</span>
                ) : section.count !== undefined ? (
                  <span class={cn(navCountClass, active ? 'text-primary' : 'text-foreground-disabled')}>
                    {section.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </ElScrollbar>
    );
  },
});
