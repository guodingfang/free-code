import { Cpu, Rank } from '@element-plus/icons-vue';
import { defineComponent, PropType, reactive, ref, watch } from 'vue';
import { InputUnit, RadioButtonImage } from '@free-code/ui/Form';

export default defineComponent({
  props: {
    type: {
      type: String as PropType<'margin' | 'padding'>,
      default: 'margin',
    },
    modelValue: {
      type: String,
      default: '',
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const radioList = [
      { type: 'all', icon: Cpu },
      { type: 'single', icon: Rank },
    ];
    const radioType = ref('all');
    const boxContainer = reactive({
      all: '0px',
      top: '0px',
      right: '0px',
      bottom: '0px',
      left: '0px',
    });

    const setBoxContainer = ({
      all = '0px',
      top,
      right,
      bottom,
      left,
    }: {
      all?: string;
      top?: string;
      right?: string;
      bottom?: string;
      left?: string;
    }) => {
      boxContainer.all = all;
      boxContainer.top = top || all;
      boxContainer.right = right || all;
      boxContainer.bottom = bottom || all;
      boxContainer.left = left || all;
    };

    watch(
      () => [props.modelValue],
      () => {
        if (props.modelValue) {
          const marginList = props.modelValue?.split(' ');
          if (marginList.length === 1) {
            setBoxContainer({
              all: props.modelValue,
            });
          } else if (marginList.length === 2) {
            setBoxContainer({
              all: props.modelValue,
              top: marginList[0],
              right: marginList[1],
              bottom: marginList[0],
              left: marginList[1],
            });
          } else if (marginList.length === 3) {
            setBoxContainer({
              all: props.modelValue,
              top: marginList[0],
              right: marginList[1],
              bottom: marginList[2],
              left: marginList[1],
            });
          } else if (marginList.length === 4) {
            setBoxContainer({
              all: props.modelValue,
              top: marginList[0],
              right: marginList[1],
              bottom: marginList[2],
              left: marginList[3],
            });
          }

          if (marginList.length === 4) {
            radioType.value = 'single';
          } else {
            radioType.value = 'all';
          }
        } else {
          setBoxContainer({});
        }
      },
      {
        deep: true,
        immediate: true,
      },
    );
    watch(
      () => [boxContainer, radioType],
      () => {
        if (radioType.value === 'all') {
          emit('update:modelValue', boxContainer.all);
        } else if (radioType.value === 'single') {
          emit(
            'update:modelValue',
            `${boxContainer.top} ${boxContainer.right} ${boxContainer.bottom} ${boxContainer.left}`,
          );
        }
      },
      {
        deep: true,
        immediate: true,
      },
    );
    return () => {
      return (
        <>
          {/* 统一模式：切换按钮与输入框同一行，行内标签布局下才不会比标签还矮一截 */}
          <div class="flex items-center gap-1">
            <RadioButtonImage radioList={radioList} v-model={radioType.value} />
            {radioType.value === 'all' ? (
              <InputUnit class="flex-1" placeholder="边距: 10px" v-model={boxContainer.all} />
            ) : null}
          </div>

          {radioType.value === 'single' && (
            <>
              <div class="flex mt-1 gap-1">
                <InputUnit placeholder="T: 10" v-model={boxContainer.top} />
                <InputUnit placeholder="R: 10" v-model={boxContainer.right} />
              </div>
              <div class="flex mt-1 gap-1">
                <InputUnit placeholder="B: 10" v-model={boxContainer.bottom} />
                <InputUnit placeholder="L: 10" v-model={boxContainer.left} />
              </div>
            </>
          )}
        </>
      );
    };
  },
});
