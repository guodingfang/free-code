import { describe, expect, it } from 'vitest';
import { DEFAULT_MAP_URL, mapNameForUrl } from '../../packages/components/src/Charts/MapChart/mapData';
import { buildMapOption, resolveMapPointFields } from '../../packages/components/src/Charts/MapChart/options';

describe('mapNameForUrl', () => {
  it('defaults to the Shaanxi city-level map', () => {
    expect(DEFAULT_MAP_URL).toBe('https://geo.datav.aliyun.com/areas_v3/bound/610000_full.json');
  });

  it('uses a stable name per URL', () => {
    const name = mapNameForUrl(DEFAULT_MAP_URL);
    expect(name).toBe(mapNameForUrl(DEFAULT_MAP_URL));
    expect(name.startsWith('free-code-map-')).toBe(true);
  });

  it('keeps different regions apart', () => {
    expect(mapNameForUrl('https://example.com/610000.json')).not.toBe(
      mapNameForUrl('https://example.com/610000_full.json'),
    );
  });
});

describe('buildMapOption', () => {
  const baseProps = {
    title: '',
    showTooltip: true,
    showLabel: true,
    showVisualMap: true,
    roam: false,
    animation: true,
  };

  it('returns no option before the map is registered', () => {
    expect(buildMapOption({ configProps: baseProps, mapName: 'map-x', rows: [], ready: false })).toEqual({});
  });

  it('renders region data with a visual map only when values exist', () => {
    const rows = [{ name: '西安市', value: 40 }];
    const option = buildMapOption({ configProps: baseProps, mapName: 'map-x', rows, ready: true });
    expect(option.series[0]).toMatchObject({ type: 'map', map: 'map-x', data: rows });
    expect(option.visualMap).toMatchObject({ seriesIndex: 0, type: 'continuous' });

    const withoutValues = buildMapOption({ configProps: baseProps, mapName: 'map-x', rows: [], ready: true });
    expect(withoutValues.visualMap).toBeUndefined();
  });

  it('respects the visual map switch and the region label switch', () => {
    const option = buildMapOption({
      configProps: { ...baseProps, showVisualMap: false, showLabel: false, showTooltip: false, roam: true },
      mapName: 'map-x',
      rows: [{ name: '西安市', value: 40 }],
      ready: true,
    });
    expect(option.visualMap).toBeUndefined();
    expect(option.tooltip.show).toBe(false);
    expect(option.series[0].label.show).toBe(false);
    expect(option.series[0].roam).toBe(true);
  });

  it('leaves room for the title when one is configured', () => {
    const option = buildMapOption({
      configProps: { ...baseProps, title: '陕西省新能源分布' },
      mapName: 'map-x',
      rows: [],
      ready: true,
    });
    expect(option.title).toMatchObject({ text: '陕西省新能源分布' });
    expect(option.series[0].top).toBe(44);
  });
});

