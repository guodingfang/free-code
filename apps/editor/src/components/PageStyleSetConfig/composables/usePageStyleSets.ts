import { computed, ref } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { usePageStore } from '@free-code/store';
import {
  composeStyleSetTokens,
  pickEffectiveStyleSet,
  pickStyleSetIdForMode,
  readStyleSetMode,
  resolvePageStyleSetIds,
  sanitizeStyleSetTokens,
  type StyleSet,
  type StyleSetMode,
} from '@free-code/types';
import { darkTokens, lightTokens, resolveLayoutVars, resolveThemeTokens, useTheme } from '@free-code/ui';
import type { CoreTokens } from '@free-code/ui';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';
import type { PageStyleSetMode } from '../constants';

/** 页面级样式集的两种模式槽位 */
export type StyleSetSlot = 'light' | 'dark';

/** 页面级样式集三态与生效 token（面板壳、两个下拉与 Token 弹窗共用） */
export interface PageStyleSetsApi {
  loading: Ref<boolean>;
  tokenDialogVisible: Ref<boolean>;
  tokenTab: Ref<'tokens' | 'vars' | 'source'>;
  mode: ComputedRef<PageStyleSetMode>;
  currentMode: ComputedRef<StyleSetMode>;
  /** 浅色 / 深色槽位当前选中的 id（'' = 不使用） */
  lightStyleSetId: ComputedRef<string>;
  darkStyleSetId: ComputedRef<string>;
  /** 各槽位可选的样式集：只列该模式与通用集，停用的不给选 */
  lightOptions: ComputedRef<StyleSet[]>;
  darkOptions: ComputedRef<StyleSet[]>;
  selectedCount: ComputedRef<number>;
  /** 当前模式下真正生效的那一条（替换语义：其余样式集不参与） */
  effectiveStyleSet: ComputedRef<StyleSet | undefined>;
  /** 当前模式的生效摘要，如「经典蓝」/「无（平台默认）」 */
  effectiveSummary: ComputedRef<string>;
  /** 跟随模块时模块给两种模式各配了哪条 */
  moduleSummary: ComputedRef<string>;
  /** 已选但没生效的样式集（停用 / 已失效） */
  selectionWarning: ComputedRef<string>;
  /** 画布上有组件挂了元素级样式集时的提醒（它们替换页面级，而不是叠加上去） */
  elementStyleSetNotice: ComputedRef<string>;
  /** 每个 token 最终由哪一条样式集提供；没有样式集覆盖的记为「默认主题」 */
  tokenOwnerNames: ComputedRef<Record<string, string>>;
  /** 主色取值与来源：用户判断「有没有生效」几乎只看这一项 */
  primarySource: ComputedRef<{ value: string; name: string }>;
  resolvedTokens: ComputedRef<CoreTokens>;
  resolvedVars: ComputedRef<Record<string, string>>;
  handleModeChange: (value: PageStyleSetMode) => void;
  setSlotStyleSetId: (slot: StyleSetSlot, styleSetId?: string) => void;
}

/**
 * 页面级样式集三态配置：
 * - 跟随模块（undefined）
 * - 不使用（[]）
 * - 自定义（`styleSetIds` 里最多两条：浅色一条、深色一条）
 *
 * 生效语义是**替换**：当前模式下选中的那条整体覆盖其余样式集，没定义的 token 回落到平台默认。
 * 只写 `pageStore.styleSetIds`，实际 token 应用由画布/运行时的 ThemeProvider 负责。
 */
