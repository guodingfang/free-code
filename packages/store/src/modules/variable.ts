import { defineStore } from 'pinia';
import type { PageVariable } from '@free-code/types';
import { isEqual, set, get, cloneDeep } from 'lodash-es';

interface VariableState {
  /** 全局变量定义（由 pageStore 同步） */
  definitions: PageVariable[];
  /** name → 当前值（全局变量默认值 + 表单字段运行时值） */
  values: Record<string, any>;
  /**
   * name → 重置基准（定义默认值的独立快照）。只由定义侧显式操作写入，
   * 运行时写值永不碰它，故 resetPath 不会拿到被改脏的「最新值」。
   */
  defaults: Record<string, any>;
}

/**
 * 页面变量运行时 store。全局变量与表单字段都写入 values，统一用 `{{ vars.xxx }}` 引用。
 */
export const useVariableStore = defineStore('variable', {
  state: (): VariableState => ({
    definitions: [],
    values: {},
    defaults: {},
  }),
  actions: {
    /** 整页 / 整批同步时重建重置基准；values 保留，defaults 一律取定义默认值 */
    seedDefaults(definitions: PageVariable[] | undefined) {
      this.defaults = {};
      (definitions || []).forEach((definition) => {
        this.defaults[definition.name] = cloneDeep(definition.defaultValue);
      });
    },

    /** 单个变量的默认值被显式修改后，刷新它的重置基准（运行时写值不要走这里） */
    setDefault(name: string, value: any) {
      if (!name) return;
      this.defaults[name] = cloneDeep(value);
    },

    removeDefault(name: string) {
      delete this.defaults[name];
    },

    /**
     * 同步定义并把缺失的值补为默认值（幂等）。**不维护 defaults**：
     * 基准只跟随定义来源的显式变更（page.ts 的调用点），漏接时 resetPath 回退 defaultValue。
     */
    syncVariables(definitions: PageVariable[] | undefined) {
      this.definitions = definitions || [];
      (this.definitions || []).forEach((definition) => {
        // 必须深拷贝：直接引用 defaultValue 会让运行时写值反向改掉页面变量定义（进而污染页面数据），
        // 重置类动作也会因为「默认值已经被改过」而失效
        if (this.values[definition.name] === undefined)
          this.values[definition.name] = cloneDeep(definition.defaultValue);
      });
    },

    /** 写变量值；name 为数组时按路径写入（如 ['searchParams', 'size']） */
    setValue(name: string | string[], value: any) {
      if (Array.isArray(name)) set(this.values, name, value);
      else this.values[name] = value;
    },

    /** 重置为默认值（不传 name 则全部）；默认值一律深拷贝，避免污染定义 */
    reset(name?: string) {
      if (name) {
        this.resetPath(name);
        return;
      }
      (this.definitions || []).forEach((definition) => this.resetPath(definition.name));
    },

    /**
     * 按路径重置（整变量或某个属性）。默认值优先取重置基准 defaults，
     * 缺失才回退 definition.defaultValue —— 运行时写值可能已把定义改脏。
     */
    resetPath(path: string | string[]) {
      const segments = (Array.isArray(path) ? path : String(path || '').split('.')).filter(Boolean);
      if (!segments.length) return;
      const [rootName, ...rest] = segments;
      const definition = (this.definitions || []).find((variableItem) => variableItem.name === rootName);
      if (!definition) return;
      const source = Object.prototype.hasOwnProperty.call(this.defaults, rootName)
        ? this.defaults[rootName]
        : definition.defaultValue;
      if (!rest.length) {
        this.values[rootName] = cloneDeep(source);
        return;
      }
      set(this.values, segments, cloneDeep(get(source, rest)));
    },

    /** 批量重置：去重并丢掉被祖先覆盖的后代路径 */
    resetPaths(paths: string[]) {
      const list = Array.from(
        new Set((Array.isArray(paths) ? paths : []).map((path) => String(path || '').trim()).filter(Boolean)),
      );
      list
        .filter((path) => !list.some((otherPath) => otherPath !== path && path.startsWith(`${otherPath}.`)))
        .forEach((path) => this.resetPath(path));
    },

    /** 运行时值快照（深拷贝：运行时写值会就地改 values，浅拷贝无法还原） */
    snapshotValues(): Record<string, any> {
      return cloneDeep(this.values);
    },

    /** 按快照还原运行时值（运行时自检结束后恢复自检前的变量） */
    restoreValues(values: Record<string, any>): void {
      this.values = cloneDeep(values || {});
    },

    /** 清理（切页时重置） */
    clear() {
      this.definitions = [];
      this.values = {};
      this.defaults = {};
    },
  },
});
