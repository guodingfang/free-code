import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import ChartApiOverlay from '../../Charts/ChartApiOverlay';
import { resolveApiOverlay } from '../../Charts/utils';
import { extractListStrict } from '../shared/apiData';
import { readField, readFieldText } from '../shared/fieldAccess';
import {
  buildMatrixGroups,
  parseMatrixRows,
  resolveMatrixIcon,
  resolveRotateAngle,
  resolveScaleCellStyle,
  type MatrixColumn,
  type MatrixRowDef,
} from './logic';
import { cellCss, containerCss, gridCss, labelCellCss, labelColumnCss, rootCss, scrollCss } from './styles';

/**
 * 矩阵表：行 = 指标，列 = 时间点，逐格按配置着色 / 出图标。
 * 天气详情（8 个要素 × 168 小时）就是这种形态，普通表格放不下逐格配色与风向旋转。
 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);
    const apiState = computed(() => resolveApiOverlay(props.config));
    const rowDefs = computed(() => parseMatrixRows(settings.value.rowsJson ?? settings.value.rows));

    const columns = computed<MatrixColumn[]>(() => {
      const current = settings.value;
      const list = extractListStrict(current.data, current.dataField || undefined) ?? [];
      const groupField = String(current.xGroupField || '').trim();
      const labelField = String(current.xLabelField || current.xField || '').trim();
      return list.map((record, index) => ({
        key: index,
        group: groupField ? readFieldText(record, groupField) : '',
        label: (labelField ? readFieldText(record, labelField) : '') || String(index + 1),
        record,
      }));
    });

    const groups = computed(() => {
      if (!columns.value.length) return [];
      const hasGroupField = !!String(settings.value.xGroupField || '').trim();
      if (!hasGroupField) return [{ label: '', count: columns.value.length }];
      return buildMatrixGroups(columns.value.map((column) => column.group));
    });

    const cellWidth = computed(() => {
      const value = Number(settings.value.cellWidth);
      return Number.isFinite(value) && value > 0 ? value : 45;
    });
    const cellHeight = computed(() => {
      const value = Number(settings.value.cellHeight);
      return Number.isFinite(value) && value > 0 ? value : 32;
    });
    const headerHeight = computed(() => {
      const value = Number(settings.value.headerHeight);
      return Number.isFinite(value) && value > 0 ? value : 16;
    });
    const labelWidth = computed(() => {
      const raw = settings.value.labelWidth;
      if (typeof raw === 'number' && raw > 0) return `${raw}px`;
      return String(raw || '70px');
    });

    const renderCell = (rowDef: MatrixRowDef, column: MatrixColumn, index: number) => {
      const rawValue = readField(column.record, rowDef.field);
      const kind = rowDef.type || 'value';
      const baseStyle = resolveScaleCellStyle(rowDef, rawValue);
      if (kind === 'icon') {
        const icon = resolveMatrixIcon(rowDef, rawValue);
        return (
          <div key={index} class={cellCss} style={{ height: `${cellHeight.value}px`, ...baseStyle }}>
            {icon ? (
              <img
                src={icon.icon}
                alt={icon.title}
                title={icon.title}
                style={{ width: `${icon.width}px`, height: `${icon.height}px`, objectFit: 'contain' }}
              />
            ) : rawValue === undefined || rawValue === null ? null : (
              <span>{String(rawValue)}</span>
            )}
          </div>
        );
      }
      if (kind === 'rotate') {
        const icon = String(rowDef.icon || '').trim();
        const size = Number(rowDef.iconSize) > 0 ? Number(rowDef.iconSize) : 20;
        const angle = resolveRotateAngle(rowDef, rawValue);
        return (
          <div key={index} class={cellCss} style={{ height: `${cellHeight.value}px`, ...baseStyle }}>
            {icon ? (
              <span
                style={{
                  display: 'inline-block',
                  width: `${size}px`,
                  height: `${size}px`,
                  transform: `rotate(${angle}deg)`,
                  backgroundColor: rowDef.mask ? rowDef.color || 'currentColor' : undefined,
                  WebkitMaskImage: rowDef.mask ? `url("${icon}")` : undefined,
                  maskImage: rowDef.mask ? `url("${icon}")` : undefined,
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                  WebkitMaskSize: 'contain',
                  maskSize: 'contain',
                  WebkitMaskPosition: 'center',
                  maskPosition: 'center',
                }}
              >
                {rowDef.mask ? null : (
                  <img
                    src={icon}
                    alt=""
                    style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                )}
              </span>
            ) : null}
          </div>
        );
      }
      return (
        <div key={index} class={cellCss} style={{ height: `${cellHeight.value}px`, ...baseStyle }}>
          {rawValue === undefined || rawValue === null ? '' : String(rawValue)}
        </div>
      );
    };

    return () => {
      const { id, type, componentRef, config } = props;
      const cols = columns.value;
      const rows = rowDefs.value;
      const headerRowHeight = `${headerHeight.value}px`;
      const rowHeight = `${cellHeight.value}px`;
      const template = `repeat(${Math.max(cols.length, 1)}, minmax(${cellWidth.value}px, 1fr))`;
      return (
        <div ref={componentRef} style={config?.style} class={rootCss} data-id={id} data-type={type}>
          {cols.length ? (
            <div class={containerCss}>
              <div class={labelColumnCss} style={{ width: labelWidth.value }}>
                <div style={{ height: `${headerHeight.value * 2}px` }} />
                {rows.map((row, index) => (
                  <div
                    key={index}
                    class={labelCellCss}
                    style={{ height: rowHeight, lineHeight: rowHeight }}
                    title={[row.label || row.field, row.unit].filter(Boolean).join(' ')}
                  >
                    {[row.label || row.field, row.unit].filter(Boolean).join(' ')}
                  </div>
                ))}
              </div>
              <div class={scrollCss}>
                <div style={{ width: '100%', minWidth: `${cols.length * cellWidth.value}px` }}>
                  <div class={gridCss} style={{ gridTemplateColumns: template, height: headerRowHeight }}>
                    {groups.value.map((group, index) => (
                      <div
                        key={index}
                        style={{ gridColumn: `span ${group.count}`, height: headerRowHeight, overflow: 'hidden' }}
                      >
                        <span
                          style={{
                            display: 'inline-block',
                            width: `${cellWidth.value}px`,
                            textAlign: 'center',
                            fontSize: '12px',
                            lineHeight: headerRowHeight,
                          }}
                        >
                          {group.label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div class={gridCss} style={{ gridTemplateColumns: template, height: headerRowHeight }}>
                    {cols.map((column) => (
                      <div
                        key={column.key}
                        style={{
                          height: headerRowHeight,
                          lineHeight: headerRowHeight,
                          fontSize: '12px',
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                        }}
                      >
                        {column.label}
                      </div>
                    ))}
                  </div>
                  {rows.map((row, rowIndex) => (
                    <div key={rowIndex} class={gridCss} style={{ gridTemplateColumns: template, height: rowHeight }}>
                      {cols.map((column, columnIndex) => renderCell(row, column, columnIndex))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
          <ChartApiOverlay
            state={apiState.value}
            empty={!cols.length}
            emptyText={String(settings.value.emptyText || '暂无数据')}
            loadingText="数据加载中…"
          />
        </div>
      );
    };
  },
});
