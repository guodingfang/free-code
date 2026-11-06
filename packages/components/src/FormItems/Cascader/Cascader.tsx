import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { readPopperClass, useThemePopperClass } from '../../Abstract/useThemePopperClass';
import { ElCascader, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    // 级联面板 teleport 到 body，需要带上主题作用域 class 才能拿到样式集的变量
    const popperClass = useThemePopperClass(() => readPopperClass(props.config?.props));
    return () => {
      const { id, type, config } = props;
      // data 是数据面板注入的原始列表，options 单独传给 ElCascader，都不能跟着 {...rest} 落到 DOM 上；
      // multiple / expandTrigger 属于 ElCascader 的 props 对象（CascaderProps），平铺传是无效属性
      const {
        formItem,
        options: staticOptions,
        data,
        multiple,
        expandTrigger,
        maxCollapseTags,
        props: rawCascaderProps,
        ...rest
      } = config.props || {};
      // 选项来源与 Select 一致：数据面板注入的 data（resolveConfig 已执行转换管道）优先，
      // 回退到配置里的静态 options，最后为空；级联数据需要带 children 的树形结构
      const options = Array.isArray(data) ? data : Array.isArray(staticOptions) ? staticOptions : [];
      const cascaderProps = {
        ...(rawCascaderProps as Record<string, any>),
        multiple: !!multiple,
        expandTrigger: expandTrigger || 'click',
      };
      // 多选时最多展示几个已选项：留空、0 或非正数表示全部展示（不折叠）
      const maxTags = Number(maxCollapseTags);
      const collapseTags = !!multiple && Number.isFinite(maxTags) && maxTags > 0;
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          <ElCascader
            {...rest}
            // .el-cascader 是 inline-block 且没有宽度（.el-select 自带 100%），不补这行外层设多宽它都不变
            style={{ width: '100%' }}
            props={cascaderProps}
            collapseTags={collapseTags}
            collapseTagsTooltip={collapseTags}
            maxCollapseTags={collapseTags ? Math.floor(maxTags) : undefined}
            options={options}
            popperClass={popperClass()}
            v-model={model.value}
            onChange={(value: any) => props.onChange?.(value)}
          />
        </ElFormItem>
      );
    };
  },
});
