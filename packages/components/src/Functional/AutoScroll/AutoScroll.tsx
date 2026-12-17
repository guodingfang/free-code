import { computed, defineComponent, onBeforeUnmount, ref, watch } from 'vue';
import type { CSSProperties } from 'vue';
import type { ComponentType } from '@free-code/types';
import { css, cx } from '@emotion/css';
import { BaseComponent, ValueIcon } from '../../Abstract';
import { resolveApiOverlay } from '../../Charts/utils';
import {
  advanceAutoScrollIndex,
  contentLengthFor,
  moveAutoScrollIndex,
  resolveAutoScrollRows,
  resolveRankAccent,
  viewportExtentFor,
  type AutoScrollRow,
} from './logic';

const WHEEL_THRESHOLD = 20;
const WHEEL_RESET_MS = 160;

const rootCss = css({
  position: 'relative',
  width: '100%',
  boxSizing: 'border-box',
});

const viewportCss = css({
  position: 'relative',
  overflow: 'hidden',
  width: '100%',
});

const trackCss = css({
  display: 'flex',
  willChange: 'transform',
});

const verticalTrackCss = css({ flexDirection: 'column' });

const horizontalTrackCss = css({ flexDirection: 'row' });

const itemCss = css({
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  boxSizing: 'border-box',
  padding: '0 8px',
  color: 'var(--foreground-color)',
  fontSize: '12px',
});

const verticalItemCss = css({ width: '100%' });

const horizontalItemCss = css({ flexShrink: 0 });

const clickableItemCss = css({
  cursor: 'pointer',
  '&:hover': { backgroundColor: 'var(--background-color-hover)' },
});

const contentCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  width: '100%',
  minWidth: 0,
});

const rankCss = css({
  flexShrink: 0,
  minWidth: '18px',
  textAlign: 'center',
  color: 'var(--foreground-color-secondary)',
  fontVariantNumeric: 'tabular-nums',
});

const rankIconWrapCss = css({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: '18px',
  height: '22px',
});

const rankIconTextCss = css({
  position: 'relative',
  zIndex: 1,
  lineHeight: 1,
  fontVariantNumeric: 'tabular-nums',
});

const nameCss = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const valueCss = css({
  flexShrink: 0,
  color: 'var(--foreground-color)',
  fontVariantNumeric: 'tabular-nums',
});

const barTrackCss = css({
  position: 'relative',
  width: '100%',
  height: '4px',
  marginTop: '2px',
  overflow: 'hidden',
  borderRadius: '2px',
  backgroundColor: 'color-mix(in srgb, var(--primary-color) 15%, transparent)',
});

const barFillCss = css({
  height: '100%',
  borderRadius: '2px',
  backgroundColor: 'var(--primary-color)',
  transition: 'width 300ms ease',
});

const emptyCss = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  padding: '12px',
  boxSizing: 'border-box',
  color: 'var(--foreground-color-secondary)',
  fontSize: '13px',
});

const positiveNumber = (value: unknown, fallback: number): number => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : fallback;
};

const nonNegativeNumber = (value: unknown, fallback: number): number => {
  const numeric = Number(value);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : fallback;
};

const integerAtLeast = (value: unknown, min: number, fallback: number): number => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(min, Math.floor(numeric)) : fallback;
};

