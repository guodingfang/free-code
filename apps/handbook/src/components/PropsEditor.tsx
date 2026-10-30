import { defineComponent, PropType } from 'vue';
import { ElColorPicker, ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch } from 'element-plus';
import { FormType } from '@free-code/types';
import type { SchemaType } from '@free-code/types';
import { getValue, setValue } from '@/utils/nestedModel';

/**
 * 由 Schema.attrs 动态生成的可交互配置面板：
 * 控件直接写回 config.props（name 是相对 config.props 的路径），预览随之重算。
 * Schema 里的 `function` 类型是编辑器专用渲染器（接口字段选择、数据编辑器等），这里只展示说明。
 */
export default defineComponent({
  name: 'PropsEditor',
  props: {
    attrs: { type: Array as PropType<SchemaType[]>, default: () => [] },
    config: { type: Object as PropType<Record<string, any>>, required: true },
  },
  setup(props) {
    const formData = () => {
      const config = props.config;
      if (!config.props) config.props = {};
      return config.props;
    };

    const renderControl = (item: SchemaType) => {
      const bind = (value: any) => setValue(formData(), item.name, value);
      const current = () => getValue(formData(), item.name);

      switch (item.type) {
        case FormType.Input:
          return <ElInput modelValue={current() ?? ''} onUpdate:modelValue={bind} size="small" {...item.props} />;
        case FormType.TextArea:
          return (
            <ElInput
              modelValue={current() ?? ''}
              onUpdate:modelValue={bind}
              size="small"
              type="textarea"
              {...item.props}
            />
          );
        case FormType.Switch:
          // 非布尔值会让 ElSwitch 在挂载时自己 emit 一次，这里统一按布尔取
          return <ElSwitch modelValue={Boolean(current())} onUpdate:modelValue={bind} size="small" />;
        case FormType.Select: {
          const { options = [], placeholder, ...rest } = (item.props || {}) as Record<string, any>;
          // ElSelect 把 '' 当「未选择」只显示 placeholder，空值选项的文案只能借 placeholder 表达
          const emptyOption = options.find((option: { value: any }) => option.value === '');
          return (
            <ElSelect
              modelValue={current()}
              onUpdate:modelValue={bind}
              size="small"
              class="w-full"
              placeholder={placeholder ?? emptyOption?.label ?? '请选择'}
              {...rest}
              v-slots={{
                default: () =>
                  options.map((option: { label: string; value: any }, index: number) => (
                    <ElOption
                      key={`${option.value ?? option.label}-${index}`}
                      label={option.label}
                      value={option.value}
                    />
                  )),
              }}
            />
          );
        }
        case FormType.InputNumber:
          return (
            <ElInputNumber
              modelValue={current()}
              onUpdate:modelValue={bind}
              size="small"
              controls-position="right"
              class="w-full"
              {...item.props}
            />
          );
        case FormType.ColorPicker:
          return <ElColorPicker modelValue={current()} onUpdate:modelValue={bind} size="small" />;
        default:
          return <span class="text-[11px] text-foreground-disabled">暂不支持该控件（{String(item.type)}）</span>;
      }
    };

    return () => {
      if (!props.attrs.length) {
        return <div class="py-6 text-center text-[12px] text-foreground-disabled">该组件没有可配置属性</div>;
      }
      return (
        <div class="flex flex-col gap-3">
          {props.attrs.map((item, index) => {
            if (!item) return null;
            const key = item.key || `${index}`;
            if (item.type === FormType.Title) {
              return (
                <div
                  key={key}
                  class="pt-2 mt-1 border-t border-border-light text-[12px] font-semibold text-foreground-emphasis first:pt-0 first:mt-0 first:border-t-0"
                >
                  {item.label}
                </div>
              );
            }
            if (item.type === FormType.Function) {
              return (
                <div key={key} class="grid grid-cols-[132px_1fr] gap-3 items-start">
                  <div class="text-right text-[12px] leading-7 text-foreground-secondary">{item.label}</div>
                  <div class="min-w-0">
                    <span class="inline-flex items-center h-7 px-2 rounded-md bg-background-subtle text-[11px] text-foreground-disabled">
                      编辑器内由「{item.rendererName || '自定义控件'}」处理
                    </span>
                    {item.help ? (
                      <div class="mt-1 text-[11px] leading-[1.6] text-foreground-disabled">{item.help}</div>
                    ) : null}
                  </div>
                </div>
              );
            }
            return (
              <div key={key} class="grid grid-cols-[132px_1fr] gap-3 items-start">
                <div class="text-right text-[12px] leading-7 text-foreground-secondary">{item.label}</div>
                <div class="min-w-0">
                  <div class="flex items-center gap-2">{renderControl(item)}</div>
                  {item.help ? (
                    <div class="mt-1 text-[11px] leading-[1.6] text-foreground-disabled">{item.help}</div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      );
    };
  },
});
