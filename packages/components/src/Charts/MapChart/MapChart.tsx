import { computed, defineComponent, onBeforeUnmount, ref, watch } from 'vue';
import type { ComponentType } from '@free-code/types';
import { useECharts } from '@free-code/plugins/echarts';
import { BaseComponent } from '../../Abstract';
import { extractListLoose } from '../../Scene/shared/apiData';
import { isDataEmpty, mapRegionRows, parseData, resolveApiOverlay } from '../utils';
import ChartApiOverlay from '../ChartApiOverlay';
import { resolveChartRootStyle } from '../chartStyle';
import { DEFAULT_MAP_URL, mapNameForUrl } from './mapData';
import { isMapLoaded, loadMapGeoJson } from './mapRegistry';
import { buildMapOption } from './options';

const LOAD_DEBOUNCE_MS = 250;

export default defineComponent<ComponentType & { componentRef: any; onClick?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onClick: Function },
  setup(props) {
    const configProps = computed(() => props.config?.props || {});
    const configuredUrl = computed(() => String(configProps.value.mapUrl || DEFAULT_MAP_URL).trim());
    const activeMapName = ref('');
    const mapLoading = ref(false);
    const mapError = ref<Error | null>(null);

    let loadTimer: ReturnType<typeof setTimeout> | undefined;
    let loadVersion = 0;

    watch(
      configuredUrl,
      (url) => {
        clearTimeout(loadTimer);
        const version = ++loadVersion;
        mapError.value = null;
        if (!url) {
          mapLoading.value = false;
          activeMapName.value = '';
          mapError.value = new Error('未配置地图 GeoJSON 地址');
          return;
        }
        mapLoading.value = true;
        loadTimer = setTimeout(async () => {
          try {
            if (!isMapLoaded(url)) await loadMapGeoJson(url);
            if (version !== loadVersion) return;
            activeMapName.value = mapNameForUrl(url);
            mapLoading.value = false;
          } catch (error) {
            if (version !== loadVersion) return;
            mapLoading.value = false;
            mapError.value = error instanceof Error ? error : new Error(String(error));
          }
        }, LOAD_DEBOUNCE_MS);
      },
      { immediate: true },
    );

    onBeforeUnmount(() => {
      clearTimeout(loadTimer);
      loadVersion += 1;
    });

    const chartState = computed(() => {
      const current = configProps.value;
      const hasApi = !!props.config?.api?.apiId;
      const rawRows = hasApi ? extractListLoose(current.data, current.dataField || '') : parseData(current.data);
      const rows = mapRegionRows(
        Array.isArray(rawRows) ? rawRows : undefined,
        current.nameField || '',
        current.valueField || '',
      );
      return { configProps: current, rows: rows || [], rawRows: Array.isArray(rawRows) ? rawRows : [] };
    });

    const { containerRef: chartRef, chartRef: chartInstance } = useECharts(() =>
      buildMapOption({
        configProps: chartState.value.configProps,
        mapName: activeMapName.value,
        rows: chartState.value.rows,
        rawRows: chartState.value.rawRows,
        ready: !!activeMapName.value,
      }),
    );

    const handleChartClick = (params: any) => {
      props.onClick?.({
        componentType: params?.componentType,
        seriesType: params?.seriesType,
        seriesIndex: params?.seriesIndex,
        seriesName: params?.seriesName,
        dataIndex: params?.dataIndex,
        name: params?.name,
        value: params?.value,
        data: params?.data,
      });
    };

    watch(
      chartInstance,
      (chart, previous) => {
        previous?.off?.('click', handleChartClick);
        chart?.on?.('click', handleChartClick);
      },
      { immediate: true },
    );

    const apiOverlay = computed(() => resolveApiOverlay(props.config));
    const overlay = computed(() => {
      if (mapError.value) return { loading: false, error: mapError.value };
      if (!activeMapName.value) return { loading: mapLoading.value, error: null };
      return apiOverlay.value;
    });
    const empty = computed(() => {
      if (configProps.value.showEmpty !== true) return false;
      if (!activeMapName.value || mapError.value) return false;
      const api = apiOverlay.value;
      if (api?.loading || api?.error) return false;
      return isDataEmpty(chartState.value.rows);
    });

    return () => {
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={resolveChartRootStyle(config?.style, '360px')} data-id={id} data-type={type}>
          <div style={{ position: 'relative', height: '100%' }}>
            <div ref={chartRef} style={{ height: '100%' }} />
            <ChartApiOverlay state={overlay.value} empty={empty.value} loadingText="地图数据加载中…" />
          </div>
        </div>
      );
    };
  },
});
