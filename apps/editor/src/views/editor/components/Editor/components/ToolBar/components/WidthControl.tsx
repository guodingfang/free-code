import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElInputNumber } from 'element-plus';
import { cn } from '@/utils/cn';
import { widthInputClass, widthLabelClass } from '../styles';

/** 画布宽度输入框（宽度是运行时数据，尺寸用 Tailwind，EP 内部节点在 skin 文件里） */
export default defineComponent({
  name: 'ToolBarWidthControl',
  props: {
    pageWidth: { type: Number, default: 0 },
    onChange: { type: Function as PropType<(value?: number) => void>, required: true },
  },
  setup(props) {
    return () => (
      <>
        <span class={widthLabelClass}>画布宽度</span>
        <ElInputNumber
          class={cn('w-19.5! ml-1.5', widthInputClass)}
          size="small"
          modelValue={props.pageWidth}
          controls-position="right"
          min={320}
          max={1920}
          step={20}
          onChange={(value?: number) => props.onChange(value)}
        />
      </>
    );
  },
});
