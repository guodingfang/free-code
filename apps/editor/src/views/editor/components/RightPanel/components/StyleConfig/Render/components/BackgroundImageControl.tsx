import { defineAsyncComponent, defineComponent, ref } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import { ElInput, ElMessage } from 'element-plus';
import { Images } from '@free-code/icons';
import type { MaterialVO } from '@free-code/types';
import { IconButton } from '@free-code/ui/src/General';
import {
  applyBackgroundImage,
  clearBackgroundImage,
  extractBackgroundImageUrl,
  setBackgroundImageUrl,
} from '@/utils/backgroundImage';

/** 选择器较大，首次点开才加载，不占编辑器首屏 */
const MaterialPickerDialog = defineAsyncComponent(() => import('@/components/MaterialPicker'));

const cssFunctionPattern = /^\s*[a-z-]+\s*\(/i;
const urlFunctionPattern = /^\s*url\s*\(/i;

/** 样式面板的背景图片：输入框 + 物料库入口，与属性面板的图片字段同一形态 */
export default defineComponent({
  name: 'StyleBackgroundImageControl',
  props: {
    formData: { type: Object as PropType<CSSProperties>, required: true },
  },
  setup(props) {
    const pickerVisible = ref(false);

    const displayValue = () => {
      const backgroundImage = props.formData.backgroundImage;
      return extractBackgroundImageUrl(backgroundImage) || (backgroundImage ? String(backgroundImage) : '');
    };

    const bind = (value: string) => {
      const text = value ?? '';
      if (!text.trim()) {
        clearBackgroundImage(props.formData);
        return;
      }
      // 渐变等原始 CSS 函数原样写回；`url("...")` 取出地址后再统一成标准写法
      if (cssFunctionPattern.test(text) && !urlFunctionPattern.test(text)) {
        props.formData.backgroundImage = text;
        return;
      }
      if (urlFunctionPattern.test(text)) {
        const url = extractBackgroundImageUrl(text);
        if (!url) {
          props.formData.backgroundImage = text;
          return;
        }
        setBackgroundImageUrl(props.formData, url);
        return;
      }
      setBackgroundImageUrl(props.formData, text);
    };

    const handleSelect = (material: MaterialVO) => {
      if (material.type !== 'image' && material.type !== 'icon') {
        ElMessage.warning('背景图片只能选择图片或图标物料');
        return;
      }
      applyBackgroundImage(props.formData, material.url);
      pickerVisible.value = false;
    };

    return () => (
      <>
        <ElInput
          modelValue={displayValue()}
          clearable
          placeholder="留空不使用背景图"
          onUpdate:modelValue={bind}
          v-slots={{
            suffix: () => (
              <IconButton tip="从物料库选择" size={22} onClick={() => (pickerVisible.value = true)}>
                <Images size={14} />
              </IconButton>
            ),
          }}
        />
        {pickerVisible.value ? (
          <MaterialPickerDialog
            modelValue={pickerVisible.value}
            allowElementIcons={false}
            onUpdate:modelValue={(value: boolean) => (pickerVisible.value = value)}
            onSelect={handleSelect}
          />
        ) : null}
      </>
    );
  },
});
