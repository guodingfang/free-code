import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { ElDescriptions, ElDescriptionsItem } from 'element-plus';
import { BaseComponent } from '../../Abstract';
import { pickBoundRows, resolveDescriptionItems } from '../shared/recordRows';

/** 尺寸留空即默认尺寸，避免把空串透传给 EP */
const resolveSize = (size: any): 'small' | 'large' | undefined =>
  size === 'small' || size === 'large' ? size : undefined;

/** 空值统一显示为空串，避免未配置时满屏 '--'；接口字段缺失留给使用者自己判断 */
const displayValue = (value: any): string => (value === undefined || value === null ? '' : String(value));

/**
 * 描述列表：条目来自面板配置，绑定数据源时按条目里的 field 从首行数据取值；
 * 没配条目则直接用首行的标量字段成项。
 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);

    return () => {
      const { id, type, componentRef, config } = props;
      const current = settings.value;
      const rows = pickBoundRows(!!config?.api?.apiId, current.data, current.dataField);
      const items = resolveDescriptionItems(current.items, rows[0]);
      const column = Number(current.column);

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElDescriptions
            title={current.title || undefined}
            extra={current.extra || undefined}
            border={!!current.border}
            column={Number.isFinite(column) && column > 0 ? column : 3}
            direction={current.direction === 'vertical' ? 'vertical' : 'horizontal'}
            size={resolveSize(current.size)}
            labelWidth={current.labelWidth || undefined}
          >
            {items.map((item, index) => (
              <ElDescriptionsItem key={index} label={item.label} span={item.span}>
                {displayValue(item.value)}
              </ElDescriptionsItem>
            ))}
          </ElDescriptions>
        </div>
      );
    };
  },
});
