import { defineStore } from 'pinia';
import type { PageVariable } from '@free-code/types';
import { asArray } from '@free-code/utils/apiNormalize';
import { isEqual, set, get, cloneDeep } from 'lodash-es';
import { buildDefaultValueContext, resolveVariableDefault, resolveVariableDefaultAt } from './variableDefaults';

interface VariableState {
  /** 全局变量定义（由 pageStore 同步） */
  definitions: PageVariable[];
  /** name → 当前值（全局变量默认值 + 表单字段运行时值） */
  values: Record<string, any>;
  /** 重置基准：只由定义侧写入，运行时写值不碰它，resetPath 才不会被改脏。 */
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
    seedDefaults(definitions: unknown) {
      this.defaults = {};
      asArray<PageVariable>(definitions).forEach((definition) => {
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

    /** 同步定义并补默认值（幂等）；不维护 defaults，基准只跟随定义侧显式变更。 */
    syncVariables(definitions: unknown) {
      this.definitions = asArray<PageVariable>(definitions);
      this.definitions.forEach((definition) => {
        // 必须深拷贝：直接引用 defaultValue 会让运行时写值反向改掉页面变量定义（进而污染页面数据），
        // 重置类动作也会因为「默认值已经被改过」而失效。
        // 求值只影响 values，defaults / 定义里始终是表达式原文（否则保存一次就被冻结成具体日期）。
        if (this.values[definition.name] === undefined)
          this.values[definition.name] = resolveVariableDefault(
            definition.defaultValue,
            buildDefaultValueContext(this.values),
          );
      });
    },

    /**
     * 写变量值；name 可以是数组路径（`['searchParams', 'size']`）或点号路径（`'searchParams.size'`）。
     *
     * 点号路径必须按路径写入：当成字面键会生成 `values['searchParams.size']` 这个幽灵键，
     * 真正的嵌套值一点没变 —— 动作面板里的 setVariable 传的就是字符串点号路径，
     * 所以「清空下拉已选值」「改表单字段」这类嵌套写入以前全部静默失效。
     */
    setValue(name: string | string[], value: any) {
      if (Array.isArray(name)) {
        set(this.values, name, value);
        return;
      }
      const path = String(name ?? '').trim();
      if (!path) return;
      const segments = path.split('.').filter(Boolean);
      if (segments.length > 1) set(this.values, segments, value);
      else this.values[path] = value;
    },

    /** 重置为默认值（不传 name 则全部）；默认值一律深拷贝，避免污染定义 */
    reset(name?: string) {
      if (name) {
        this.resetPath(name);
        return;
      }
      (this.definitions || []).forEach((definition) => this.resetPath(definition.name));
    },

    /** 按路径重置：优先用 defaults，缺失才回退 definition.defaultValue。 */
    resetPath(path: string | string[]) {
      const segments = (Array.isArray(path) ? path : String(path || '').split('.')).filter(Boolean);
      if (!segments.length) return;
      const [rootName, ...rest] = segments;
      const definition = (this.definitions || []).find((variableItem) => variableItem.name === rootName);
      if (!definition) return;
      const source = Object.prototype.hasOwnProperty.call(this.defaults, rootName)
        ? this.defaults[rootName]
        : definition.defaultValue;
      // 重置时就地重算：表达式默认值（如近 7 天）按「当前」重新求值，而不是回到页面打开那一刻
      const context = buildDefaultValueContext(this.values);
      if (!rest.length) {
        this.values[rootName] = resolveVariableDefault(source, context);
        return;
      }
      set(this.values, segments, resolveVariableDefaultAt(source, rest, context));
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
