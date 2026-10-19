import { defineStore } from 'pinia';
import type { PageVariable } from '@free-code/types';
import { isEqual, set } from 'lodash-es';

interface VariableState {
  /** 全局变量定义（由 pageStore 同步） */
  definitions: PageVariable[];
  /** name → 当前值（全局变量默认值 + 表单字段运行时值） */
  values: Record<string, any>;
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
  }),
  actions: {
    /** 页面数据加载/变量定义变更后调用：同步定义，并把缺失的变量值补为 defaultValue（幂等） */
    syncVariables(definitions: PageVariable[] | undefined) {
      this.definitions = definitions || [];
      (this.definitions || []).forEach((definition) => {
        if (this.values[definition.name] === undefined) this.values[definition.name] = definition.defaultValue;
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

    /** 重置变量为默认值（不传 name 则全部重置） */
    reset(name?: string) {
      if (name) {
        const definition = this.definitions.find((variableItem) => variableItem.name === name);
        this.values[name] = definition?.defaultValue;
      } else {
        this.definitions.forEach((definition) => (this.values[definition.name] = definition.defaultValue));
      }
    },

    /** 清理（切页时重置） */
    clear() {
      this.definitions = [];
      this.values = {};
    },
  },
});
