import { defineComponent } from 'vue';
import type { ComponentType } from '@free-code/types';
import { ElStep, ElSteps } from 'element-plus';
import { BaseComponent } from '../../Abstract';

export interface StepsItem {
  title?: string;
  description?: string;
}

/** 步骤条：步骤项来自面板配置（不是子元素），当前步骤可用表达式绑定页面变量 */
export default defineComponent<ComponentType & { componentRef: any }>({
  props: { ...BaseComponent.props },
  setup(props) {
    return () => {
      const { id, type, componentRef, config } = props;
      const settings = (config?.props || {}) as Record<string, any>;
      // 静态步骤按 visible === false 过滤（排序面板的隐藏）
      const items: StepsItem[] = Array.isArray(settings.items)
        ? settings.items.filter((item: any) => item?.visible !== false)
        : [];
      const active = Number(settings.active);
      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          {/* 表达式解析失败时 active 可能是空串 / NaN，交给 EP 的默认值，避免整条步骤条错位 */}
          <ElSteps
            active={Number.isFinite(active) ? active : 0}
            direction={settings.direction === 'vertical' ? 'vertical' : 'horizontal'}
            simple={!!settings.simple}
            alignCenter={!!settings.alignCenter}
            space={settings.space === '' || settings.space === undefined ? undefined : settings.space}
            finishStatus={settings.finishStatus || 'finish'}
            processStatus={settings.processStatus || 'process'}
          >
            {items.map((item, index) => (
              <ElStep key={index} title={item?.title ?? ''} description={item?.description ?? ''} />
            ))}
          </ElSteps>
        </div>
      );
    };
  },
});
