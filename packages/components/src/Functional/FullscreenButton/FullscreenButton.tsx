import { computed, defineComponent, nextTick, onMounted, shallowRef, watch } from 'vue';
import type { ComponentType } from '@free-code/types';
import { useFullscreen } from '@vueuse/core';
import { ElButton, ElMessage } from 'element-plus';
import { usePageStore } from '@free-code/store';
import { BaseComponent, ValueIcon } from '../../Abstract';
import { elementByDataId, resolveFullscreenTargetSpec } from './target';

const iconStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
} as const;

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);
    const pageStore = usePageStore();
    const pageRootId = computed(() => pageStore.mainElements?.[0]?.id || '');
    const targetElement = shallowRef<HTMLElement | null>(null);

    const refreshTarget = () => {
      const spec = resolveFullscreenTargetSpec(settings.value.targetMode, settings.value.targetId, pageRootId.value);
      if (!spec) {
        targetElement.value = null;
        return;
      }
      targetElement.value =
        spec.type === 'document'
          ? typeof document !== 'undefined'
            ? document.documentElement
            : null
          : elementByDataId(spec.id);
    };

    watch(
      () => [settings.value.targetMode, settings.value.targetId, pageRootId.value] as const,
      () => {
        void nextTick(refreshTarget);
      },
      { immediate: true },
    );
    onMounted(refreshTarget);

    const { isFullscreen, isSupported, toggle } = useFullscreen(targetElement, { autoExit: true });

    watch(isFullscreen, (value) => {
      props.onChange?.({ isFullscreen: value });
    });

    const label = computed(() => {
      const enterText = settings.value.enterText == null ? '全屏' : String(settings.value.enterText);
      const exitText = settings.value.exitText == null ? '退出全屏' : String(settings.value.exitText);
      return isFullscreen.value ? exitText : enterText;
    });
    const showText = computed(() => settings.value.showText !== false);
    const showIcon = computed(() => settings.value.showIcon !== false);
    const iconImage = computed(() => {
      const value = settings.value.iconImage;
      return value == null ? '' : String(value).trim();
    });
    const iconSize = computed(() => {
      const numeric = Number(settings.value.iconSize);
      return Number.isFinite(numeric) && numeric > 0 ? numeric : 14;
    });
    const handleClick = async () => {
      refreshTarget();
      if (!targetElement.value) {
        ElMessage.warning('未找到全屏目标元素，请检查「全屏目标」配置');
        return;
      }
      if (!isSupported.value) {
        ElMessage.warning('当前环境不支持全屏');
        return;
      }
      try {
        await toggle();
      } catch (error) {
        ElMessage.warning(`无法切换全屏：${error instanceof Error ? error.message : String(error)}`);
      }
    };

    const renderIcon = () => {
      const shapes = isFullscreen.value
        ? [
            <polyline points="4 14 10 14 10 20" />,
            <polyline points="20 10 14 10 14 4" />,
            <line x1="14" y1="10" x2="21" y2="3" />,
            <line x1="3" y1="21" x2="10" y2="14" />,
          ]
        : [
            <polyline points="15 3 21 3 21 9" />,
            <polyline points="9 21 3 21 3 15" />,
            <line x1="21" y1="3" x2="14" y2="10" />,
            <line x1="3" y1="21" x2="10" y2="14" />,
          ];
      return (
        <svg
          width={iconSize.value}
          height={iconSize.value}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          {shapes}
        </svg>
      );
    };

    return () => {
      const { id, type, componentRef, config } = props;
      const current = settings.value;
      const support = isSupported.value;
      if (current.hideWhenUnsupported === true && !support) {
        return <div ref={componentRef} style={config?.style} data-id={id} data-type={type} />;
      }
      const buttonProps: Record<string, any> = {
        type: current.type || '',
        size: current.size || '',
        plain: current.plain === true,
        link: current.link === true,
        round: current.round === true,
        circle: current.circle === true,
        disabled: support ? current.disabled === true : true,
      };
      return (
        <div
          ref={componentRef}
          style={config?.style}
          data-id={id}
          data-type={type}
          title={support ? undefined : '当前环境不支持全屏'}
        >
          <ElButton {...buttonProps} onClick={handleClick}>
            {showIcon.value ? (
              <span
                style={{
                  ...iconStyle,
                  marginRight: showText.value && label.value ? '4px' : 0,
                }}
              >
                <ValueIcon value={iconImage.value} width={iconSize.value} height={iconSize.value}>
                  {renderIcon()}
                </ValueIcon>
              </span>
            ) : null}
            {showText.value ? label.value : null}
          </ElButton>
        </div>
      );
    };
  },
});
