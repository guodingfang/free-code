import { computed, defineComponent, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { readPopperClass, useThemePopperClass } from '../../Abstract/useThemePopperClass';
import { ElFormItem, ElOption, ElSelect } from 'element-plus';
import SelectHeader from './SelectHeader';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: {
    ...BaseComponent.props,
    onChange: Function,
  },
  setup(props) {
    const props_ = props;
    const model = useFieldValue(() => props.config);
    // 下拉面板 teleport 到 body，需要带上主题作用域 class 才能拿到样式集的变量
    const popperClass = useThemePopperClass(() => readPopperClass(props.config?.props?.formWrap));
    /** 选项来源：data 优先（数据源投影成 { value, label }），回退静态 options */
    const baseOptions = computed<any[]>(() => {
      const props = (props_?.config?.props ?? {}) as Record<string, any>;
      const { data, options, formWrap } = props;
      if (Array.isArray(data)) return data;
      if (Array.isArray(options)) return options;
      if (Array.isArray(formWrap?.options)) return formWrap.options;
      return [];
    });
    /** 全选表头里的下拉内搜索：只过滤下拉选项，不改已选值 */
    const keyword = ref('');
    const displayOptions = computed(() => {
      const kw = keyword.value.trim().toLowerCase();
      const list = baseOptions.value;
      if (!kw) return list;
      return list.filter((option: any) =>
        String(option?.label ?? '')
          .toLowerCase()
          .includes(kw),
      );
    });
    return () => {
      const { id, type, config } = props;
      const { formItem, formWrap, data, options: topOptions, error, ...topRest } = config.props || {};
      // options / maxCollapseTags 从透传属性中摘出：前者换成数据源优先的列表，后者换算成折叠配置
      const { options: wrapOptions, maxCollapseTags, ...wrapRest } = (formWrap ?? {}) as Record<string, any>;
      // 选项来源：data 优先（建议用预设投影成 { value, label }），回退静态 options；ElSelect 原生支持 options。
      const list = displayOptions.value;
      // 多选时最多展示几个已选项：留空、0 或非正数表示全部展示（不折叠）
      const maxTags = Number(maxCollapseTags);
      const collapseTags = !!wrapRest.multiple && Number.isFinite(maxTags) && maxTags > 0;

      // 全选表头：只对多选有意义（单选没有「全选」概念）
      const withSelectAll = Boolean(topRest.selectAll) && !!wrapRest.multiple;
      const selectAllLabel = String(topRest.selectAllLabel ?? '全选');
      const selectAllSearchable = topRest.selectAllSearchable !== false;

      const allValues = list.map((option: any) => option?.value);
      const selectedValues = Array.isArray(model.value) ? model.value : [];
      const handleToggleAll = (checked: boolean) => {
        model.value = checked ? [...allValues] : [];
      };

      const common = {
        ...wrapRest,
        ...(withSelectAll ? {} : topRest),
        collapseTags,
        collapseTagsTooltip: collapseTags,
        maxCollapseTags: collapseTags ? Math.floor(maxTags) : undefined,
        popperClass: popperClass(),
        modelValue: model.value,
        'onUpdate:modelValue': (value: any) => (model.value = value),
        onChange: (value: any) => props.onChange?.(value),
      };

      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          {withSelectAll ? (
            <ElSelect
              {...common}
              v-slots={{
                // 用 ElOption 子节点渲染，才能同时挂 `header` 插槽（options prop 模式下 header 不被渲染）
                default: () =>
                  displayOptions.value.map((option: any) => (
                    <ElOption
                      key={String(option?.value)}
                      label={option?.label}
                      value={option?.value}
                      disabled={option?.disabled}
                    />
                  )),
                header: () => (
                  <SelectHeader
                    modelValue={selectedValues}
                    values={allValues}
                    label={selectAllLabel}
                    searchable={selectAllSearchable}
                    onFilter={(kw: string) => (keyword.value = kw)}
                    onToggleAll={handleToggleAll}
                  />
                ),
              }}
            />
          ) : (
            <ElSelect {...common} options={list} />
          )}
        </ElFormItem>
      );
    };
  },
});
