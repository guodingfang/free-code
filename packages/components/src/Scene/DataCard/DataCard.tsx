import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { css } from '@emotion/css';
import { get } from 'lodash-es';
import { BaseComponent } from '../../Abstract';

/**
 * 数据卡片：左侧图标 + 右侧「标签 / 数值」行。
 * 数据来源两种：
 * - 未绑数据源：使用面板配置的 dataList
 * - 绑定数据源（config.api）：从接口数据按 dataField 取数组，再用 labelField / valueField
 *   把每条记录映射成一行（对齐 TablePro / ChartPro 的「保留结构，API 填数」）
 */

const cardCss = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '30px',
  position: 'relative',
  boxSizing: 'border-box',
  borderRadius: '10px',
});

const iconCss = css({
  display: 'block',
  flex: '0 0 auto',
  objectFit: 'contain',
});

const contentCss = css({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
});

const itemCss = css({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '24px',
});

const labelCss = css({
  fontSize: '14px',
  fontWeight: 400,
  color: 'var(--el-text-color-regular)',
});

const valueCss = css({
  fontSize: '20px',
  fontWeight: 600,
  color: 'var(--el-text-color-primary)',
});

const emptyCss = css({
  fontSize: '14px',
  color: 'var(--el-text-color-secondary)',
});

const overlayCss: Record<string, string> = {
  position: 'absolute',
  inset: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  color: '#909399',
  background: 'rgba(255, 255, 255, 0.6)',
  borderRadius: '10px',
};

/** 按字段路径取值（支持 a.b / [0]）；无字段或取不到返回 undefined */
const readField = (source: any, field: string): any => (field ? get(source, field) : undefined);

/** 数值展示：0 / false 正常展示，仅空值回落 '--' */
const displayValue = (value: any): string | number =>
  value === undefined || value === null || value === '' ? '--' : value;

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);

    /** 是否绑定了数据源 */
    const boundToApi = computed(() => !!props.config?.api?.apiId);

    /** 接口数据体：dataField 支持路径，留空表示 data 本身即数据 */
    const apiData = computed(() => {
      const { data, dataField } = settings.value;
      return dataField ? get(data, dataField) : data;
    });

    const rows = computed<Array<{ label: any; value: any }>>(() => {
      if (!boundToApi.value) {
        return Array.isArray(settings.value.dataList) ? settings.value.dataList : [];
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
      const showIcon = currentSettings.showIcon !== false && !!currentSettings.icon;
      const loading = boundToApi.value && !!currentSettings.loading;
      const error = boundToApi.value ? currentSettings.error : undefined;

      return (
        <div ref={componentRef} class={cardCss} style={config?.style} data-id={id} data-type={type}>
          {showIcon ? (
            <img class={iconCss} src={currentSettings.icon} style={{ width: iconSize, height: iconSize }} alt="" />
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
