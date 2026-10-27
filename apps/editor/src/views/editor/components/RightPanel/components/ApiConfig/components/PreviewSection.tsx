import { defineComponent, type PropType } from 'vue';
import { Title } from '../../common';
import type { ApiBindingApi } from '../composables/useApiBinding';
import { summarize } from '../utils';
import { stackClass } from '../styles';
import JsonPanel from './JsonPanel';

/** 数据预览：处理后的数据（未绑定/无数据时不渲染） */
export default defineComponent({
  name: 'ApiConfigPreviewSection',
  props: {
    binding: { type: Object as PropType<ApiBindingApi>, required: true },
  },
  setup(props) {
    return () => {
      const binding = props.binding;
      if (binding.renderedData.value === null) return null;

      const previewMeta = summarize(binding.renderedData.value);
      const rawMeta = summarize(binding.rawData.value);

      return (
        <>
          <Title label="数据预览" />
          <div class={stackClass}>
            <JsonPanel
              title="预览数据"
              meta={`${previewMeta}${
                binding.sourceKind.value === 'dict'
                  ? ' · 字典项 → label/value'
                  : binding.transforms.value.length
                    ? ` · 已应用 ${binding.transforms.value.length} 条转换`
                    : ''
              }`}
              value={binding.renderedData.value}
            />
            {binding.sourceKind.value === 'api' && binding.hasApiState.value ? (
              <JsonPanel title="原始数据" meta={rawMeta} value={binding.rawData.value} defaultOpen={false} />
            ) : null}
          </div>
        </>
      );
    };
  },
});
