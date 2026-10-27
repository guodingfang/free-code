import { computed, ref } from 'vue';
import { STYLE_SET_TOKEN_KEYS, type StyleSetMode, type StyleSetTokenKey } from '@free-code/types';
import { TOKEN_CATALOG, TOKEN_GROUPS, type TokenGroupId } from '@free-code/ui';
import { isTokenOverridden } from '../../../tokenDefaults';
import type { TokenSection } from '../constants';

interface TokenFilterOptions {
  mode: () => StyleSetMode;
  model: () => Record<string, any>;
}

/** Token 搜索 / 只看已修改 / 分组切换与统计 */
export const useTokenFilter = (options: TokenFilterOptions) => {
  const keyword = ref('');
  const onlyModified = ref(false);
  const activeGroup = ref<TokenGroupId>('brand');

  const isOverridden = (key: StyleSetTokenKey) => isTokenOverridden(key, options.mode(), options.model()[key]);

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
      return [
        {
          id: group.id,
          label: group.label,
          keys: group.tokenKeys,
          modified: group.tokenKeys.filter(isOverridden).length,
        },
      ];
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
      return { id: group.id, label: group.label, keys, modified: keys.filter(isOverridden).length };
    }).filter((group) => group.keys.length > 0);
  });

  const emptyText = computed(() => {
    if (keyword.value.trim()) return `没有匹配「${keyword.value.trim()}」的 Token`;
    if (onlyModified.value) return '还没有修改任何 Token';
    return '该分组暂无 Token';
  });

  return {
    keyword,
    onlyModified,
    activeGroup,
    isOverridden,
    modifiedCount,
    groupModifiedCounts,
    isFiltering,
    sections,
    emptyText,
  };
};
