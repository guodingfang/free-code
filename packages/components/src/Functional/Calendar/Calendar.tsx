import { computed, defineComponent, ref, watch } from 'vue';
import type { ComponentType } from '@free-code/types';
import { ElButton, ElCalendar } from 'element-plus';
import { BaseComponent, ValueIcon } from '../../Abstract';
import ChartApiOverlay from '../../Charts/ChartApiOverlay';
import { resolveApiOverlay } from '../../Charts/utils';
import { buildCalendarTypeMap, formatCalendarDate, normalizeCalendarMap, resolveCalendarCellHeight } from './logic';
import {
  calendarViewCss,
  dateBoxCss,
  dateNumberCss,
  dateRowCss,
  headerCss,
  headerTitleCss,
  rootCss,
  tagCss,
  tagListCss,
} from './styles';

const todayNumberStyle = {
  width: '18px',
  color: 'var(--primary-color-foreground)',
  backgroundColor: 'var(--primary-color)',
  borderRadius: '50%',
} as const;

export default defineComponent<
  ComponentType & {
    componentRef: any;
    onDateSelect?: (payload: { date: string }) => any;
    onMonthChange?: (payload: { date: string }) => any;
  }
>({
  props: { ...BaseComponent.props, onDateSelect: Function, onMonthChange: Function },
  setup(props) {
    const calendarRef = ref<any>(null);
    const currentDate = ref<Date>(new Date());
    /** 头部切换月 / 年才发月份事件；点相邻月份的日期仍是日期选择（与原页 isSwitchMonth 口径一致） */
    const monthSwitchPending = ref(false);
    const settings = computed(() => (props.config?.props || {}) as Record<string, any>);
    const bound = computed(() => !!props.config?.api?.apiId);

    watch(currentDate, (value) => {
      if (!(value instanceof Date) || Number.isNaN(value.getTime())) return;
      const switched = monthSwitchPending.value;
      monthSwitchPending.value = false;
      const payload = { date: formatCalendarDate(value) };
      if (switched) props.onMonthChange?.(payload);
      else props.onDateSelect?.(payload);
    });

    const calendarMap = computed(() => {
      const current = settings.value;
      const source = bound.value ? current.data : current.staticData || current.data;
      return normalizeCalendarMap(source, current.dataField);
    });
    const typeMap = computed(() => buildCalendarTypeMap(settings.value.types));
    const showTags = computed(() => settings.value.showTags !== false);
    const cellHeight = computed(() => resolveCalendarCellHeight(currentDate.value, settings.value.cellHeight));
    const apiState = computed(() => resolveApiOverlay(props.config));

    const selectDate = (target: string) => {
      if (!calendarRef.value) return;
      monthSwitchPending.value = true;
      calendarRef.value.selectDate?.(target);
    };

    return () => {
      const { id, type, componentRef, config } = props;
      const todayKey = formatCalendarDate(new Date());
      return (
        <div ref={componentRef} style={config?.style} class={rootCss} data-id={id} data-type={type}>
          <div class={calendarViewCss}>
            <ElCalendar
              ref={calendarRef}
              v-model={currentDate.value}
              v-slots={{
                header: ({ date }: { date: string }) => (
                  <div class={headerCss}>
                    <ElButton size="small" onClick={() => selectDate('prev-year')}>
                      上一年
                    </ElButton>
                    <ElButton size="small" text aria-label="上一月" onClick={() => selectDate('prev-month')}>
                      <ValueIcon value="el-icon:ArrowLeft" width={18} height={18} />
                    </ElButton>
                    <span class={headerTitleCss}>{date}</span>
                    <ElButton size="small" text aria-label="下一月" onClick={() => selectDate('next-month')}>
                      <ValueIcon value="el-icon:ArrowRight" width={18} height={18} />
                    </ElButton>
                    <ElButton size="small" onClick={() => selectDate('next-year')}>
                      下一年
                    </ElButton>
                  </div>
                ),
                'date-cell': ({ data }: any) => {
                  const dateValue = data?.date instanceof Date ? data.date : new Date(data?.date);
                  const validDate = !Number.isNaN(dateValue.getTime());
                  const dateKey = validDate ? formatCalendarDate(dateValue) : '';
                  const codes = dateKey ? calendarMap.value[dateKey] || [] : [];
                  const isToday = data?.type === 'current-month' && dateKey === todayKey;
                  return (
                    <div class={dateBoxCss} style={{ height: cellHeight.value }}>
                      <div class={dateRowCss}>
                        <span class={dateNumberCss} style={isToday ? todayNumberStyle : undefined}>
                          {validDate ? dateValue.getDate() : ''}
                        </span>
                      </div>
                      {showTags.value && codes.length > 0 ? (
                        <div class={tagListCss}>
                          {codes.map((code, index) => {
                            const item = typeMap.value[code];
                            if (!item) return null;
                            return (
                              <div
                                key={`${code}-${index}`}
                                class={tagCss}
                                style={{
                                  backgroundColor: item.backgroundColor || undefined,
                                  color: item.color || undefined,
                                }}
                              >
                                {item.label}
                              </div>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                },
              }}
            />
          </div>
          <ChartApiOverlay state={apiState.value} loadingText="日历数据加载中…" />
        </div>
      );
    };
  },
});
