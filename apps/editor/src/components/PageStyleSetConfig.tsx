import { computed, defineComponent, ref } from 'vue';
import { ElOption, ElRadioButton, ElRadioGroup, ElSelect, ElTabPane, ElTabs, ElTag } from 'element-plus';
import { ArrowDown, ArrowUp, DataLine, Delete, Plus } from '@element-plus/icons-vue';
import { usePageStore } from '@free-code/store';
import { cn } from '@/utils/cn';
import {
  STYLE_SET_MODE_LABELS,
  composeStyleSetTokens,
  readStyleSetMode,
  sanitizeStyleSetTokens,
  type StyleSet,
} from '@free-code/types';
import {
  Button,
  Dialog,
  JsonViewer,
  darkTokens,
  lightTokens,
  resolveLayoutVars,
  resolveThemeTokens,
  useTheme,
} from '@free-code/ui';
import type { CoreTokens } from '@free-code/ui';
import { useStyleSetCatalog } from '@/composables/useStyleSetCatalog';
import { confirmDelete } from '@/utils/confirm';

type PageStyleSetMode = 'inherit' | 'none' | 'custom';

const rootClass =
  'flex flex-col gap-2.5 [&_.el-radio-group]:flex! [&_.el-radio-group]:flex-wrap! [&_.el-radio-group]:gap-2!';

const hintClass = 'text-[12px] leading-[1.6] text-foreground-secondary';

const listClass = 'flex flex-col gap-1.5';

const rowClass = 'flex items-center gap-2 px-2 py-1.5 border border-border-light rounded-md bg-background';

const priorityClass =
  'shrink-0 w-4.5 h-4.5 rounded-full bg-background-subtle text-foreground-secondary text-[11px] leading-4.5 text-center';

const rowMainClass = 'flex flex-col gap-0.5 flex-1 min-w-0';

const rowNameClass = 'overflow-hidden text-[12px] leading-4 text-ellipsis whitespace-nowrap';

const rowMetaClass = 'text-[11px] leading-3.5 text-foreground-secondary';

const rowMetaWarnClass = 'text-warning';

const rowActionsClass = 'shrink-0 flex [&_.el-button]:h-5! [&_.el-button]:m-0! [&_.el-button]:px-1!';

const toolbarClass = 'flex items-center gap-2 [&_.el-select]:flex-1 [&_.el-select]:w-auto! [&_.el-select]:min-w-0';

const tokenButtonClass = 'flex items-center justify-between gap-2 [&_.el-button]:p-0!';

const tokenDialogClass = 'flex flex-col gap-2 editor-token-tabs';

/**
 * 页面级样式集三态配置：
 * - 跟随模块（undefined）
 * - 不使用（[]）
 * - 自定义（有序 string[]，越靠后优先级越高）
 *
 * 只写 `pageStore.styleSetIds`，实际 token 应用由画布/运行时的 ThemeProvider 负责。
 */
