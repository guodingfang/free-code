import { computed, ref } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import { usePageStore } from '@free-code/store';
import { composeStyleSetTokens } from '@free-code/types';
import { darkTokens, lightTokens, resolveLayoutVars, resolveThemeTokens, useTheme } from '@free-code/ui';
import type { CoreTokens } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';
import type { PageStyleSetMode, PageStyleSetRow } from '../constants';

/** 页面级样式集三态与生效 token（面板壳、列表行与 Token 弹窗共用） */
export interface PageStyleSetsApi {
  loading: Ref<boolean>;
  pendingStyleSetId: Ref<string>;
  tokenDialogVisible: Ref<boolean>;
  tokenTab: Ref<'tokens' | 'vars'>;
  mode: ComputedRef<PageStyleSetMode>;
  currentIds: ComputedRef<string[]>;
  currentRows: ComputedRef<PageStyleSetRow[]>;
  availableStyleSets: ComputedRef<any[]>;
  moduleSummary: ComputedRef<string>;
  resolvedTokens: ComputedRef<CoreTokens>;
  resolvedVars: ComputedRef<Record<string, string>>;
  handleModeChange: (value: PageStyleSetMode) => void;
  addStyleSet: () => void;
  removeStyleSet: (styleSetId: string) => Promise<void>;
  moveStyleSet: (index: number, offset: number) => void;
}

/**
 * 页面级样式集三态配置：
 * - 跟随模块（undefined）
 * - 不使用（[]）
 * - 自定义（有序 string[]，越靠后优先级越高）
 *
 * 只写 `pageStore.styleSetIds`，实际 token 应用由画布/运行时的 ThemeProvider 负责。
 */
export function usePageStyleSets(): PageStyleSetsApi {
  const pageStore = usePageStore();
  const { styleSets, loading, moduleStyleSetIds, pageStyleSetIds } = useStyleSetCatalog();
  const pendingStyleSetId = ref('');
  const { isDark } = useTheme();

  // 页面级生效 token：与画布 ThemeProvider 同一套解析（基础 token + 样式集链），
  // 但只算页面级样式集，元素级样式集由各元素的 Provider 单独叠加。
  const resolvedTokens = computed<CoreTokens>(() => {
    const mode = isDark.value ? 'dark' : 'light';
    return {
      ...(isDark.value ? darkTokens : lightTokens),
      ...composeStyleSetTokens(styleSets.value, pageStyleSetIds.value, mode),
    } as CoreTokens;
  });
  const resolvedVars = computed(() => ({ ...resolveThemeTokens(resolvedTokens.value), ...resolveLayoutVars() }));

  const tokenDialogVisible = ref(false);
  const tokenTab = ref<'tokens' | 'vars'>('tokens');

  const styleSetMap = computed(() => new Map(styleSets.value.map((styleSet) => [String(styleSet.id), styleSet])));

  const mode = computed<PageStyleSetMode>(() => {
    if (pageStore.styleSetIds === undefined) return 'inherit';
    return pageStore.styleSetIds.length ? 'custom' : 'none';
  });

  /** 自定义模式下的有序 id；跟随模块时展示模块列表 */
  const currentIds = computed(() => pageStore.styleSetIds ?? moduleStyleSetIds.value);

  const currentRows = computed<PageStyleSetRow[]>(() =>
    currentIds.value.map((id) => ({ id, styleSet: styleSetMap.value.get(id) })),
  );

  const availableStyleSets = computed(() =>
    styleSets.value.filter((styleSet) => !currentIds.value.includes(String(styleSet.id))),
  );

  const moduleSummary = computed(() => {
    if (!moduleStyleSetIds.value.length) return '模块未关联样式集';
    return moduleStyleSetIds.value.map((id) => styleSetMap.value.get(id)?.name || id).join(' → ');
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
    // 切到自定义：从当前生效列表复制一份，用户在此基础上调整
    const baseIds = pageStore.styleSetIds ?? moduleStyleSetIds.value;
    pageStore.setPageStyleSetIds([...baseIds]);
  };

  const addStyleSet = () => {
    if (!pendingStyleSetId.value) return;
    if (!currentIds.value.includes(pendingStyleSetId.value)) {
      pageStore.setPageStyleSetIds([...currentIds.value, pendingStyleSetId.value]);
    }
    pendingStyleSetId.value = '';
  };

  const removeStyleSet = async (styleSetId: string) => {
    const targetRow = currentRows.value.find((row) => row.id === styleSetId);
    const ok = await confirmDelete(`确定移除样式集「${targetRow?.styleSet?.name || styleSetId}」吗？`);
    if (!ok) return;
    pageStore.setPageStyleSetIds(currentIds.value.filter((id) => id !== styleSetId));
  };

  const moveStyleSet = (index: number, offset: number) => {
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= currentIds.value.length) return;
    const nextIds = [...currentIds.value];
    [nextIds[index], nextIds[targetIndex]] = [nextIds[targetIndex], nextIds[index]];
    pageStore.setPageStyleSetIds(nextIds);
  };

  return {
    loading,
    pendingStyleSetId,
    tokenDialogVisible,
    tokenTab,
    mode,
    currentIds,
    currentRows,
    availableStyleSets,
    moduleSummary,
    resolvedTokens,
    resolvedVars,
    handleModeChange,
    addStyleSet,
    removeStyleSet,
    moveStyleSet,
  };
}
