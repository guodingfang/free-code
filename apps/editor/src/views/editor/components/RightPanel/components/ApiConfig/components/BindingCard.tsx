import { defineComponent, type PropType } from 'vue';
import { ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import { Database } from '@free-code/icons';
import { cn } from '@/utils/cn';
import { Title, dotClass, mutedHintClass, subtleCardClass } from '../../common';
import type { ApiBindingApi } from '../composables/useApiBinding';
import { TONE_DOT, TONE_TEXT } from '../constants';
import { boundMetaClass, boundNameClass, stackClass, statusPillClass } from '../styles';

/** 数据源绑定：API / 字典统一选择器 + 已绑定对象的概要卡片 */
export default defineComponent({
  name: 'ApiConfigBindingCard',
  props: {
    binding: { type: Object as PropType<ApiBindingApi>, required: true },
  },
  setup(props) {
    return () => {
      const binding = props.binding;
      return (
        <>
          <Title label="数据源" />
          <div class={stackClass}>
            <ElSelect
              modelValue={binding.selectValue.value}
              onUpdate:modelValue={binding.onSelectSource}
              placeholder="选择数据接口或字典"
              clearable
              style={{ width: '100%' }}
            >
              {Object.keys(binding.apis.value).length > 0 ? (
                <ElOptionGroup label="数据接口">
                  {Object.entries(binding.apis.value).map(([id, api]) => (
                    <ElOption key={`api:${id}`} label={api.name || id} value={`api:${id}`} />
                  ))}
                </ElOptionGroup>
              ) : null}
              {binding.pageDicts.value.length > 0 ? (
                <ElOptionGroup label="字典">
                  {binding.pageDicts.value.map((dict) => (
                    <ElOption key={`dict:${dict.dictType}`} value={`dict:${dict.dictType}`} label={dict.dictTypeName} />
                  ))}
                </ElOptionGroup>
              ) : null}
            </ElSelect>

            {binding.sourceKind.value !== 'none' ? (
              <div class={subtleCardClass}>
                <Database size={14} strokeWidth={1.9} class="shrink-0 text-foreground-secondary" />
                <div class="flex flex-col min-w-0 flex-1 gap-1.5">
                  <span class={boundNameClass} title={binding.boundLabel.value}>
                    {binding.boundLabel.value}
                  </span>
                  <span class={boundMetaClass} title={binding.boundMeta.value}>
                    {binding.boundMeta.value}
                  </span>
                </div>
                {binding.status.value ? (
                  <span
                    class={cn(statusPillClass, TONE_TEXT[binding.status.value.tone])}
                    title={binding.status.value.label}
                  >
                    <span class={cn(dotClass, TONE_DOT[binding.status.value.tone])} />
                    {binding.status.value.label}
                  </span>
                ) : null}
              </div>
            ) : (
              <div class={mutedHintClass}>未绑定数据源时，组件只使用属性面板里的静态配置。</div>
            )}
          </div>
        </>
      );
    };
  },
});
