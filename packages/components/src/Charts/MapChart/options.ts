import { readField } from '../../Scene/shared/fieldAccess';
import { resolveAnimationProps } from '../utils';

export interface MapOptionInput {
  configProps: Record<string, any>;
  mapName: string;
  rows: any[];
  rawRows?: any[];
  ready: boolean;
}

export interface MapPointFields {
  nameField: string;
  lngField: string;
  latField: string;
  typeField: string;
}

interface PointSeriesDef {
  name: string;
  matchValue: string;
  icon: string;
  width: number;
  height: number;
}

interface PointGroup {
  lng: number;
  lat: number;
  records: any[];
}

const toPositiveNumber = (value: unknown, fallback: number): number => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : fallback;
};

const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** 点位字段映射：未配置时回落到常见的经纬度 / 名称 / 分组字段 */
export function resolveMapPointFields(configProps: Record<string, any>): MapPointFields {
  return {
    nameField: String(configProps.pointNameField || '').trim() || 'name',
    lngField: String(configProps.pointLngField || '').trim() || 'longitude',
    latField: String(configProps.pointLatField || '').trim() || 'latitude',
    typeField: String(configProps.pointTypeField || '').trim() || 'type',
  };
}

function pointSeriesDefs(configProps: Record<string, any>): PointSeriesDef[] {
  const configured = Array.isArray(configProps.pointSeries)
    ? configProps.pointSeries.filter((item: any) => item && typeof item === 'object')
    : [];
  if (!configured.length) return [{ name: '点位', matchValue: '', icon: '', width: 12, height: 12 }];
  return configured.map((item: any, index: number) => ({
    name: String(item.name ?? `点位 ${index + 1}`),
    matchValue: item.matchValue === undefined || item.matchValue === null ? '' : String(item.matchValue),
    icon: String(item.icon || '').trim(),
    width: toPositiveNumber(item.symbolWidth, 28),
    height: toPositiveNumber(item.symbolHeight, 28),
  }));
}

/**
 * 点位散点系列：按经纬度聚合（同坐标合一个点，提示框逐条列出 records），
 * 按分组字段匹配系列；未配置系列时所有点画成圆点。
 */
export function buildMapPointSeries(configProps: Record<string, any>, rawRows: unknown): any[] {
  if (!Array.isArray(rawRows)) return [];
  const fields = resolveMapPointFields(configProps);
  const defs = pointSeriesDefs(configProps);
  const buckets: Array<Map<string, PointGroup>> = defs.map(() => new Map());

  rawRows.forEach((row: any) => {
    if (!row || typeof row !== 'object') return;
    const lng = Number(readField(row, fields.lngField));
    const lat = Number(readField(row, fields.latField));
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;
    const typeValue = readField(row, fields.typeField);
    let seriesIndex = defs.findIndex((def) => def.matchValue !== '' && def.matchValue === String(typeValue ?? ''));
    if (seriesIndex < 0) seriesIndex = defs.findIndex((def) => def.matchValue === '');
    if (seriesIndex < 0) return;
    const bucket = buckets[seriesIndex];
    const key = `${lng},${lat}`;
    const group = bucket.get(key);
    if (group) group.records.push(row);
    else bucket.set(key, { lng, lat, records: [row] });
  });

  const tooltipFields = Array.isArray(configProps.pointTooltipFields)
    ? configProps.pointTooltipFields.filter((field: any) => field && typeof field === 'object' && field.field)
    : [];
  const showTooltip = configProps.showTooltip !== false;
  const tooltipFormatter = (params: any): string => {
    const records: any[] = Array.isArray(params?.data?.records) ? params.data.records : [];
    if (!records.length) return '';
    return records
      .map((record) => {
        const lines = tooltipFields
          .map((field: any) => {
            const raw = readField(record, field.field);
            const suffix = field.suffix === undefined || field.suffix === null ? '' : String(field.suffix);
            const text = raw === undefined || raw === null || raw === '' ? '--' : `${raw}${suffix}`;
            const label = field.label ? `${escapeHtml(field.label)}：` : '';
            return `<div>${label}${escapeHtml(text)}</div>`;
          })
          .join('');
        return `<div style="margin-bottom:6px">${lines}</div>`;
      })
      .join('');
  };

  const series: any[] = [];
  defs.forEach((def, index) => {
    const data = Array.from(buckets[index].values()).map((group) => ({
      name: String(readField(group.records[0], fields.nameField) ?? ''),
      value: [group.lng, group.lat],
      records: group.records,
    }));
    if (!data.length) return;
    const seriesOption: Record<string, any> = {
      name: def.name,
      type: 'scatter',
      coordinateSystem: 'geo',
      geoIndex: 0,
      z: 10,
      symbol: def.icon ? `image://${def.icon}` : 'circle',
      symbolSize: [def.width, def.height],
      itemStyle: { color: 'var(--primary-color)' },
      data,
    };
    if (showTooltip && tooltipFields.length) {
      seriesOption.tooltip = { formatter: tooltipFormatter };
    }
    series.push(seriesOption);
  });
  return series;
}

