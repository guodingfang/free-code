import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElIcon, ElInput, ElScrollbar, ElSwitch } from 'element-plus';
import RefreshLeft from '~icons/lucide/rotate-ccw';
import Search from '~icons/lucide/search';
import { STYLE_SET_TOKEN_KEYS, type StyleSetMode, type StyleSetTokenKey } from '@free-code/types';
import { Button } from '@free-code/ui';
import TokenCard from './components/TokenCard';
import TokenNav from './components/TokenNav';
import { useTokenFilter } from './composables/useTokenFilter';
import type { TokenSection } from './constants';
import {
  bodyClass,
  countPillClass,
  emptyClass,
  filterSwitchClass,
  gridClass,
  panelClass,
  panelInnerClass,
  rootClass,
  searchClass,
  sectionHeaderClass,
  sectionMetaClass,
  sectionTitleClass,
  toolbarClass,
  toolbarSpacerClass,
  toolbarTitleClass,
} from './styles';

/**
 * 样式集 Token 编辑器：
 * - 左侧分组导航，右侧两列卡片；搜索 / 只看已修改时切换为跨分组结果
 * - 卡片直接展示该模式的默认值，被覆盖的项高亮并可单条恢复
 * - 值直接写回 model（与 FormList 一致），重置通过 reset 事件交回父组件维护基线
 */
export default defineComponent({
  name: 'StyleSetTokenEditor',
  props: {
    model: {
      type: Object as PropType<Record<string, any>>,
      required: true,
    },
    mode: {
      type: String as PropType<StyleSetMode>,
      required: true,
    },
  },
  emits: {
    reset: (keys?: StyleSetTokenKey[]) => Array.isArray(keys) || keys === undefined,
  },
  setup(props, { emit }) {
    const tokenFilter = useTokenFilter({
      mode: () => props.mode,
      model: () => props.model,
    });

    const renderSection = (section: TokenSection) => (
      <section key={section.id}>
        <div class={sectionHeaderClass}>
          <span class={sectionTitleClass}>{section.label}</span>
          <span class={sectionMetaClass}>
            {section.keys.length} 项{section.modified > 0 ? ` · 已修改 ${section.modified}` : ''}
          </span>
        </div>
        <div class={gridClass}>
          {section.keys.map((key) => (
            <TokenCard
              key={key}
              tokenKey={key}
              model={props.model}
              mode={props.mode}
              onReset={(keys) => emit('reset', keys)}
            />
          ))}
        </div>
      </section>
    );

    return () => (
      <div class={rootClass}>
        <div class={toolbarClass}>
          <span class={toolbarTitleClass}>Token 配置</span>
          <span class={countPillClass}>
            {tokenFilter.modifiedCount.value > 0
              ? `已修改 ${tokenFilter.modifiedCount.value} / ${STYLE_SET_TOKEN_KEYS.length}`
              : `共 ${STYLE_SET_TOKEN_KEYS.length} 项`}
          </span>
          <span class={toolbarSpacerClass} />
          <ElInput
            v-model={tokenFilter.keyword.value}
            class={searchClass}
            size="small"
            clearable
            placeholder="搜索名称或变量"
            v-slots={{
              prefix: () => (
                <ElIcon>
                  <Search />
                </ElIcon>
              ),
            }}
          />
          <label class={filterSwitchClass}>
            <ElSwitch v-model={tokenFilter.onlyModified.value} size="small" />
            <span>只看已修改</span>
          </label>
          <Button
            size="small"
            icon={RefreshLeft}
            disabled={!tokenFilter.modifiedCount.value}
            onClick={() => emit('reset')}
          >
            全部重置
          </Button>
        </div>
        <div class={bodyClass}>
          {!tokenFilter.isFiltering.value && (
            <TokenNav
              activeGroup={tokenFilter.activeGroup.value}
              groupModifiedCounts={tokenFilter.groupModifiedCounts.value}
              onSelect={(group) => {
                tokenFilter.activeGroup.value = group;
              }}
            />
          )}
          <ElScrollbar class={panelClass}>
            <div class={panelInnerClass}>
              {tokenFilter.sections.value.length ? (
                tokenFilter.sections.value.map(renderSection)
              ) : (
                <div class={emptyClass}>{tokenFilter.emptyText.value}</div>
              )}
            </div>
          </ElScrollbar>
        </div>
      </div>
    );
  },
});
