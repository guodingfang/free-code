import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElRadioButton, ElRadioGroup } from 'element-plus';
import type { KnowledgeSearchMode } from '@/api';
import { ListFilters, type ListFilterOption } from '@/components/list';
import { CHUNK_TYPE_OPTIONS, DOC_TYPE_OPTIONS, SEARCH_SENSITIVITY_OPTIONS } from '../../constants';
import type { SearchFormState } from '../constants';

/** 检索筛选条：条件写回父级 reactive 表单，模式切换与降级提示放在查询按钮前 */
export default defineComponent({
  name: 'KnowledgeSearchFilters',
  props: {
    form: { type: Object as PropType<SearchFormState>, required: true },
    moduleOptions: { type: Array as PropType<ListFilterOption[]>, default: () => [] },
    loading: { type: Boolean, default: false },
    hybridUnavailable: { type: Boolean, default: false },
  },
  emits: ['search', 'reset'],
  setup(props, { emit }) {
    return () => (
      <ListFilters
        model={props.form}
        fields={[
          { key: 'query', placeholder: '输入自然语言问题或关键词', width: 320 },
          {
            key: 'moduleId',
            type: 'select',
            placeholder: '全部模块',
            width: 150,
            filterable: true,
            options: props.moduleOptions,
          },
          { key: 'docType', type: 'select', placeholder: '全部类型', width: 130, options: DOC_TYPE_OPTIONS },
          {
            key: 'sensitivity',
            type: 'select',
            placeholder: '不限密级',
            width: 180,
            multiple: true,
            collapseTags: true,
            options: SEARCH_SENSITIVITY_OPTIONS,
          },
          {
            key: 'chunkTypes',
            type: 'select',
            placeholder: '不限切块',
            width: 200,
            multiple: true,
            collapseTags: true,
            options: CHUNK_TYPE_OPTIONS,
          },
        ]}
        loading={props.loading}
        onSearch={() => emit('search')}
        onReset={() => emit('reset')}
        v-slots={{
          extra: () => (
            <div class="flex items-center gap-2">
              <span class="text-[12px] text-foreground-secondary">检索模式</span>
              <ElRadioGroup
                modelValue={props.form.mode}
                size="small"
                onUpdate:modelValue={(value: string | number | boolean) => {
                  props.form.mode = value as KnowledgeSearchMode;
                }}
              >
                <ElRadioButton value="hybrid" disabled={props.hybridUnavailable}>
                  混合
                </ElRadioButton>
                <ElRadioButton value="keyword">关键词</ElRadioButton>
              </ElRadioGroup>
              {props.hybridUnavailable ? (
                <span class="text-[11px] text-warning">未配置向量化，混合会退回关键词</span>
              ) : null}
            </div>
          ),
        }}
      />
    );
  },
});
