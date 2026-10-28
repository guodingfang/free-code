/**
 * iconify 集合图标名拉取：`@iconify/vue` 只能按名渲染，`@iconify/json` 全量太大，
 * 故候选列表走 iconify collection 接口。按集合缓存 + 在途去重（多个选择器会并发）；
 * 失败返回空数组不抛错，由宿主的本地 `icons` 兜底，手输图标名仍可用。
 */

const ICONIFY_COLLECTION_API = 'https://api.iconify.design/collection';

/** 接口卡住时不能拖住弹层：超时即按「无网络」处理，走本地兜底 */
const FETCH_TIMEOUT = 10_000;

interface IconifyCollectionResponse {
  prefix?: string;
  uncategorized?: string[];
  categories?: Record<string, string[]>;
}

/** prefix → 该集合的全部图标名（`prefix:name`） */
const ICONS_MAP: Record<string, string[]> = {};
/** prefix → 在途请求，避免同一集合被并发拉取 */
const PENDING: Record<string, Promise<string[]>> = {};

function toIconNames(prefix: string, body: IconifyCollectionResponse): string[] {
  const names = [...(body.uncategorized || [])];
  Object.values(body.categories || {}).forEach((group) => names.push(...(group || [])));
  // 理论上 uncategorized 与 categories 不重叠，仍按名去重：网格里出现重复格子比少几个图标更难解释
  return Array.from(new Set(names.filter(Boolean).map((name) => `${prefix}:${name}`)));
}

/** 拉取某个 iconify 集合的全部图标名；失败返回空数组。 */
export async function fetchIconsData(prefix: string): Promise<string[]> {
  if (!prefix) return [];

  const cached = ICONS_MAP[prefix];
  if (cached) return cached;

  const pending = PENDING[prefix];
  if (pending) return pending;

  PENDING[prefix] = (async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
    try {
      const response = await fetch(`${ICONIFY_COLLECTION_API}?prefix=${encodeURIComponent(prefix)}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as IconifyCollectionResponse;
      // 失败不缓存：下次打开弹层还有机会补上
      ICONS_MAP[prefix] = toIconNames(prefix, body);
      return ICONS_MAP[prefix];
    } catch (error) {
      console.warn(`[IconPicker] 拉取 iconify 集合 ${prefix} 失败，仅使用本地候选：`, error);
      return [];
    } finally {
      clearTimeout(timeoutId);
      delete PENDING[prefix];
    }
  })();

  return PENDING[prefix];
}
