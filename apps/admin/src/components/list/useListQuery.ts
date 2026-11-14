import { onMounted, reactive, ref } from 'vue';
import type { Ref } from 'vue';

export interface ListPagination {
  page: number;
  total: number;
  pageSize: number;
}

export interface ListQueryResult<Row> {
  list: Row[];
  total: number;
}

export interface UseListQueryOptions<Row, Query extends Record<string, any>> {
  /** 取数函数；空串 / 空数组已剔除，无需再判空 */
  fetcher: (params: Query & { page: number; pageSize: number }) => Promise<ListQueryResult<Row>>;
  /** 初始搜索条件；「重置」按它还原（深拷贝，数组可安全复用） */
  initialQuery: () => Query;
  pageSize?: number;
  immediate?: boolean;
}

export interface ListQueryState<Row, Query> {
  list: Ref<Row[]>;
  loading: Ref<boolean>;
  pagination: ListPagination;
  query: Query;
  /** silent 用于轮询：不切 loading，避免表格每 5 秒闪一次遮罩 */
  load: (options?: { silent?: boolean }) => Promise<void>;
  search: () => Promise<void>;
  reset: () => Promise<void>;
  changePage: (page: number, pageSize: number) => Promise<void>;
}

/** 空值等价于「不筛选」，传给后端只会把 URL 弄脏 */
const compactQuery = (query: Record<string, any>): Record<string, any> => {
  const params: Record<string, any> = {};
  Object.entries(query).forEach(([key, rawValue]) => {
    if (Array.isArray(rawValue)) {
      if (rawValue.length) params[key] = rawValue;
      return;
    }
    const value = typeof rawValue === 'string' ? rawValue.trim() : rawValue;
    if (value === '' || value == null) return;
    params[key] = value;
  });
  return params;
};

const cloneQuery = <Query>(query: Query): Query => JSON.parse(JSON.stringify(query));

/**
 * 列表通用状态（搜索 / 分页 / 加载 / 取数）；组件卸载后不要再调用。
 */
export function useListQuery<Row, Query extends Record<string, any>>(
  options: UseListQueryOptions<Row, Query>,
): ListQueryState<Row, Query> {
  const list = ref<Row[]>([]) as Ref<Row[]>;
  const loading = ref(false);
  const pagination = reactive<ListPagination>({ page: 1, total: 0, pageSize: options.pageSize ?? 10 });
  const initial = options.initialQuery();
  const query = reactive(cloneQuery(initial)) as Query;

  let requestSeq = 0;

  const load = async (loadOptions?: { silent?: boolean }) => {
    // 连续搜索 / 翻页时，慢的旧请求可能晚于新请求返回：只认最后一次，否则列表被旧结果覆盖
    const seq = ++requestSeq;
    if (!loadOptions?.silent) loading.value = true;
    try {
      const result = await options.fetcher({
        ...compactQuery(query),
        page: pagination.page,
        pageSize: pagination.pageSize,
      } as Query & { page: number; pageSize: number });
      if (seq !== requestSeq) return;
      list.value = result.list ?? [];
      pagination.total = result.total ?? 0;
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      if (seq === requestSeq) loading.value = false;
    }
  };

  const search = async () => {
    pagination.page = 1;
    await load();
  };

  const reset = async () => {
    Object.assign(query, cloneQuery(initial));
    await search();
  };

  const changePage = async (page: number, pageSize: number) => {
    pagination.page = page;
    pagination.pageSize = pageSize;
    await load();
  };

  if (options.immediate !== false) onMounted(load);

  return { list, loading, pagination, query, load, search, reset, changePage };
}
