import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElScrollbar } from 'element-plus';
import { cn } from '@/utils/cn';
import { TOKEN_GROUPS, type TokenGroupId } from '@free-code/ui';
import { GROUP_ICONS } from '../constants';
import {
  navClass,
  navCountClass,
  navCountIdleClass,
  navCountModifiedClass,
  navIconClass,
  navInnerClass,
  navItemActiveClass,
  navItemClass,
  navLabelClass,
} from '../styles';

/** 分组导航：激活分组 + 覆盖数量 */
export default defineComponent({
  name: 'StyleSetTokenNav',
  props: {
    activeGroup: { type: String as PropType<TokenGroupId>, required: true },
    groupModifiedCounts: { type: Object as PropType<Record<TokenGroupId, number>>, required: true },
    onSelect: { type: Function as PropType<(group: TokenGroupId) => void>, required: true },
  },
  setup(props) {
    return () => (
      <ElScrollbar class={navClass}>
        <div class={navInnerClass}>
          {TOKEN_GROUPS.map((group) => {
            const Icon = GROUP_ICONS[group.id];
            const modified = props.groupModifiedCounts[group.id] || 0;
            const active = props.activeGroup === group.id;
            return (
              <button
                key={group.id}
                type="button"
                class={cn(navItemClass, active && navItemActiveClass)}
                data-active={active ? 'true' : undefined}
                onClick={() => props.onSelect(group.id)}
              >
                <Icon class={navIconClass} />
                <span class={navLabelClass}>{group.label}</span>
                <span class={cn(navCountClass, modified > 0 ? navCountModifiedClass : navCountIdleClass)}>
                  {modified > 0 ? `${modified}/${group.tokenKeys.length}` : group.tokenKeys.length}
                </span>
              </button>
            );
          })}
        </div>
      </ElScrollbar>
    );
  },
});
