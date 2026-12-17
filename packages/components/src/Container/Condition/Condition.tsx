import { computed, defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { evaluateCondition } from '@free-code/utils';
import { buildExpressionContext, useDataStore } from '@free-code/store';
import { BaseComponent } from '../../Abstract';

/**
 * 条件容器：`when` 为真才渲染子内容。
 * 带 `{{ }}` 的条件已由 resolveConfig 求值成布尔；这里只兜裸表达式与字面量。
 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const dataStore = useDataStore();

    const visible = computed(() => {
      const raw = (props.config?.props || {}).when;
      if (raw === undefined || raw === null || raw === '') return true;
      if (typeof raw === 'boolean') return raw;
      if (typeof raw === 'number') return raw !== 0;
      const text = String(raw).trim();
      if (!text) return true;
      if (text === 'true') return true;
      if (text === 'false' || text === '0' || text === 'null' || text === 'undefined') return false;
      try {
        return Boolean(evaluateCondition(text, buildExpressionContext(dataStore.states)));
      } catch (error) {
        console.warn('[Condition] 条件求值失败，按显示处理', error);
        return true;
      }
    });

    return () => {
      if (!visible.value) return null;
      const { id, type, componentRef, config } = props;
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          {slots?.default?.()}
        </div>
      );
    };
  },
});