export default defineComponent({
  name: 'PageStyleSetConfig',
  props: {
    compact: { type: Boolean, default: false },
    showHeader: { type: Boolean, default: true },
  },
  setup(props) {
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

    const currentRows = computed(() => currentIds.value.map((id) => ({ id, styleSet: styleSetMap.value.get(id) })));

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

    const renderStyleSetRow = (row: { id: string; styleSet?: StyleSet }, index: number) => {
      const styleSetMode = row.styleSet ? readStyleSetMode(row.styleSet.tokens) : 'both';
      return (
        <div key={row.id} class={rowClass}>
          <span class={priorityClass}>{index + 1}</span>
          <div class={rowMainClass}>
            <span class={rowNameClass} title={row.styleSet?.name || row.id}>
              {row.styleSet?.name || row.id}
            </span>
            {row.styleSet ? (
              <span class={cn(rowMetaClass, styleSetMode !== 'both' && rowMetaWarnClass)}>
                {STYLE_SET_MODE_LABELS[styleSetMode]} ·{' '}
                {Object.keys(sanitizeStyleSetTokens(row.styleSet.tokens)).length} 项
              </span>
            ) : (
              <span class={cn(rowMetaClass, rowMetaWarnClass)}>样式集已失效</span>
            )}
          </div>
          <span class={rowActionsClass}>
            <Button
              size="small"
              text
              icon={ArrowUp}
              disabled={mode.value !== 'custom' || index === 0}
              onClick={() => moveStyleSet(index, -1)}
            />
            <Button
              size="small"
              text
              icon={ArrowDown}
              disabled={mode.value !== 'custom' || index === currentIds.value.length - 1}
              onClick={() => moveStyleSet(index, 1)}
            />
            <Button
              size="small"
              text
              type="danger"
              icon={Delete}
              disabled={mode.value !== 'custom'}
              onClick={() => removeStyleSet(row.id)}
            />
          </span>
        </div>
      );
    };

    return () => (
      <div class={rootClass}>
        {props.showHeader && (
          <div class="flex items-center gap-2 text-[13px] font-semibold">
            页面样式集
            <ElTag size="small" type="info">
              {currentRows.value.length}
            </ElTag>
          </div>
        )}
        <ElRadioGroup
          modelValue={mode.value}
          size={props.compact ? 'small' : 'default'}
          onChange={(value: string | number | boolean | undefined) =>
            handleModeChange(String(value) as PageStyleSetMode)
          }
        >
          <ElRadioButton value="inherit">跟随模块</ElRadioButton>
          <ElRadioButton value="none">不使用</ElRadioButton>
          <ElRadioButton value="custom">自定义</ElRadioButton>
        </ElRadioGroup>

        {mode.value === 'inherit' && (
          <div class={hintClass}>{loading.value ? '正在加载模块样式集…' : `当前跟随模块：${moduleSummary.value}`}</div>
        )}
        {mode.value === 'none' && <div class={hintClass}>本页不使用任何样式集，只保留明暗基础 token。</div>}

        {mode.value === 'custom' && <div class={listClass}>{currentRows.value.map(renderStyleSetRow)}</div>}

        {mode.value !== 'none' && availableStyleSets.value.length > 0 && (
          <div class={toolbarClass}>
            <ElSelect
              modelValue={pendingStyleSetId.value}
              size="small"
              placeholder={mode.value === 'inherit' ? '切换为自定义后可调整' : '选择样式集'}
              clearable
              disabled={mode.value !== 'custom'}
              onChange={(value: string) => (pendingStyleSetId.value = value || '')}
            >
              {availableStyleSets.value.map((styleSet) => (
                <ElOption key={styleSet.id} label={`${styleSet.name}（${styleSet.code}）`} value={styleSet.id} />
              ))}
            </ElSelect>
            <Button
              size="small"
              plain
              icon={Plus}
              disabled={mode.value !== 'custom' || !pendingStyleSetId.value}
              onClick={addStyleSet}
            >
              添加
            </Button>
          </div>
        )}

        {mode.value === 'custom' && (
          <div class={hintClass}>按从上到下的顺序叠加，越靠后优先级越高；元素级样式集优先级更高。</div>
        )}

        <div class={tokenButtonClass}>
          <Button size="small" text icon={DataLine} onClick={() => (tokenDialogVisible.value = true)}>
            查看生效 Token
          </Button>
          <span class={hintClass}>{Object.keys(resolvedTokens.value).length} 个核心 token</span>
        </div>

        <Dialog
          modelValue={tokenDialogVisible.value}
          onUpdate:modelValue={(value: boolean) => (tokenDialogVisible.value = value)}
          title="页面样式 Token（页面级）"
          width="760px"
          alignCenter
          destroyOnClose
          contentPadding="4px 10px 8px 0"
        >
          <div class={tokenDialogClass}>
            <div class={hintClass}>
              按当前明暗模式与页面样式集链解析，规则与画布 ThemeProvider 一致；元素级样式集不在此列。
            </div>
            <ElTabs
              modelValue={tokenTab.value}
              onUpdate:modelValue={(value: string | number) => (tokenTab.value = value === 'vars' ? 'vars' : 'tokens')}
            >
              <ElTabPane label={`核心 Token（${Object.keys(resolvedTokens.value).length}）`} name="tokens">
                <div class="h-[52vh]">
                  <JsonViewer value={resolvedTokens.value} height="100%" sort expandDepth={2} expandable={false} />
                </div>
              </ElTabPane>
              <ElTabPane label={`CSS 变量（${Object.keys(resolvedVars.value).length}）`} name="vars">
                <div class="h-[52vh]">
                  <JsonViewer value={resolvedVars.value} height="100%" sort expandDepth={2} expandable={false} />
                </div>
              </ElTabPane>
            </ElTabs>
          </div>
        </Dialog>
      </div>
    );
  },
});
