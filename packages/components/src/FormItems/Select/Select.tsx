import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { readPopperClass, useThemePopperClass } from '../../Abstract/useThemePopperClass';
import { ElFormItem, ElSelect } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: Function }>({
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
      const wrap = (config.props.formWrap ?? {}) as Record<string, any>;
      // options 从透传属性中摘出，避免作为未知属性落到 ElSelect 根节点
      const { options: staticOptions, ...rest } = wrap;
      // 选项来源：数据源注入的 data（resolveConfig 已执行转换管道，建议用「下拉选项 value/label」
      // 预设把数据投影为 { value, label }）优先，回退到配置里的静态 options，最后为空
      // ElSelect 原生支持 options 数组属性（el-select 2.14+），无需手动渲染 <ElOption> children
      const list = Array.isArray(config.props.data)
        ? config.props.data
        : Array.isArray(staticOptions)
          ? staticOptions
          : [];
      return (
        <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
          <ElSelect
            {...rest}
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