describe('buildMapOption 点位', () => {
  const baseProps = {
    title: '',
    showTooltip: true,
    showLabel: true,
    showVisualMap: true,
    roam: false,
    animation: true,
  };
  const rawRows = [
    {
      stationName: '岩渠光伏电站',
      longitude: '110.235576',
      latitude: '39.378019',
      type: 5,
      capacity: '150.00',
      nodeName: '35kV',
    },
    {
      stationName: '泽渠光伏电站',
      longitude: '110.235576',
      latitude: '39.378019',
      type: 5,
      capacity: '320.00',
      nodeName: '35kV',
    },
    { stationName: '风电A', longitude: '110.5', latitude: '39.5', type: 4, capacity: '100.00', nodeName: '110kV' },
    { stationName: '经纬度缺失', type: 5 },
  ];
  const pointProps = {
    ...baseProps,
    showPoints: true,
    pointNameField: 'stationName',
    pointTypeField: 'type',
    pointSeries: [
      { name: '风电场', matchValue: '4', icon: '/api/materials/asset?key=wind', symbolWidth: 28, symbolHeight: 36 },
      { name: '光伏电站', matchValue: '5', icon: '/api/materials/asset?key=pv', symbolWidth: 28, symbolHeight: 23 },
    ],
    pointTooltipFields: [
      { label: '交易单元名称', field: 'stationName' },
      { label: '装机容量', field: 'capacity', suffix: ' MW' },
    ],
  };

  it('字段映射回落到经纬度 / 名称 / 分组字段', () => {
    expect(resolveMapPointFields(baseProps)).toEqual({
      nameField: 'name',
      lngField: 'longitude',
      latField: 'latitude',
      typeField: 'type',
    });
    expect(resolveMapPointFields({ pointNameField: ' station ', pointLngField: 'lng' })).toMatchObject({
      nameField: 'station',
      lngField: 'lng',
    });
  });

  it('只有点位时用 geo 底图，按分组拆系列并聚合同坐标的点', () => {
    const option = buildMapOption({ configProps: pointProps, mapName: 'map-x', rows: [], rawRows, ready: true });
    expect(option.geo).toMatchObject({
      map: 'map-x',
      itemStyle: { areaColor: 'var(--primary-color-disabled)' },
    });
    expect(option.visualMap).toBeUndefined();
    expect(option.series).toHaveLength(2);
    expect(option.series[0]).toMatchObject({
      name: '风电场',
      type: 'scatter',
      coordinateSystem: 'geo',
      symbol: 'image:///api/materials/asset?key=wind',
      symbolSize: [28, 36],
    });
    expect(option.series[0].data).toHaveLength(1);
    expect(option.series[0].data[0]).toMatchObject({ name: '风电A', value: [110.5, 39.5] });
    expect(option.series[1].data).toHaveLength(1);
    expect(option.series[1].data[0].records).toHaveLength(2);
    expect(option.series[1].symbolSize).toEqual([28, 23]);
  });

  it('点位提示框按字段列出同坐标的所有点，并带后缀', () => {
    const option = buildMapOption({ configProps: pointProps, mapName: 'map-x', rows: [], rawRows, ready: true });
    const formatter = option.series[1].tooltip.formatter;
    const html = formatter({ data: option.series[1].data[0] });
    expect(html).toContain('交易单元名称：岩渠光伏电站');
    expect(html).toContain('装机容量：150.00 MW');
    expect(html).toContain('交易单元名称：泽渠光伏电站');
  });

  it('未配置点位系列时所有点画成一个圆点系列；无点数据时不生成系列', () => {
    const option = buildMapOption({
      configProps: { ...baseProps, showPoints: true },
      mapName: 'map-x',
      rows: [],
      rawRows: [{ name: 'A', longitude: 110, latitude: 39 }],
      ready: true,
    });
    expect(option.series).toHaveLength(1);
    expect(option.series[0]).toMatchObject({ type: 'scatter', symbol: 'circle', symbolSize: [12, 12] });
    const empty = buildMapOption({
      configProps: { ...baseProps, showPoints: true },
      mapName: 'map-x',
      rows: [],
      rawRows: [],
      ready: true,
    });
    expect(empty.series).toHaveLength(0);
  });

  it('区域数据与点位同时存在时保留地图系列和视觉映射，并用透明 geo 承载坐标', () => {
    const rows = [{ name: '西安市', value: 40 }];
    const option = buildMapOption({
      configProps: pointProps,
      mapName: 'map-x',
      rows,
      rawRows,
      ready: true,
    });
    expect(option.series[0]).toMatchObject({ type: 'map', data: rows });
    expect(option.geo).toMatchObject({ silent: true, itemStyle: { areaColor: 'transparent' } });
    expect(option.visualMap).toMatchObject({ seriesIndex: 0 });
    expect(option.series[1].type).toBe('scatter');
  });
});
