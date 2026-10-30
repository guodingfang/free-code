import { defineStore } from 'pinia';
import { reactive } from 'vue';
import type { DictEntry, PageDictRef } from '@free-code/types';
import { storeRequestClient } from '../request';

interface DictState {
  items: DictEntry[];
  loading: boolean;
  error: any;
}

/**
 * 一次按模块拉取的字典条数。`/dicts/list` 只有 page/pageSize/moduleId，**没有 dictType 过滤**，
 * 只能按模块取一页再本地精确匹配。
 */
const MODULE_DICT_PAGE_SIZE = 200;

/** 无来源模块的兜底扫描页大小（同上的限制：没有 dictType 过滤，只能扫一页再精确比对） */
const SCAN_DICT_PAGE_SIZE = 200;

function toItems(raw: any): DictEntry[] {
  // 拷一份，避免运行时改动反向污染页面 JSON；wire 的 Map<String,String> 保持原样（sort 是字符串）
  return Array.isArray(raw) ? raw.map((item) => ({ ...item })) : [];
}

/**
 * 字典运行时 store：按 dictType 缓存。来源两种：引用模式（请求 /dicts/list 共享）
 * 与页面本地 / 快照（setItems 直接写入，不请求接口）。
 */
export const useDictStore = defineStore('dict', {
  state: () => ({
    /** dictType → 字典运行时状态（响应式） */
    dicts: {} as Record<string, DictState>,
  }),
  actions: {
    /**
     * 写入页面本地 / 快照字典（不请求接口）。先落状态，ensureLoaded 随即跳过请求。
     * 拷贝条目，避免运行时改动反向污染页面 JSON。
     */
    setItems(dictType: string, items: DictEntry[]): void {
      this.dicts[dictType] = reactive({
        items: items.map((item) => ({ ...item })),
        loading: false,
        error: undefined,
      });
    },
    remove(dictType: string): void {
      delete this.dicts[dictType];
    },
    /**
     * 引用字典的加载占位，必须先于真实条目写入：`/dicts/list` 没有 dictType 过滤，
     * 不占位时 ensureLoaded 会先用 dictType 查一次，拿回「列表第一条」覆盖正确结果。
     * 已有状态不覆盖 —— 旧数据比空白更接近正确值。
     */
    markLoading(dictType: string): void {
      if (this.dicts[dictType]) return;
      this.dicts[dictType] = reactive({ items: [], loading: true, error: undefined });
    },

    /** 首帧播种：本地 / 快照字典写条目，引用字典先占 loading 位 */
    seed(dicts: PageDictRef[]): void {
      (dicts || []).forEach((dictItem) => {
        if (!dictItem?.dictType) return;
        if (dictItem.items !== undefined && dictItem.source?.mode !== 'reference') {
          this.setItems(dictItem.dictType, dictItem.items);
        } else {
          this.markLoading(dictItem.dictType);
        }
      });
    },

    /**
     * 解析页面字典：本地 / 快照直接写，引用字典按来源模块拉取后精确匹配 dictType。
     * setPageData / upsertDict / RendererRoot / PageDicts 预览都必须走 seed + 本方法，顺序不可颠倒。
     */
    async resolveReferences(dicts: PageDictRef[]): Promise<void> {
      if (!dicts?.length) return;
      this.seed(dicts);
      const pending = dicts.filter(
        (dictItem) => dictItem?.dictType && !(dictItem.items !== undefined && dictItem.source?.mode !== 'reference'),
      );
      if (!pending.length) return;

      const byModule = new Map<string, PageDictRef[]>();
      const orphan: PageDictRef[] = [];
      pending.forEach((dictItem) => {
        const moduleId = dictItem.source?.moduleId;
        if (moduleId) {
          const sourceModuleId = String(moduleId);
          const group = byModule.get(sourceModuleId) || [];
          group.push(dictItem);
          byModule.set(sourceModuleId, group);
        } else {
          // 存量页面可能有「纯引用但没有来源模块」的字典，只能兜底扫描
          orphan.push(dictItem);
        }
      });

      await Promise.all([
        ...Array.from(byModule.entries()).map(([moduleId, moduleDicts]) =>
          this._loadModuleDicts(moduleId, moduleDicts),
        ),
        ...orphan.map((dictItem) => this._loadDictByType(dictItem.dictType)),
      ]);
    },

    /** 按模块拉一页字典，逐个精确匹配 dictType 后写入 */
    async _loadModuleDicts(moduleId: string, dicts: PageDictRef[]): Promise<void> {
      try {
        const body = await storeRequestClient.post<{ list?: any[] }>('/dicts/list', {
          moduleIds: [moduleId],
          page: 1,
          pageSize: MODULE_DICT_PAGE_SIZE,
        });
        const list: any[] = body?.list || [];
        dicts.forEach((dictItem) => {
          const remote = list.find((record: any) => record?.dictType === dictItem.dictType);
          // 引用字典以模块为唯一真值：改名 / 改备注后，编辑器不刷新整页也能跟上
          if (remote) {
            if (typeof remote.dictTypeName === 'string' && remote.dictTypeName) {
              dictItem.dictTypeName = remote.dictTypeName;
            }
            const description = typeof remote.remark === 'string' ? remote.remark : remote.description;
            if (typeof description === 'string') dictItem.description = description;
          }
          // 模块里找不到（字典被删 / 多对多关系改了）就收敛成空列表，别让组件永远停在加载态
          this._apply(dictItem.dictType, toItems(remote?.items));
        });
      } catch (error) {
        console.error(`[DictStore] 字典引用解析失败 (module=${moduleId}):`, error);
        dicts.forEach((dictItem) => this._fail(dictItem.dictType, error));
      }
    },

    /**
     * 无来源模块时的兜底：全局扫一页，精确匹配 dictType。
     * 宁可空也不拿「第一条」—— 拿错字典比没有更糟（选项看着有、值是别的字典的 code）。
     */
    async _loadDictByType(dictType: string): Promise<void> {
      try {
        const body = await storeRequestClient.post<{ list?: any[] }>('/dicts/list', {
          page: 1,
          pageSize: SCAN_DICT_PAGE_SIZE,
        });
        const list: any[] = body?.list || [];
        const remote = list.find((record: any) => record?.dictType === dictType);
        this._apply(dictType, toItems(remote?.items));
      } catch (error) {
        console.error(`[DictStore] 字典 ${dictType} 加载失败:`, error);
        this._fail(dictType, error);
      }
    },

    /** 写入远端条目并收敛 loading / error（只改状态，不建新代理） */
    _apply(dictType: string, items: DictEntry[]): void {
      const dictState = this.dicts[dictType];
      if (!dictState) {
        this.dicts[dictType] = reactive({ items, loading: false, error: undefined });
        return;
      }
      dictState.items = items;
      dictState.loading = false;
      dictState.error = undefined;
    },

    /** 解析失败：保留已有条目（若有），收敛 loading 并记录错误 */
    _fail(dictType: string, error: any): void {
      const dictState = this.dicts[dictType];
      if (!dictState) {
        this.dicts[dictType] = reactive({ items: [], loading: false, error });
        return;
      }
      dictState.loading = false;
      dictState.error = error;
    },

    /** 幂等加载：已有状态则跳过（多组件引用同一 dictType 共享，不重复请求） */
    ensureLoaded(dictType: string): Promise<void> {
      if (this.dicts[dictType]) return Promise.resolve();
      this.markLoading(dictType);
      return this._loadDictByType(dictType);
    },
  },
});
