import { computed, defineComponent, watchEffect } from 'vue';
import type { ComponentType } from '@free-code/types';
import { parseCivilDate, normalizeRangeValue, rangeNeedsRewrite, isDayDisabled } from '@free-code/utils';
import type { DateRangeOptions } from '@free-code/utils';
import { BaseComponent } from '../../Abstract';
import { readPopperClass, useThemePopperClass } from '../../Abstract/useThemePopperClass';
import { ElDatePicker, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

/**
 * 区间规则（不跨年 / 不跨月 / 最长 N 天）是**组件**的约束，配在右侧属性面板里；
 * 变量工具箱只负责「默认值写什么」，不重复一份规则。
 *
 * 两处入口都要生效，否则页面看到的和发出去的对不上：
 * 1. 手选：`disabled-date` 把越界日期置灰；
 * 2. 外来值（变量默认值 / 接口回填）：读数时就地收敛并写回变量。
 */
export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: {
    ...BaseComponent.props,
    onChange: Function,
  },
  setup(props) {
    const rawModel = useFieldValue(() => props.config);
    // 日期面板 teleport 到 body，需要带上主题作用域 class 才能拿到样式集的变量
    const popperClass = useThemePopperClass(() => readPopperClass(props.config?.props?.formWrap));

    /** rangeLimit 不是 ElDatePicker 的属性，必须挑出来，否则会当 DOM attr 透传 */
    const pickerProps = computed(() => {
      const { rangeLimit: _rangeLimit, ...rest } = (props.config?.props?.formWrap || {}) as Record<string, any>;
      return rest;
    });

    const limitOptions = computed(() => {
      const raw = (props.config?.props?.formWrap as Record<string, any> | undefined)?.rangeLimit;
      return raw && typeof raw === 'object' ? (raw as DateRangeOptions) : undefined;
    });

    const valueFormat = computed(() => {
      const format = (props.config?.props?.formWrap as Record<string, any> | undefined)?.valueFormat;
      return typeof format === 'string' ? format : undefined;
    });

    const rangeOf = (value: unknown): [Date | null, Date | null] => {
      if (!Array.isArray(value) || value.length !== 2) return [null, null];
      return [parseCivilDate(value[0]), parseCivilDate(value[1])];
    };

    /** 只在「已选起点、未选终点」时限制，两侧都选完允许重选 */
    const disabledDate = (day: Date) => {
      const [start, end] = rangeOf(rawModel.value);
      return isDayDisabled(day, start, end, limitOptions.value);
    };

    // 值收敛：默认值算出跨月区间、或形状与 valueFormat 不一致时，读到就修正并写回
    watchEffect(() => {
      const next = normalizeRangeValue(rawModel.value, {
        rangeLimit: limitOptions.value,
        valueFormat: valueFormat.value,
      });
      // 只在「日期天」真的变了才写回：仅时区表示不同（UTC 零点 vs 本地零点）不改写用户数据
      if (rangeNeedsRewrite(rawModel.value, next)) rawModel.value = next;
    });

    return () => {
      const { id, type, config } = props;
      return (
        <ElFormItem {...config.props.formItem} style={config?.style} data-id={id} data-type={type}>
          <ElDatePicker
            {...({
              type: 'daterange',
              ...pickerProps.value,
              popperClass: popperClass(),
              disabledDate: limitOptions.value ? disabledDate : undefined,
              modelValue: rawModel.value,
              'onUpdate:modelValue': (value: any) => (rawModel.value = value),
              onChange: (value: any) => props.onChange?.(value),
            } as any)}
          />
        </ElFormItem>
      );
    };
  },
});
