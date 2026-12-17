import { computed, defineComponent, ref } from 'vue';
import { css, cx } from '@emotion/css';
import type { ComponentType } from '@free-code/types';
import { BaseComponent, useThemeMode, ValueIcon } from '../../Abstract';
import {
  bodyCss,
  cardCss,
  collapseButtonCss,
  collapseIconCss,
  cornerAccentCss,
  footerCss,
  headerCss,
  headerMainCss,
  overlayCss,
  splitLineCss,
  subtitleCss,
  titleCss,
  titleIconCss,
  titlePlainCss,
} from './styles';
import { readFieldText } from '../shared/fieldAccess';

/**
 * 场景级卡片容器：插槽 + 折叠；绑定 config.api 后标题 / 副标题 / 正文按字段取值。
 */

export default defineComponent<ComponentType & { componentRef: any }>({
  props: {
    ...BaseComponent.props,
  },
  setup(props, { slots }) {
    const collapsed = ref(false);
    const hideSplitLine = ref(false);
    const rootRef = ref<HTMLElement | null>(null);
    const mode = useThemeMode(rootRef);

    const cardProps = computed(() => (props.config?.props || {}) as Record<string, any>);
    const activeTitleIcon = computed(() => {
      const current = cardProps.value;
      const darkIcon = String(current.titleIconDark || '').trim();
      if (mode.value === 'dark' && darkIcon) return darkIcon;
      return String(current.titleIcon || '').trim();
    });

    /** 是否绑定了数据源 */
    const boundToApi = computed(() => !!props.config?.api?.apiId);

    /**
     * dataField 非空且 data 是对象时取该字段，否则用整个 data。
     */
    const sourceData = computed(() => {
      const { data, dataField } = cardProps.value;
      if (dataField && data && typeof data === 'object' && !Array.isArray(data)) return data[dataField];
      return data;
    });

    /** 标题：数据源字段优先，取不到回落静态 title */
    const titleText = computed(
      () => readFieldText(sourceData.value, cardProps.value.titleField) || cardProps.value.title || '',
    );
    /** 副标题：数据源字段优先，取不到回落静态 subtitle */
    const subtitleText = computed(
      () => readFieldText(sourceData.value, cardProps.value.subtitleField) || cardProps.value.subtitle || '',
    );
    const contentText = computed(() => readFieldText(sourceData.value, cardProps.value.contentField));

    const toggleCollapsed = () => {
      collapsed.value = !collapsed.value;
      if (collapsed.value) {
        setTimeout(() => {
          hideSplitLine.value = true;
        }, 250);
      } else {
        hideSplitLine.value = false;
      }
    };

    return () => {
      const { id, type, componentRef, config } = props;
      const settings = cardProps.value;

      // 头部：标题 / 副标题跟着「显示头部」走；头部插槽再额外受「显示头部插槽」控制
      const hasTitle = !!titleText.value;
      const hasSubtitle = !!subtitleText.value;
      const hasTitleIcon = !!activeTitleIcon.value;
      const showHeaderSlot = settings.showSlotHeader !== false;
      const showHeader = settings.showHeader !== false && (hasTitle || hasSubtitle || hasTitleIcon || showHeaderSlot);
      const showSplitLine = settings.showHeaderSplitLine && !hideSplitLine.value;
      const bodyContent = slots?.default?.();
      const hasBodyContent = Array.isArray(bodyContent) ? bodyContent.length > 0 : !!bodyContent;
      const loading = boundToApi.value && !!settings.loading;
      const error = boundToApi.value ? settings.error : undefined;

      return (
        <div
          ref={(element: any) => {
            rootRef.value = element instanceof HTMLElement ? element : null;
            if (typeof componentRef === 'function') componentRef(element);
          }}
          class={cardCss()}
          style={{ position: 'relative', ...config?.style }}
          data-id={id}
          data-type={type}
        >
          {showHeader && (
            <div
              class={headerCss}
              style={{
                minHeight: settings.headerHeight || undefined,
                borderBottom: settings.headerBorder === false ? 'none' : undefined,
              }}
            >
              <div class={headerMainCss}>
                {hasTitleIcon ? (
                  <span class={titleIconCss}>
                    <ValueIcon value={activeTitleIcon.value} alt="" />
                  </span>
                ) : null}
                {hasTitle && (
                  <span class={cx(titleCss, settings.titleBar === false ? titlePlainCss : undefined)}>
                    {titleText.value}
                  </span>
                )}
                {hasSubtitle && <span class={subtitleCss}>{subtitleText.value}</span>}
                {showHeaderSlot && slots.header?.()}
                {settings.allowCollapse && (
                  <div class={collapseButtonCss} onClick={toggleCollapsed}>
                    <span>{collapsed.value ? '展开' : '收起'}</span>
                    <span class={collapseIconCss(collapsed.value)}>
                      <svg width="12" height="12" viewBox="0 0 1024 1024" fill="currentColor">
                        <path d="M384 192c0-8.188 3.125-16.375 9.375-22.625 12.5-12.5 32.75-12.5 45.25 0l320 320c12.5 12.5 12.5 32.75 0 45.25l-320 320c-12.5 12.5-32.75 12.5-45.25 0-12.5-12.5-12.5-32.75 0-45.25L690.75 512 393.375 214.625C387.125 208.375 384 200.188 384 192z" />
                      </svg>
                    </span>
                  </div>
                )}
              </div>
              {showSplitLine && (
                <div class={splitLineCss}>
                  <div class="after"></div>
                  <div class="content"></div>
                  <div class="before before-1"></div>
                  <div class="before before-2"></div>
                  <div class="before before-3"></div>
                </div>
              )}
            </div>
          )}
          <div class={bodyCss(collapsed.value, settings.maxContentHeight ?? '1000px')}>
            {settings.cornerAccent === true ? <div class={cornerAccentCss} /> : null}
            {hasBodyContent ? bodyContent : contentText.value ? <span>{contentText.value}</span> : null}
          </div>
          {settings.showSlotFooter && slots.footer && <div class={footerCss}>{slots.footer()}</div>}
          {loading ? (
            <div style={overlayCss}>
              <span>数据加载中…</span>
            </div>
          ) : null}
          {error ? (
            <div style={overlayCss}>
              <span style={{ color: '#f56c6c' }}>数据加载失败：{error?.message || String(error)}</span>
            </div>
          ) : null}
        </div>
      );
    };
  },
});
