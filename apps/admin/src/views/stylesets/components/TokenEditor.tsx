import { computed, defineComponent, ref, type PropType } from 'vue';
import { ElButton, ElColorPicker, ElIcon, ElInput, ElOption, ElScrollbar, ElSelect, ElSwitch } from 'element-plus';
import {
  Brush,
  Coin,
  Crop,
  EditPen,
  Grid,
  MagicStick,
  MoonNight,
  Picture,
  Reading,
  RefreshLeft,
  Search,
  Setting,
  Timer,
  Warning,
} from '@element-plus/icons-vue';
import { css } from '@emotion/css';
import { STYLE_SET_TOKEN_KEYS, type StyleSetMode, type StyleSetTokenKey } from '@free-code/types';
import { TOKEN_CATALOG, TOKEN_GROUPS, type TokenGroupId } from '@free-code/ui';
import { getModeInitialValue, getTokenDefaultHint, isTokenOverridden } from '../tokenDefaults';

const GROUP_ICONS: Record<TokenGroupId, typeof Search> = {
  brand: Brush,
  text: EditPen,
  background: Picture,
  border: Crop,
  feedback: Warning,
  typography: Reading,
  spacing: Grid,
  radius: Coin,
  shadow: MoonNight,
  motion: Timer,
  effect: MagicStick,
  control: Setting,
};

interface TokenSection {
  id: TokenGroupId;
  label: string;
  keys: StyleSetTokenKey[];
}

const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  flex: 1,
  minHeight: 0,
});

const toolbarClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  flexWrap: 'wrap',
  paddingBottom: '10px',
});

const toolbarTitleClass = css({
  fontSize: '14px',
  fontWeight: 600,
  color: 'var(--el-text-color-primary)',
});

const countPillClass = css({
  padding: '1px 8px',
  borderRadius: '10px',
  fontSize: '12px',
  lineHeight: '18px',
  color: 'var(--el-color-primary)',
  background: 'var(--el-color-primary-light-9)',
  whiteSpace: 'nowrap',
});

const toolbarSpacerClass = css({ flex: 1 });

const searchClass = css({ width: '210px' });

const filterSwitchClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  fontSize: '12px',
  color: 'var(--el-text-color-regular)',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  userSelect: 'none',
});

const bodyClass = css({
  display: 'flex',
  flex: 1,
  minHeight: 0,
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '8px',
  overflow: 'hidden',
});

const navClass = css({
  width: '184px',
  flexShrink: 0,
  borderRight: '1px solid var(--el-border-color-lighter)',
  background: 'var(--el-fill-color-lighter)',
});

const navInnerClass = css({ padding: '6px' });

const navItemClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
  marginBottom: '2px',
  padding: '7px 8px',
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--el-text-color-regular)',
  fontSize: '13px',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'background-color 0.15s, color 0.15s',
  '&:hover': {
    background: 'var(--el-fill-color)',
    color: 'var(--el-text-color-primary)',
  },
});

const navItemActiveClass = css({
  background: 'var(--el-color-primary-light-9)',
  color: 'var(--el-color-primary)',
  fontWeight: 500,
  '&:hover': {
    background: 'var(--el-color-primary-light-9)',
    color: 'var(--el-color-primary)',
  },
});

const navIconClass = css({
  width: '14px',
  height: '14px',
  flexShrink: 0,
});

const navLabelClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const navCountClass = css({
  fontSize: '11px',
  color: 'var(--el-text-color-placeholder)',
  fontVariantNumeric: 'tabular-nums',
});

const navCountModifiedClass = css({ color: 'var(--el-color-primary)' });

const panelClass = css({
  flex: 1,
  minWidth: 0,
});

const panelInnerClass = css({
  padding: '14px 16px 16px',
});

const sectionClass = css({
  '& + &': { marginTop: '18px' },
});

const sectionHeaderClass = css({
  display: 'flex',
  alignItems: 'baseline',
  gap: '8px',
  marginBottom: '8px',
});

const sectionTitleClass = css({
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--el-text-color-primary)',
});

const sectionMetaClass = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
});

const gridClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  gap: '10px 12px',
  '@media (max-width: 900px)': {
    gridTemplateColumns: '1fr',
  },
});

const cardClass = css({
  padding: '8px 10px 7px',
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '6px',
  background: 'var(--el-bg-color)',
  transition: 'border-color 0.15s, background-color 0.15s',
  '&:hover': { borderColor: 'var(--el-border-color)' },
});

const cardModifiedClass = css({
  borderColor: 'var(--el-color-primary-light-5)',
  background: 'var(--el-color-primary-light-9)',
  '&:hover': { borderColor: 'var(--el-color-primary-light-3)' },
});

const cardHeaderClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  minHeight: '20px',
  marginBottom: '6px',
});

const cardLabelClass = css({
  flex: 1,
  minWidth: 0,
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--el-text-color-primary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const modifiedDotClass = css({
  width: '6px',
  height: '6px',
  borderRadius: '50%',
  background: 'var(--el-color-primary)',
  flexShrink: 0,
});

const resetButtonClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '20px',
  height: '20px',
  padding: 0,
  flexShrink: 0,
  border: 'none',
  borderRadius: '4px',
  background: 'transparent',
  color: 'var(--el-text-color-placeholder)',
  cursor: 'pointer',
  '& svg': { width: '13px', height: '13px' },
  '&:hover': {
    color: 'var(--el-color-primary)',
    background: 'var(--el-color-primary-light-9)',
  },
});

const colorRowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
});

const swatchClass = css({
  flexShrink: 0,
  '.el-color-picker__trigger': {
    width: '28px',
    height: '28px',
    padding: '3px',
  },
});

const hintClass = css({
  marginTop: '5px',
  fontSize: '11px',
  lineHeight: '16px',
  color: 'var(--el-text-color-placeholder)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const keyClass = css({
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
});

const emptyClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: '180px',
  fontSize: '13px',
  color: 'var(--el-text-color-placeholder)',
});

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
    const keyword = ref('');
    const onlyModified = ref(false);
    const activeGroup = ref<TokenGroupId>('brand');

    const isOverridden = (key: StyleSetTokenKey) => isTokenOverridden(key, props.mode, props.model[key]);

    const modifiedCount = computed(() => STYLE_SET_TOKEN_KEYS.filter(isOverridden).length);

    const groupModifiedCounts = computed(() => {
      const counts = {} as Record<TokenGroupId, number>;
      TOKEN_GROUPS.forEach((group) => {
        counts[group.id] = group.tokenKeys.filter(isOverridden).length;
      });
      return counts;
    });

    const isFiltering = computed(() => !!keyword.value.trim() || onlyModified.value);

    const sections = computed<TokenSection[]>(() => {
      if (!isFiltering.value) {
        const group = TOKEN_GROUPS.find((item) => item.id === activeGroup.value) || TOKEN_GROUPS[0];
        return [{ id: group.id, label: group.label, keys: group.tokenKeys }];
      }
      const query = keyword.value.trim().toLowerCase();
      return TOKEN_GROUPS.map((group) => {
        const groupMatches = !!query && group.label.toLowerCase().includes(query);
        const keys = group.tokenKeys.filter((key) => {
          if (onlyModified.value && !isOverridden(key)) return false;
          if (!query) return true;
          return (
            groupMatches || TOKEN_CATALOG[key].label.toLowerCase().includes(query) || key.toLowerCase().includes(query)
          );
        });
        return { id: group.id, label: group.label, keys };
      }).filter((group) => group.keys.length > 0);
    });

    const emptyText = computed(() => {
      if (keyword.value.trim()) return `没有匹配「${keyword.value.trim()}」的 Token`;
      if (onlyModified.value) return '还没有修改任何 Token';
      return '该分组暂无 Token';
    });

    const renderControl = (key: StyleSetTokenKey) => {
      const def = TOKEN_CATALOG[key];
      const defaultHint = getModeInitialValue(key, props.mode);
      const placeholder = props.mode === 'both' ? '跟随默认' : `默认 ${defaultHint}`;

      if (def.type === 'color') {
        return (
          <div class={colorRowClass}>
            <ElColorPicker v-model={props.model[key]} show-alpha size="small" class={swatchClass} />
            <ElInput
              v-model={props.model[key]}
              size="small"
              clearable
              placeholder={props.mode === 'both' ? '留空跟随默认' : placeholder}
            />
          </div>
        );
      }

      if (def.type === 'select' && def.options?.length) {
        return (
          <ElSelect v-model={props.model[key]} size="small" filterable allow-create clearable placeholder={placeholder}>
            {def.options.map((option) => (
              <ElOption key={option} label={option} value={option} />
            ))}
          </ElSelect>
        );
      }

      return <ElInput v-model={props.model[key]} size="small" clearable placeholder={placeholder} />;
    };

    const renderToken = (key: StyleSetTokenKey) => {
      const def = TOKEN_CATALOG[key];
      const overridden = isOverridden(key);
      return (
        <div key={key} class={[cardClass, overridden ? cardModifiedClass : '']}>
          <div class={cardHeaderClass}>
            <span class={cardLabelClass} title={def.label}>
              {def.label}
            </span>
            {overridden ? <span class={modifiedDotClass} /> : null}
            {overridden ? (
              <button type="button" class={resetButtonClass} title="恢复默认值" onClick={() => emit('reset', [key])}>
                <RefreshLeft />
              </button>
            ) : null}
          </div>
          {renderControl(key)}
          <div class={hintClass} title={`${key} · ${getTokenDefaultHint(key, props.mode)}`}>
            <code class={keyClass}>{key}</code>
            <span> · {getTokenDefaultHint(key, props.mode)}</span>
          </div>
        </div>
      );
    };

    const renderSection = (section: TokenSection) => {
      const modified = section.keys.filter(isOverridden).length;
      return (
        <section key={section.id} class={sectionClass}>
          <div class={sectionHeaderClass}>
            <span class={sectionTitleClass}>{section.label}</span>
            <span class={sectionMetaClass}>
              {section.keys.length} 项{modified > 0 ? ` · 已修改 ${modified}` : ''}
            </span>
          </div>
          <div class={gridClass}>{section.keys.map(renderToken)}</div>
        </section>
      );
    };

    return () => (
      <div class={rootClass}>
        <div class={toolbarClass}>
          <span class={toolbarTitleClass}>Token 配置</span>
          <span class={countPillClass}>
            {modifiedCount.value > 0
              ? `已修改 ${modifiedCount.value} / ${STYLE_SET_TOKEN_KEYS.length}`
              : `共 ${STYLE_SET_TOKEN_KEYS.length} 项`}
          </span>
          <span class={toolbarSpacerClass} />
          <ElInput
            v-model={keyword.value}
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
            <ElSwitch v-model={onlyModified.value} size="small" />
            <span>只看已修改</span>
          </label>
          <ElButton size="small" icon={RefreshLeft} disabled={!modifiedCount.value} onClick={() => emit('reset')}>
            全部重置
          </ElButton>
        </div>
        <div class={bodyClass}>
          {!isFiltering.value && (
            <ElScrollbar class={navClass}>
              <div class={navInnerClass}>
                {TOKEN_GROUPS.map((group) => {
                  const Icon = GROUP_ICONS[group.id];
                  const modified = groupModifiedCounts.value[group.id] || 0;
                  const active = activeGroup.value === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      class={[navItemClass, active ? navItemActiveClass : '']}
                      onClick={() => (activeGroup.value = group.id)}
                    >
                      <Icon class={navIconClass} />
                      <span class={navLabelClass}>{group.label}</span>
                      <span class={[navCountClass, modified > 0 ? navCountModifiedClass : '']}>
                        {modified > 0 ? `${modified}/${group.tokenKeys.length}` : group.tokenKeys.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </ElScrollbar>
          )}
          <ElScrollbar class={panelClass}>
            <div class={panelInnerClass}>
              {sections.value.length ? (
                sections.value.map(renderSection)
              ) : (
                <div class={emptyClass}>{emptyText.value}</div>
              )}
            </div>
          </ElScrollbar>
        </div>
      </div>
    );
  },
});
