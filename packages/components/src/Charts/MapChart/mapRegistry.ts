import { registerMap } from '@free-code/plugins/echarts';
import { mapNameForUrl } from './mapData';

const mapLoads = new Map<string, Promise<void>>();
const loadedMapNames = new Set<string>();

async function fetchGeoJson(url: string): Promise<Record<string, any>> {
  // datav 的 GeoJSON 开了防盗链：带 Referer 的浏览器请求会 403，去 Referer 才能正常取到。
  const response = await fetch(url, { referrerPolicy: 'no-referrer' });
  if (!response.ok) throw new Error(`地图数据请求失败（HTTP ${response.status}）`);
  const geoJson = await response.json();
  if (!geoJson || !Array.isArray(geoJson.features)) throw new Error('地图数据格式不正确（缺少 features）');
  return geoJson;
}

export function isMapLoaded(url: string): boolean {
  return loadedMapNames.has(mapNameForUrl(url));
}

export function loadMapGeoJson(url: string): Promise<void> {
  const name = mapNameForUrl(url);
  if (loadedMapNames.has(name)) return Promise.resolve();
  const pending = mapLoads.get(name);
  if (pending) return pending;

  const task = fetchGeoJson(url)
    .then((geoJson) => {
      registerMap(name, geoJson);
      loadedMapNames.add(name);
    })
    .catch((error) => {
      // 失败不能把 rejected promise 留在缓存里，否则改回同一个 URL 也永远拿不到地图
      mapLoads.delete(name);
      throw error;
    });
  mapLoads.set(name, task);
  return task;
}