export function usePageStyleSets(): PageStyleSetsApi {
  const pageStore = usePageStore();
  const { styleSets, loading, moduleStyleSetIds, currentMode, pageStyleSetIds } = useStyleSetCatalog();
  const tokenDialogVisible = ref(false);
  const tokenTab = ref<'tokens' | 'vars' | 'source'>('tokens');
  const { isDark } = useTheme();

  const styleSetMap = computed(() => new Map(styleSets.value.map((styleSet) => [String(styleSet.id), styleSet])));

  // 页面级生效 token：与画布 ThemeProvider 同一套解析（基础 token + 当前模式那一套样式集），
  // 元素级样式集由各元素的 Provider 在同一规则下替换掉页面级
  const resolvedTokens = computed<CoreTokens>(() => {
    const mode = isDark.value ? 'dark' : 'light';
    return {
      ...(isDark.value ? darkTokens : lightTokens),
      ...composeStyleSetTokens(styleSets.value, pageStyleSetIds.value, mode),
    } as CoreTokens;
  });
  const resolvedVars = computed(() => ({ ...resolveThemeTokens(resolvedTokens.value), ...resolveLayoutVars() }));

  const mode = computed<PageStyleSetMode>(() => {
    if (pageStore.styleSetIds === undefined) return 'inherit';
    return pageStore.styleSetIds.length ? 'custom' : 'none';
  });

  /** 在给定 id 列表里挑出某个模式的槽位：精确匹配该模式的优先，其次通用集 */
  const slotIdOf = (ids: string[], slotMode: StyleSetMode): string =>
    pickStyleSetIdForMode(styleSets.value, ids, slotMode) ?? '';
  // 跟随模块时展示模块配的；自定义时展示页面自己存的
  const sourceIds = computed(() => resolvePageStyleSetIds(pageStore.styleSetIds, moduleStyleSetIds.value));
  const lightStyleSetId = computed(() => slotIdOf(sourceIds.value, 'light'));
  const darkStyleSetId = computed(() => slotIdOf(sourceIds.value, 'dark'));

  const optionsForMode = (slotMode: StyleSetMode) =>
    styleSets.value.filter(
      (styleSet) =>
        styleSet.status !== 'disabled' &&
        readStyleSetMode(styleSet.tokens) !== (slotMode === 'light' ? 'dark' : 'light'),
    );
  const lightOptions = computed(() => optionsForMode('light'));
  const darkOptions = computed(() => optionsForMode('dark'));
  const selectedCount = computed(() => [lightStyleSetId.value, darkStyleSetId.value].filter(Boolean).length);

  const effectiveStyleSet = computed(() =>
    pickEffectiveStyleSet(styleSets.value, pageStyleSetIds.value, currentMode.value),
  );
  const effectiveSummary = computed(() => effectiveStyleSet.value?.name || '无（平台默认）');

  const moduleSummary = computed(() => {
    if (!moduleStyleSetIds.value.length) return '模块未关联样式集';
    const light = slotIdOf(moduleStyleSetIds.value, 'light');
    const dark = slotIdOf(moduleStyleSetIds.value, 'dark');
    const nameOf = (id: string) => styleSetMap.value.get(id)?.name || id;
    return `浅色 ${light ? nameOf(light) : '无'} · 深色 ${dark ? nameOf(dark) : '无'}`;
  });

  // 选中的样式集可能被停用 / 删除：它不会生效，必须说出来，否则又变成「选了没反应」
  const selectionWarning = computed(() => {
    const warnings: string[] = [];
    const check = (label: string, id: string) => {
      if (!id) return;
      const styleSet = styleSetMap.value.get(id);
      if (!styleSet) warnings.push(`${label}样式集已失效`);
      else if (styleSet.status === 'disabled') warnings.push(`${styleSet.name}（已停用）`);
    };
    check('浅色', lightStyleSetId.value);
    check('深色', darkStyleSetId.value);
    return warnings.join('、');
  });

  // 元素级样式集替换页面级（同一套替换规则），页面选什么都压不到它们
  const elementStyleSetNotice = computed(() => {
    const entries = Object.values(pageStore.elementsMap || {});
    const withStyleSet = entries.filter((entry) => entry?.config?.styleSetId);
    if (!withStyleSet.length) return '';
    const names = [
      ...new Set(
        withStyleSet.map((entry) => {
          const styleSetId = String(entry.config?.styleSetId);
          return styleSetMap.value.get(styleSetId)?.name || styleSetId;
        }),
      ),
    ];
    return `画布有 ${withStyleSet.length} 个组件单独设置了元素级样式集（${names.join('、')}），它们会替换页面级样式集`;
  });

  // 替换语义下只有一条样式集生效，token 归属就是它的覆盖项，其余全是平台默认
  const tokenOwnerRows = computed(() => {
    const owners = new Map<string, StyleSet>();
    if (effectiveStyleSet.value) {
      Object.keys(sanitizeStyleSetTokens(effectiveStyleSet.value.tokens)).forEach((token) =>
        owners.set(token, effectiveStyleSet.value as StyleSet),
      );
    }
    return owners;
  });
  const tokenOwnerNames = computed(() => {
    const names: Record<string, string> = {};
    tokenOwnerRows.value.forEach((styleSet, token) => {
      names[token] = styleSet.name || String(styleSet.id);
    });
    return names;
  });
  const primarySource = computed(() => {
    const token = '--primary-color';
    const styleSet = tokenOwnerRows.value.get(token);
    return {
      value: String((resolvedTokens.value as Record<string, unknown>)[token] ?? ''),
      name: styleSet ? styleSet.name || String(styleSet.id) : '默认主题',
    };
  });

  const handleModeChange = (value: PageStyleSetMode) => {
    if (value === 'inherit') {
      pageStore.setPageStyleSetIds(undefined);
      return;
    }
    if (value === 'none') {
      pageStore.setPageStyleSetIds([]);
      return;
    }
    // 切到自定义：把当前模块配置的两种模式复制成初值，用户在此基础上换
    const baseIds = pageStore.styleSetIds ?? moduleStyleSetIds.value;
    pageStore.setPageStyleSetIds([...baseIds]);
  };

  const setSlotStyleSetId = (slot: StyleSetSlot, styleSetId?: string) => {
    const slots: Record<StyleSetSlot, string> = {
      light: lightStyleSetId.value,
      dark: darkStyleSetId.value,
    };
    const nextId = styleSetId || '';
    slots[slot] = nextId;

    // 通用样式集对两种模式都生效，存一份就够：选了它就清掉另一个槽位里的通用集，
    // 否则数组里会出现两条通用集，「当前模式该用哪条」就没有确定答案
    if (nextId) {
      const otherSlot: StyleSetSlot = slot === 'light' ? 'dark' : 'light';
      const nextMode = readStyleSetMode(styleSetMap.value.get(nextId)?.tokens);
      const otherMode = readStyleSetMode(styleSetMap.value.get(slots[otherSlot])?.tokens);
      if (nextMode === 'both' && otherMode === 'both') slots[otherSlot] = '';
    }

    pageStore.setPageStyleSetIds([slots.light, slots.dark].filter(Boolean));
  };

  return {
    loading,
    tokenDialogVisible,
    tokenTab,
    mode,
    currentMode,
    lightStyleSetId,
    darkStyleSetId,
    lightOptions,
    darkOptions,
    selectedCount,
    effectiveStyleSet,
    effectiveSummary,
    moduleSummary,
    selectionWarning,
    elementStyleSetNotice,
    tokenOwnerNames,
    primarySource,
    resolvedTokens,
    resolvedVars,
    handleModeChange,
    setSlotStyleSetId,
  };
}
