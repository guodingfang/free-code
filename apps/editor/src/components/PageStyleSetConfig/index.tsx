import { defineComponent } from 'vue';
import { ElOption, ElRadioButton, ElRadioGroup, ElSelect, ElTag } from 'element-plus';
import { DataLine, Plus } from '@element-plus/icons-vue';
import { Button } from '@free-code/ui';
import StyleSetRow from './components/StyleSetRow';
import TokenDialog from './components/TokenDialog';
import { usePageStyleSets } from './composables/usePageStyleSets';
import type { PageStyleSetMode } from './constants';
import { hintClass, listClass, rootClass, tokenButtonClass, toolbarClass } from './styles';

/**
 * 页面级样式集三态配置（跟随模块 / 不使用 / 自定义），
 * 并展示当前解析出的页面级生效 Token。
 */
export default defineComponent({
  name: 'PageStyleSetConfig',
  props: {
    compact: { type: Boolean, default: false },
    showHeader: { type: Boolean, default: true },
  },
  setup(props) {
    const api = usePageStyleSets();

    return () => (
      <div class={rootClass}>
        {props.showHeader && (
          <div class="flex items-center gap-2 text-[13px] font-semibold">
            页面样式集
            <ElTag size="small" type="info">
              {api.currentRows.value.length}
            </ElTag>
          </div>
        )}
        <ElRadioGroup
          modelValue={api.mode.value}
          size={props.compact ? 'small' : 'default'}
          onChange={(value: string | number | boolean | undefined) =>
            api.handleModeChange(String(value) as PageStyleSetMode)
          }
        >
          <ElRadioButton value="inherit">跟随模块</ElRadioButton>
          <ElRadioButton value="none">不使用</ElRadioButton>
          <ElRadioButton value="custom">自定义</ElRadioButton>
        </ElRadioGroup>

        {api.mode.value === 'inherit' && (
          <div class={hintClass}>
            {api.loading.value ? '正在加载模块样式集…' : `当前跟随模块：${api.moduleSummary.value}`}
          </div>
        )}
        {api.mode.value === 'none' && <div class={hintClass}>本页不使用任何样式集，只保留明暗基础 token。</div>}

        {api.mode.value === 'custom' && (
          <div class={listClass}>
            {api.currentRows.value.map((row, index) => (
              <StyleSetRow key={row.id} api={api} row={row} index={index} />
            ))}
          </div>
        )}

        {api.mode.value !== 'none' && api.availableStyleSets.value.length > 0 && (
          <div class={toolbarClass}>
            <ElSelect
              modelValue={api.pendingStyleSetId.value}
              size="small"
              placeholder={api.mode.value === 'inherit' ? '切换为自定义后可调整' : '选择样式集'}
              clearable
              disabled={api.mode.value !== 'custom'}
              onChange={(value: string) => (api.pendingStyleSetId.value = value || '')}
            >
              {api.availableStyleSets.value.map((styleSet: any) => (
                <ElOption key={styleSet.id} label={`${styleSet.name}（${styleSet.code}）`} value={styleSet.id} />
              ))}
            </ElSelect>
            <Button
              size="small"
              plain
              icon={Plus}
              disabled={api.mode.value !== 'custom' || !api.pendingStyleSetId.value}
              onClick={api.addStyleSet}
            >
              添加
            </Button>
          </div>
        )}

        {api.mode.value === 'custom' && (
          <div class={hintClass}>按从上到下的顺序叠加，越靠后优先级越高；元素级样式集优先级更高。</div>
        )}

        <div class={tokenButtonClass}>
          <Button size="small" text icon={DataLine} onClick={() => (api.tokenDialogVisible.value = true)}>
            查看生效 Token
          </Button>
          <span class={hintClass}>{Object.keys(api.resolvedTokens.value).length} 个核心 token</span>
        </div>

        <TokenDialog api={api} />
      </div>
    );
  },
});
