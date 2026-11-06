import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { readPopperClass, useThemePopperClass } from '../../Abstract/useThemePopperClass';
import { ElFormItem, ElSelect } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: {
    ...BaseComponent.props,
    onChange: Function,
  },
  setup(props) {
    const model = useFieldValue(() => props.config);
    // 下拉面板 teleport 到 body，需要带上主题作用域 class 才能拿到样式集的变量
    const popperClass = useThemePopperClass(() => readPopperClass(props.config?.props?.formWrap));
    return () => {
      const { id, type, config } = props;
      const { formItem, formWrap, data, options: topOptions, error, ...topRest } = config.props || {};
      // options / maxCollapseTags 从透传属性中摘出：前者换成数据源优先的列表，后者换算成折叠配置
      const { options: wrapOptions, maxCollapseTags, ...wrapRest } = (formWrap ?? {}) as Record<string, any>;
      // 选项来源：数据源注入的 data（resolveConfig 已执行转换管道，建议用「下拉选项 value/label」
      // 预设把数据投影为 { value, label }）优先，回退到面板编辑的静态 options，
      // 再兼容存量页面写在 formWrap 里的 options
      // ElSelect 原生支持 options 数组属性（el-select 2.14+），无需手动渲染 <ElOption> children
      const list = Array.isArray(data)
        ? data
        : Array.isArray(topOptions)
          ? topOptions
          : Array.isArray(wrapOptions)
            ? wrapOptions
            : [];
      // 多选时最多展示几个已选项：留空、0 或非正数表示全部展示（不折叠）
      const maxTags = Number(maxCollapseTags);
      const collapseTags = !!wrapRest.multiple && Number.isFinite(maxTags) && maxTags > 0;
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElSelect
            {...wrapRest}
            {...topRest}
            collapseTags={collapseTags}
            collapseTagsTooltip={collapseTags}
            maxCollapseTags={collapseTags ? Math.floor(maxTags) : undefined}
            options={list}
            popperClass={popperClass()}
            v-model={model.value}
            onChange={(value: any) => props.onChange?.(value)}
          />
        </ElFormItem>
      );
    };
  },
});
