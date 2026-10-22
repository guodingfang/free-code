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
import { cn } from '@/utils/cn';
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

const rootClass = 'flex min-h-0 flex-1 flex-col';

const toolbarClass = 'flex flex-wrap items-center gap-2.5 pb-2.5';

const toolbarTitleClass = 'text-[15px] font-semibold text-foreground-emphasis';

const countPillClass =
  'whitespace-nowrap rounded-full bg-primary/10 px-2 py-0.5 text-[12px] leading-[18px] text-primary';

const toolbarSpacerClass = 'flex-1';

// ElInput 自带未分层的 `width: var(--el-input-width)`（100%），覆盖宽度必须加 !
const searchClass = 'w-[210px]!';

const filterSwitchClass =
  'inline-flex cursor-pointer select-none items-center gap-1.5 whitespace-nowrap text-[12px] text-foreground-secondary';

const bodyClass = 'flex min-h-0 flex-1 overflow-hidden rounded-lg border border-border-light';

// ElScrollbar 根节点本身不设置宽度 / 背景 / 边框，utility 可直接生效
const navClass = 'w-[184px] shrink-0 border-r border-border-light bg-background-subtle';

const navInnerClass = 'p-1.5';

const navItemClass = [
  'mb-0.5 flex w-full cursor-pointer items-center gap-2 rounded-base border-0 bg-transparent px-2 py-[7px]',
  'text-left text-[13px] text-foreground-secondary transition-colors duration-150',
  'hover:bg-background-hover hover:text-foreground-emphasis',
].join(' ');

// 选中态挂在 data-active 变体上：属性选择器权重高于基础 hover，避免同一层 utility 互相覆盖
const navItemActiveClass = [
  'data-[active=true]:bg-primary/[0.12] data-[active=true]:font-medium data-[active=true]:text-primary',
  'data-[active=true]:hover:bg-primary/[0.12] data-[active=true]:hover:text-primary',
].join(' ');

const navIconClass = 'size-3.5 shrink-0';

const navLabelClass = 'min-w-0 flex-1 truncate';

const navCountClass = 'text-[11px] tabular-nums';

const navCountIdleClass = 'text-foreground-disabled';

const navCountModifiedClass = 'text-primary';

const panelClass = 'min-w-0 flex-1';

// 分组之间的间距由容器的 gap 统一处理（原 `& + &` 的 18px 收敛为 16px）
const panelInnerClass = 'flex flex-col gap-4 px-4 pt-3.5 pb-4';

const sectionHeaderClass = 'mb-2 flex items-baseline gap-2';

const sectionTitleClass = 'text-[15px] font-semibold text-foreground-emphasis';

const sectionMetaClass = 'text-[12px] text-foreground-secondary';

// 原 max-width: 900px 单列语义，用 Tailwind 的 min-[900px] 变体表达
const gridClass = 'grid grid-cols-1 gap-x-3 gap-y-2.5 min-[900px]:grid-cols-2';

const cardClass = [
  'rounded-lg border border-border-light bg-background-white px-2.5 py-2',
  'transition-colors duration-150 hover:border-border',
].join(' ');

// 同 navItemActiveClass：用 data 变体保证选中态的底色 / 描边不被基础 hover 覆盖
const cardModifiedClass = [
  'data-[modified=true]:border-primary/[0.5] data-[modified=true]:bg-primary/10',
  'data-[modified=true]:hover:border-primary/[0.3]',
].join(' ');

const cardHeaderClass = 'mb-1.5 flex min-h-5 items-center gap-1.5';

const cardLabelClass = 'min-w-0 flex-1 truncate text-[12px] font-medium text-foreground-emphasis';

const modifiedDotClass = 'size-1.5 shrink-0 rounded-full bg-primary';

const resetButtonClass = [
  'inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent p-0',
  'text-foreground-disabled transition-colors duration-150 hover:bg-primary/10 hover:text-primary',
  '[&>svg]:size-[13px]',
].join(' ');

const colorRowClass = 'flex items-center gap-1.5';

// ElColorPicker 根节点被 EP 写死为 32×32（size=small 时 24×24），加 ! 才能把取色触发器撑到 28
const swatchClass = 'size-7! shrink-0';

const hintClass = 'mt-1.5 truncate text-[11px] leading-4 text-foreground-disabled';

const keyClass = 'font-mono';

const emptyClass = 'flex min-h-[180px] items-center justify-center text-[13px] text-foreground-disabled';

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
        <div
          key={key}
          class={cn(cardClass, overridden && cardModifiedClass)}
          data-modified={overridden ? 'true' : undefined}
        >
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
        <section key={section.id}>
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
                      class={cn(navItemClass, active && navItemActiveClass)}
                      data-active={active ? 'true' : undefined}
                      onClick={() => (activeGroup.value = group.id)}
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
