import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInput, ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import SearchIcon from '~icons/lucide/search';
import { Button } from '@free-code/ui';

export interface ListFilterOption {
  label: string;
  value: string | number;
}

export interface ListFilterOptionGroup {
  label: string;
  options: ListFilterOption[];
}

/** 一行筛选条件：input / select 覆盖了列表页目前所有查询维度 */
export interface ListFilterField {
  key: string;
  type?: 'input' | 'select';
  placeholder?: string;
  /** 控件宽度（px）；不传按 input 256 / select 160 */
  width?: number;
  options?: ListFilterOption[];
  /** 分组下拉，与 options 二选一（动作这类项多且按领域分组的字段用） */
  groups?: ListFilterOptionGroup[];
  multiple?: boolean;
  filterable?: boolean;
  /** 多选时只显示第一个已选项，其余收进 +N */
  collapseTags?: boolean;
  /** 选中即查询（默认等「查询」按钮） */
  searchOnChange?: boolean;
  /** select 远程搜索：输入时由调用方刷新 options（文档这类数据量大、不能全量拉取的下拉） */
  remote?: boolean;
  remoteMethod?: (keyword: string) => void;
}

/**
 * 列表页筛选条：字段由配置驱动，查询 / 重置固定在右端。
 * 不含内边距与分隔线，由外层工具条（ListPanel 的 toolbar 槽）负责。
 */
export default defineComponent({
  name: 'AdminListFilters',
  props: {
    model: { type: Object as PropType<object>, required: true },
    fields: { type: Array as PropType<ListFilterField[]>, required: true },
    loading: { type: Boolean, default: false },
    onSearch: { type: Function as PropType<() => void>, default: undefined },
    onReset: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props, { slots }) {
    const updateValue = (field: ListFilterField, value: any) => {
      (props.model as Record<string, any>)[field.key] = value;
      if (field.searchOnChange) props.onSearch?.();
    };

    return () => (
      <div class="flex flex-1 flex-wrap items-center gap-2.5">
        {props.fields.map((field) =>
          field.type === 'select' ? (
            <ElSelect
              key={field.key}
              modelValue={(props.model as Record<string, any>)[field.key]}
              style={{ width: `${field.width ?? 160}px` }}
              clearable
              placeholder={field.placeholder}
              multiple={field.multiple}
              filterable={field.filterable}
              remote={field.remote}
              remoteMethod={field.remoteMethod}
              collapseTags={field.collapseTags}
              collapseTagsTooltip={field.collapseTags}
              onUpdate:modelValue={(value: any) => updateValue(field, value)}
            >
              {(field.groups ?? []).map((group) => (
                <ElOptionGroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElOptionGroup>
              ))}
              {(field.options ?? []).map((option) => (
                <ElOption key={option.value} label={option.label} value={option.value} />
              ))}
            </ElSelect>
          ) : (
            <ElInput
              key={field.key}
              modelValue={(props.model as Record<string, any>)[field.key]}
              style={{ width: `${field.width ?? 256}px` }}
              clearable
              placeholder={field.placeholder}
              prefixIcon={SearchIcon}
              onUpdate:modelValue={(value: string) => updateValue(field, value)}
              onKeydown={(event: KeyboardEvent) => {
                if (event.key === 'Enter') props.onSearch?.();
              }}
            />
          ),
        )}
        <div class="flex-1" />
        {slots.extra?.()}
        <Button type="primary" loading={props.loading} onClick={props.onSearch}>
          查询
        </Button>
        <Button plain loading={props.loading} onClick={props.onReset}>
          重置
        </Button>
      </div>
    );
  },
});
