import { Cpu, Rank } from '@element-plus/icons-vue';
import { defineComponent, PropType, reactive, ref, watch } from 'vue';
import { InputUnit, RadioButtonImage } from '@free-code/ui/Form';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';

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
          <RadioButtonImage radioList={radioList} v-model={radioType.value} />

          {radioType.value === 'all' && (
            <InputUnit class={css(cs.mt_x1)} placeholder="边距: 10px" v-model={boxContainer.all} />
          )}
          {radioType.value === 'single' && (
            <>
              <div class={css(cs.flex, cs.mt_x1, { gap: '4px' })}>
                <InputUnit placeholder="T: 10" v-model={boxContainer.top} />
                <InputUnit placeholder="R: 10" v-model={boxContainer.right} />
              </div>
              <div class={css(cs.flex, cs.mt_x1, { gap: '4px' })}>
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
