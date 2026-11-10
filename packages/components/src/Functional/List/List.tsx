import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { ElEmpty } from 'element-plus';
import { cx } from '@emotion/css';
import { BaseComponent } from '../../Abstract';
import { resolveListRows } from '../shared/recordRows';
import {
  borderedCss,
  contentCss,
  descriptionCss,
  emptyWrapCss,
  extraCss,
  headerCss,
  headerSplitCss,
  itemCss,
  itemLargeCss,
  itemSmallCss,
  itemSplitCss,
  listCss,
  titleCss,
  titleLargeCss,
  titleSmallCss,
} from './styles';

/** 空值不渲染对应行；0 与 false 正常展示 */
const displayText = (value: any): string =>
  value === undefined || value === null || value === '' ? '' : String(value);

/**
 * EP 无 List，自绘；未绑数据源用静态条目，绑定后按 dataField 取行、三字段映射。
 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);

    return () => {
      const { id, type, componentRef, config } = props;
      const current = settings.value;
      const rows = resolveListRows({
        bound: !!config?.api?.apiId,
        apiData: current.data,
        dataField: current.dataField,
        titleField: current.titleField,
        descriptionField: current.descriptionField,
        extraField: current.extraField,
        items: current.items,
      });
      const size = current.size === 'small' || current.size === 'large' ? current.size : '';
      const header = displayText(current.header);

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <div class={cx(listCss, current.bordered && borderedCss)}>
            {header ? <div class={cx(headerCss, rows.length > 0 && headerSplitCss)}>{header}</div> : null}
            {rows.length ? (
              rows.map((row, index) => (
                <div
                  key={index}
                  class={cx(
                    itemCss,
                    size === 'small' && itemSmallCss,
                    size === 'large' && itemLargeCss,
                    current.split !== false && itemSplitCss,
                  )}
                >
                  <div class={contentCss}>
                    {displayText(row.title) ? (
                      <div class={cx(titleCss, size === 'small' && titleSmallCss, size === 'large' && titleLargeCss)}>
                        {displayText(row.title)}
                      </div>
                    ) : null}
                    {displayText(row.description) ? (
                      <div class={descriptionCss}>{displayText(row.description)}</div>
                    ) : null}
                  </div>
                  {displayText(row.extra) ? <div class={extraCss}>{displayText(row.extra)}</div> : null}
                </div>
              ))
            ) : (
              <div class={emptyWrapCss}>
                <ElEmpty description={current.emptyText || '暂无数据'} imageSize={64} />
              </div>
            )}
          </div>
        </div>
      );
    };
  },
});