export function buildMapOption({ configProps, mapName, rows, rawRows, ready }: MapOptionInput): Record<string, any> {
  if (!ready) return {};
  const title = String(configProps.title || '').trim();
  const data = Array.isArray(rows) ? rows : [];
  const showPoints = configProps.showPoints === true;
  const hasRegionData = data.length > 0;
  const pointSeries = showPoints ? buildMapPointSeries(configProps, rawRows) : [];
  const useGeoBase = showPoints && !hasRegionData;
  const layout = { top: title ? 44 : 12, bottom: 12, left: 12, right: 12 };
  const label = {
    show: configProps.showLabel !== false,
    color: 'var(--foreground-color)',
    fontSize: 12,
  };
  const itemStyle = {
    areaColor: 'var(--primary-color-disabled)',
    borderColor: 'var(--primary-color)',
    borderWidth: 1,
  };
  const emphasis = {
    label: { show: true, color: 'var(--primary-color-foreground)' },
    itemStyle: { areaColor: 'var(--primary-color)' },
  };

  const option: Record<string, any> = {
    ...resolveAnimationProps(configProps),
    tooltip: { trigger: 'item', show: configProps.showTooltip !== false },
    series: [],
  };

  if (useGeoBase) {
    option.geo = {
      map: mapName,
      roam: configProps.roam === true,
      selectedMode: false,
      label,
      itemStyle,
      emphasis,
      ...layout,
    };
  } else {
    option.series.push({
      name: title,
      type: 'map',
      map: mapName,
      ...layout,
      roam: configProps.roam === true,
      selectedMode: false,
      label,
      itemStyle,
      emphasis,
      data,
    });
    if (showPoints) {
      option.geo = {
        map: mapName,
        roam: false,
        silent: true,
        selectedMode: false,
        label: { show: false },
        itemStyle: { areaColor: 'transparent', borderColor: 'transparent' },
        emphasis: { disabled: true },
        select: { disabled: true },
        ...layout,
      };
    }
  }

  if (pointSeries.length) option.series.push(...pointSeries);

  if (!useGeoBase && option.series.length && configProps.showVisualMap !== false && data.length > 0) {
    option.visualMap = {
      type: 'continuous',
      seriesIndex: 0,
      left: 16,
      bottom: 16,
      text: ['高', '低'],
      calculable: false,
      itemWidth: 12,
      itemHeight: 90,
      textStyle: { color: 'var(--foreground-color-secondary)' },
      inRange: {
        color: ['var(--background-color-subtle)', 'var(--primary-color-disabled)', 'var(--primary-color)'],
      },
    };
  }
  if (title) {
    option.title = {
      text: title,
      left: 'center',
      top: 8,
      textStyle: { color: 'var(--foreground-color-emphasis)', fontSize: 14 },
    };
  }
  return option;
}
