import { computed, defineComponent, ref } from 'vue';
import type { ComponentType } from '@free-code/types';
import { cardCss, contentCss, emptyCss, itemCss, labelCss, overlayCss, valueCss } from './styles';
import { BaseComponent, useThemeMode, ValueIcon } from '../../Abstract';
import { readField } from '../shared/fieldAccess';

/**
 * 数据卡片：未绑数据源用 dataList，绑定后按 dataField + labelField / valueField 映射。
 */

/** 数值展示：0 / false 正常展示，仅空值回落 '--' */
const displayValue = (value: any): string | number =>
  value === undefined || value === null || value === '' ? '--' : value;

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);
    const rootRef = ref<HTMLElement | null>(null);
    const mode = useThemeMode(rootRef);

    /** 是否绑定了数据源 */
    const boundToApi = computed(() => !!props.config?.api?.apiId);

    /** 接口数据体：dataField 支持路径，留空表示 data 本身即数据 */
    const apiData = computed(() => {
      const { data, dataField } = settings.value;
      return dataField ? readField(data, dataField) : data;
    });

    const rows = computed<Array<{ label: any; value: any }>>(() => {
      if (!boundToApi.value) {
        // 静态条目按 visible === false 过滤（排序面板的隐藏）；接口数据行不受影响
        return Array.isArray(settings.value.dataList)
          ? settings.value.dataList.filter((item: any) => item?.visible !== false)
          : [];
      }
      const list = apiData.value;
      if (!Array.isArray(list)) return [];
      const labelField = (settings.value.labelField || 'label') as string;
      const valueField = (settings.value.valueField || 'value') as string;
      return list.map((record: any) => ({
        label: readField(record, labelField),
        value: readField(record, valueField),
      }));
    });

    return () => {
      const { id, type, componentRef, config } = props;
      const currentSettings = settings.value;
      const iconSize = currentSettings.iconSize || '98px';
      const darkIcon = String(currentSettings.darkIcon || '').trim();
      const activeIcon = mode.value === 'dark' && darkIcon ? darkIcon : currentSettings.icon;
      const showIcon = currentSettings.showIcon !== false && !!activeIcon;
      const loading = boundToApi.value && !!currentSettings.loading;
      const error = boundToApi.value ? currentSettings.error : undefined;

      return (
        <div
          ref={(element: any) => {
            rootRef.value = element instanceof HTMLElement ? element : null;
            if (typeof componentRef === 'function') componentRef(element);
          }}
          class={cardCss}
          style={config?.style}
          data-id={id}
          data-type={type}
        >
          {showIcon ? (
            <span style={{ display: 'inline-flex', flex: '0 0 auto', width: iconSize, height: iconSize }}>
              <ValueIcon value={String(activeIcon)} width={iconSize} height={iconSize} />
            </span>
          ) : null}
          <div class={contentCss}>
            {rows.value.length ? (
              rows.value.map((row, index) => (
                <div class={itemCss} key={index}>
                  <span class={labelCss}>{row.label ?? ''}</span>
                  <span class={valueCss}>{displayValue(row.value)}</span>
                </div>
              ))
            ) : (
              <span class={emptyCss}>{currentSettings.emptyText || '暂无数据'}</span>
            )}
          </div>
          {loading ? (
            <div style={overlayCss}>
              <span>数据加载中…</span>
            </div>
          ) : null}
          {error ? (
            <div style={overlayCss}>
              <span style={{ color: '#f56c6c' }}>数据加载失败：{error?.message || String(error)}</span>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
