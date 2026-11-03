import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';
import { Card } from '@free-code/ui';
import { cn } from '@/utils/cn';
import {
  sectionNavClass,
  sectionNavCountActiveClass,
  sectionNavCountClass,
  sectionNavCountIdleClass,
  sectionNavIconClass,
  sectionNavItemActiveClass,
  sectionNavItemClass,
  sectionNavItemIdleClass,
  surfaceCardClass,
} from '@/style/detail-layout';

export interface DetailSectionDef {
  key: string;
  label: string;
  icon: any;
  description: string;
  count?: number;
}

/** 详情页左侧分区导航：分区与各自的数量徽标 */
export default defineComponent({
  name: 'DetailSectionNav',
  props: {
    sections: { type: Array as PropType<DetailSectionDef[]>, required: true },
    activeTab: { type: String, required: true },
    onSelect: { type: Function as PropType<(key: string) => void>, required: true },
  },
  setup(props) {
    return () => (
      <Card padding="8px" class={cn(surfaceCardClass, 'w-52 shrink-0')}>
        <nav class={sectionNavClass}>
          {props.sections.map((section) => (
            <button
              type="button"
              key={section.key}
              class={cn(
                sectionNavItemClass,
                props.activeTab === section.key ? sectionNavItemActiveClass : sectionNavItemIdleClass,
              )}
              onClick={() => props.onSelect(section.key)}
            >
              <span class={sectionNavIconClass}>{h(section.icon)}</span>
              <span>{section.label}</span>
              {section.count !== undefined && (
                <span
                  class={cn(
                    sectionNavCountClass,
                    props.activeTab === section.key ? sectionNavCountActiveClass : sectionNavCountIdleClass,
                  )}
                >
                  {section.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </Card>
    );
  },
});