export default defineComponent<ComponentType & { componentRef: any; onClick?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onClick: Function },
  setup(props) {
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);
    const bound = computed(() => !!props.config?.api?.apiId);

    const rows = computed(() =>
      resolveAutoScrollRows({
        bound: bound.value,
        apiData: settings.value.data,
        dataField: settings.value.dataField,
        items: settings.value.items,
        nameField: settings.value.nameField,
        valueField: settings.value.valueField,
        percentField: settings.value.percentField,
        total: settings.value.total,
        valueSuffix: settings.value.valueSuffix,
      }),
    );

    const direction = computed<'vertical' | 'horizontal'>(() =>
      settings.value.direction === 'horizontal' ? 'horizontal' : 'vertical',
    );
    const scrollMode = computed<'step' | 'continuous'>(() =>
      settings.value.scrollMode === 'continuous' ? 'continuous' : 'step',
    );
    const visibleCount = computed(() => integerAtLeast(settings.value.visibleCount, 1, 5));
    const itemSize = computed(() => positiveNumber(settings.value.itemSize, 44));
    const gap = computed(() => nonNegativeNumber(settings.value.gap, 0));
    const stepSize = computed(() => itemSize.value + gap.value);
    const viewportExtent = computed(() => viewportExtentFor(visibleCount.value, itemSize.value, gap.value));
    const maxStart = computed(() => Math.max(0, rows.value.length - visibleCount.value));
    const scrollable = computed(() => maxStart.value > 0);
    const autoplay = computed(() => settings.value.autoplay !== false);
    const loop = computed(() => settings.value.loop !== false);
    const interval = computed(() => positiveNumber(settings.value.interval, 2000));
    const duration = computed(() => nonNegativeNumber(settings.value.duration, 500));
    const speed = computed(() => positiveNumber(settings.value.speed, 32));
    const wheelEnabled = computed(() => settings.value.wheel !== false);
    const pauseOnHover = computed(() => settings.value.pauseOnHover !== false);
    const showRank = computed(() => settings.value.showRank !== false);
    const showBar = computed(() => settings.value.showBar !== false);
    const highlightTop = computed(() => settings.value.highlightTop === true);
    const apiState = computed(() => resolveApiOverlay(props.config));
    const emptyLabel = computed(() => {
      const state = apiState.value;
      if (state?.error) return `数据加载失败：${state.error?.message || String(state.error)}`;
      if (state?.loading) return '加载中…';
      return settings.value.emptyText || '暂无数据';
    });

    const currentIndex = ref(0);
    const continuousOffset = ref(0);
    const hovered = ref(false);

    let stepTimer: ReturnType<typeof setInterval> | undefined;
    let rafId: number | undefined;
    let rafLast = 0;
    let wheelAccumulator = 0;
    let wheelResetTimer: ReturnType<typeof setTimeout> | undefined;

    const stopStepTimer = () => {
      if (stepTimer !== undefined) {
        clearInterval(stepTimer);
        stepTimer = undefined;
      }
    };

    const startStepTimer = () => {
      stopStepTimer();
      if (scrollMode.value !== 'step' || !scrollable.value || !autoplay.value) return;
      stepTimer = setInterval(() => {
        if (hovered.value && pauseOnHover.value) return;
        const next = advanceAutoScrollIndex(currentIndex.value, maxStart.value, loop.value);
        if (next === currentIndex.value) {
          stopStepTimer();
          return;
        }
        currentIndex.value = next;
      }, interval.value);
    };

    const stopContinuous = () => {
      if (rafId !== undefined) {
        cancelAnimationFrame(rafId);
        rafId = undefined;
      }
    };

    const startContinuous = () => {
      stopContinuous();
      if (scrollMode.value !== 'continuous' || !autoplay.value || !scrollable.value) return;
      if (typeof requestAnimationFrame === 'undefined') return;
      rafLast = 0;
      const tick = (timestamp: number) => {
        if (!rafLast) rafLast = timestamp;
        const deltaMs = Math.min(timestamp - rafLast, 100);
        rafLast = timestamp;
        if (!(hovered.value && pauseOnHover.value)) {
          const length = contentLengthFor(rows.value.length, itemSize.value, gap.value);
          if (length > 0) {
            let next = continuousOffset.value + (speed.value * deltaMs) / 1000;
            if (next >= length) next -= length;
            continuousOffset.value = next;
          }
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    watch(
      () => [rows.value.length, visibleCount.value] as const,
      () => {
        const clamped = Math.min(currentIndex.value, maxStart.value);
        if (clamped !== currentIndex.value) currentIndex.value = clamped;
      },
      { immediate: true },
    );

    watch(
      () => [rows.value.length, stepSize.value] as const,
      () => {
        if (scrollMode.value !== 'continuous') return;
        const length = contentLengthFor(rows.value.length, itemSize.value, gap.value);
        continuousOffset.value = length > 0 ? continuousOffset.value % length : 0;
      },
    );

    watch(
      () =>
        [
          scrollMode.value,
          scrollable.value,
          autoplay.value,
          interval.value,
          loop.value,
          maxStart.value,
          rows.value.length,
        ] as const,
      () => {
        startStepTimer();
        startContinuous();
      },
      { immediate: true },
    );

    const handleWheel = (event: WheelEvent) => {
      if (!wheelEnabled.value || !scrollable.value) return;
      const rawDelta = direction.value === 'horizontal' ? event.deltaX || event.deltaY : event.deltaY;
      if (!rawDelta) return;

      if (scrollMode.value === 'step') {
        const stepDelta = rawDelta > 0 ? 1 : -1;
        const next = moveAutoScrollIndex(currentIndex.value, maxStart.value, stepDelta, loop.value);
        if (next === currentIndex.value) return;
        event.preventDefault();
        wheelAccumulator += rawDelta;
        if (wheelResetTimer !== undefined) clearTimeout(wheelResetTimer);
        wheelResetTimer = setTimeout(() => {
          wheelAccumulator = 0;
        }, WHEEL_RESET_MS);
        if (Math.abs(wheelAccumulator) < WHEEL_THRESHOLD) return;
        wheelAccumulator = 0;
        currentIndex.value = next;
        startStepTimer();
        return;
      }

      event.preventDefault();
      const length = contentLengthFor(rows.value.length, itemSize.value, gap.value);
      if (length <= 0) return;
      let next = continuousOffset.value + rawDelta;
      next %= length;
      if (next < 0) next += length;
      continuousOffset.value = next;
    };

    const handleRowClick = (row: AutoScrollRow) => {
      props.onClick?.({
        index: row.index,
        item: row.item,
        label: row.label,
        value: row.value,
        percent: row.percent,
      });
    };

    const renderedRows = computed(() => {
      const base = rows.value.map((row, index) => ({ row, key: `0-${index}` }));
      if (scrollMode.value !== 'continuous' || !scrollable.value) return base;
      return [...base, ...rows.value.map((row, index) => ({ row, key: `1-${index}` }))];
    });

    const trackStyle = computed<CSSProperties>(() => {
      const offset = scrollMode.value === 'continuous' ? continuousOffset.value : currentIndex.value * stepSize.value;
      return {
        transform: direction.value === 'vertical' ? `translateY(-${offset}px)` : `translateX(-${offset}px)`,
        transition: scrollMode.value === 'step' ? `transform ${duration.value}ms ease` : 'none',
      };
    });

    const viewportStyle = computed<CSSProperties>(() => {
      const extent = viewportExtent.value;
      return direction.value === 'vertical' ? { height: `${extent}px` } : { width: `${extent}px` };
    });

    const itemStyle = computed<CSSProperties>(() =>
      direction.value === 'vertical'
        ? { height: `${itemSize.value}px`, marginBottom: `${gap.value}px` }
        : { width: `${itemSize.value}px`, marginRight: `${gap.value}px` },
    );

    onBeforeUnmount(() => {
      stopStepTimer();
      stopContinuous();
      if (wheelResetTimer !== undefined) clearTimeout(wheelResetTimer);
    });

    return () => {
      const { id, type, componentRef, config } = props;

      return (
        <div ref={componentRef} class={rootCss} style={config?.style} data-id={id} data-type={type}>
          <div
            class={viewportCss}
            style={viewportStyle.value}
            onWheel={handleWheel}
            onMouseenter={() => (hovered.value = true)}
            onMouseleave={() => (hovered.value = false)}
          >
            {rows.value.length ? (
              <div
                class={cx(trackCss, direction.value === 'vertical' ? verticalTrackCss : horizontalTrackCss)}
                style={trackStyle.value}
              >
                {renderedRows.value.map(({ row, key }) => {
                  const accent = resolveRankAccent(row.index, highlightTop.value);
                  const topIcon = accent ? String(settings.value[accent.iconKey] || '').trim() : '';
                  return (
                    <div
                      key={key}
                      class={cx(
                        itemCss,
                        direction.value === 'vertical' ? verticalItemCss : horizontalItemCss,
                        props.onClick ? clickableItemCss : undefined,
                      )}
                      style={itemStyle.value}
                      title={row.label || undefined}
                      onClick={() => handleRowClick(row)}
                    >
                      <div class={contentCss}>
                        {showRank.value ? (
                          accent && topIcon ? (
                            <span class={rankIconWrapCss}>
                              <ValueIcon
                                value={topIcon}
                                width={18}
                                height={22}
                                style={{ position: 'absolute', inset: 0 }}
                              />
                              <span class={rankIconTextCss} style={{ color: accent.foregroundVar }}>
                                {row.rank}
                              </span>
                            </span>
                          ) : (
                            <span class={rankCss} style={accent ? { color: accent.colorVar } : undefined}>
                              {row.rank}
                            </span>
                          )
                        ) : null}
                        <span class={nameCss} style={accent ? { color: accent.colorVar } : undefined}>
                          {row.label}
                        </span>
                        <span class={valueCss}>{row.valueText}</span>
                      </div>
                      {showBar.value ? (
                        <div class={barTrackCss}>
                          <div
                            class={barFillCss}
                            style={{
                              width: `${row.percent}%`,
                              ...(accent ? { backgroundColor: accent.colorVar } : {}),
                            }}
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div class={emptyCss}>{emptyLabel.value}</div>
            )}
          </div>
        </div>
      );
    };
  },
});
