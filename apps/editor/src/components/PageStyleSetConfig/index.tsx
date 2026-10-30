import { defineComponent } from 'vue';
import { ElOption, ElRadioButton, ElRadioGroup, ElSelect, ElTag } from 'element-plus';
import { DataLine } from '@element-plus/icons-vue';
import { Button } from '@free-code/ui';
import TokenDialog from './components/TokenDialog';
import { usePageStyleSets, type StyleSetSlot } from './composables/usePageStyleSets';
import type { PageStyleSetMode } from './constants';
import { fieldClass, fieldLabelClass, hintClass, hintWarnClass, rootClass, tokenButtonClass } from './styles';

/**
 * 页面级样式集三态配置（跟随模块 / 不使用 / 自定义）。
 *
 * 自定义是「按模式单选 + 替换」：浅色、深色各选一条，当前模式只应用对应那条，
 * 其余样式集完全不参与，没定义的 Token 回落到平台默认。
 */
export default defineComponent({
  name: 'PageStyleSetConfig',
  props: {
    compact: { type: Boolean, default: false },
    showHeader: { type: Boolean, default: true },
  },
  setup(props) {
    const api = usePageStyleSets();

    const renderSlot = (
      slot: StyleSetSlot,
      label: string,
      modelValue: string,
      options: typeof api.lightOptions.value,
    ) => (
      <div class={fieldClass}>
        <span class={fieldLabelClass}>{label}</span>
        <ElSelect
          modelValue={modelValue}
          size={props.compact ? 'small' : 'default'}
          placeholder="不使用（平台默认）"
          clearable
          onChange={(value: string | undefined) => api.setSlotStyleSetId(slot, value || '')}
        >
          {options.map((styleSet) => (
            <ElOption key={styleSet.id} label={`${styleSet.name}（${styleSet.code}）`} value={String(styleSet.id)} />
          ))}
        </ElSelect>
      </div>
    );

    return () => (
      <div class={rootClass}>
        {props.showHeader && (
          <div class="flex items-center gap-2 text-[13px] font-semibold">
            页面样式集
            <ElTag size="small" type="info">
              {api.selectedCount.value}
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
          <>
            {renderSlot('light', '浅色模式', api.lightStyleSetId.value, api.lightOptions.value)}
            {renderSlot('dark', '深色模式', api.darkStyleSetId.value, api.darkOptions.value)}
            <div class={hintClass}>
              选中的样式集整体替换其余样式集：当前模式只应用对应那一条，没定义的 Token 用平台默认值补齐。
            </div>
            <div class={hintClass}>
              {`${api.currentMode.value === 'dark' ? '深色' : '浅色'}下生效：${api.effectiveSummary.value}`}
            </div>
            <div class={hintClass}>
              {`主色 --primary-color：${api.primarySource.value.value || '—'} 来自 ${api.primarySource.value.name}`}
            </div>
            {api.selectionWarning.value ? <div class={hintWarnClass}>{api.selectionWarning.value}</div> : null}
          </>
        )}

        {api.mode.value !== 'none' && api.elementStyleSetNotice.value && (
          <div class={hintWarnClass}>{api.elementStyleSetNotice.value}</div>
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
