import { defineStore } from 'pinia';
import type { PageVariable } from '@free-code/types';
import { isEqual, set, get, cloneDeep } from 'lodash-es';

interface VariableState {
  /** 全局变量定义（由 pageStore 同步） */
  definitions: PageVariable[];
  /** name → 当前值（全局变量默认值 + 表单字段运行时值） */
  values: Record<string, any>;
  /**
   * name → 重置基准（定义默认值的独立快照）。
   * 只由定义侧的显式操作（整页同步 / 编辑变量 / 引用解析）写入，运行时写值永远不碰它；
   * `resetPath` 一律以它为准，所以定义即便被某条运行时路径改脏，重置也不会拿到「最新值」。
   */
  defaults: Record<string, any>;
}

/**
 * 页面变量运行时 store。
 * 命名空间统一为 `vars`：全局变量（PageVar 面板管理）与表单字段（formItem.name）都写入 values，
 * 事件参数/表达式通过 `{{ vars.xxx }}` 引用。
 */
export const useVariableStore = defineStore('variable', {
  state: (): VariableState => ({
    definitions: [],
    values: {},
    defaults: {},
  }),
  actions: {
    /**
     * 重置基准整体重建（整页数据 / 整批变量同步时调用，切页会顺带清掉上一页的残留）。
     * 与运行时值分开：`values` 保留已有值，`defaults` 一律取定义里的默认值。
     */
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
     * 页面数据加载/变量定义变更后调用：同步定义，并把缺失的变量值补为 defaultValue（幂等）。
     * 注意：这里**不**维护 `defaults`（重置基准）—— `reorderVariable` / 引用解析末尾也会调用本方法，
     * 基准只跟随「定义来源」的显式变更（整页同步 / 编辑变量 / 引用解析），见 page.ts 的调用点。
     * 漏接基准时 `resetPath` 会回退 `definition.defaultValue`，行为与旧实现一致。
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

    /**
     * 写入变量当前值（表单字段/动作 setVariable 都走这里）。
     * name 为数组时按路径写入对象属性（如 ['searchParams', 'size']），与 `{{ vars.searchParams.size }}` 对应。
     */
    setValue(name: string | string[], value: any) {
      if (Array.isArray(name)) set(this.values, name, value);
      else this.values[name] = value;
    },

    /**
     * 重置变量为默认值（不传 name 则全部重置）。
     * 默认值按深拷贝写入：直接引用 definition.defaultValue 会让后续修改变量值反向污染定义本身。
     */
    reset(name?: string) {
      if (name) {
        this.resetPath(name);
        return;
      }
      (this.definitions || []).forEach((definition) => this.resetPath(definition.name));
    },

    /**
     * 按路径重置变量（事件动作 resetVariable 走这里）。
     * - `searchParams` / `['searchParams']` → 整个变量恢复默认值
     * - `searchParams.size` / `['searchParams', 'size']` → 只重置该属性（取默认值里的同名属性）
     * 默认值取**重置基准**（`defaults`），缺失时才回退定义的 `defaultValue`：
     * 运行时按路径写值可能把定义改脏，基准是唯一可信的「原始默认值」。
     * 默认值里没有该属性时置为 undefined（等同清空）。默认值一律深拷贝，
     * 对象变量重复重置之间、变量值与基准之间都不共享引用。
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

    /**
     * 批量重置（同一动作可重置多个变量 / 同一对象变量的多个属性）。
     * 先去掉重复路径，再丢掉被祖先覆盖的后代（选了 `searchParams` 时 `searchParams.size` 是多余的）。
     */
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
