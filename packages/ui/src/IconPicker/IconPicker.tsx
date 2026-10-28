import { defineComponent, type PropType } from 'vue';
import { ElInput, ElPopover } from 'element-plus';
import { Grid3x3, Grip, RenderIcon } from '@free-code/icons';
import { useIconPicker } from './composables/useIconPicker';
import PickerPanel from './components/PickerPanel';
import { pickerBtnClass, previewClass, rootClass } from './styles';

/**
 * 图标选择器（输入框 + 图标网格弹层）。候选按 prefix 从 iconify collection 接口拉取
 * （见 iconCollections.ts），宿主可经 `icons` 传本地兜底清单（排在前面）。
 * 输入框始终可手填（iconfont / 私有集）；值为 `prefix:name`，后端别的写法由宿主转换。
 */
export default defineComponent({
  name: 'IconPicker',
  props: {
    /** 当前图标名，形如 `ep:box` */
    modelValue: { type: String, default: '' },
    /** 在线拉取的 iconify 集合前缀 */
    prefix: { type: String, default: 'ep' },
    /** 本地兜底候选（完整名，如 `ep:document`），永远排在在线结果之前 */
    icons: { type: Array as PropType<string[]>, default: () => [] },
    /** 是否请求 iconify 集合接口（离线场景可关掉，只留 `icons` 与手输） */
    autoFetch: { type: Boolean, default: true },
    /** 每页图标数（6 列） */
    pageSize: { type: Number, default: 40 },
    placeholder: { type: String, default: '选择或输入图标名，如 ep:box' },
    disabled: { type: Boolean, default: false },
    clearable: { type: Boolean, default: false },
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const picker = useIconPicker(
      {
        modelValue: () => props.modelValue,
        prefix: () => props.prefix,
        icons: () => props.icons,
        autoFetch: () => props.autoFetch,
        pageSize: () => props.pageSize,
      },
      emit,
    );

    return () => (
      <div class={rootClass}>
        <ElInput
          modelValue={props.modelValue}
          disabled={props.disabled}
          clearable={props.clearable}
          placeholder={props.placeholder}
          onUpdate:modelValue={picker.setValue}
          v-slots={{
            prefix: () => (
              <span class={previewClass}>
                <RenderIcon icon={picker.hasPreview.value ? picker.selectedName.value : Grip} size={14} />
              </span>
            ),
            suffix: () => (
              // 触发器只包后缀按钮，不包整个输入框：包整框时打字会反复开合弹层
              <ElPopover
                trigger="click"
                width={360}
                placement="bottom-end"
                popperClass="icon-picker-popper"
                visible={picker.visible.value}
                onUpdate:visible={(value: boolean) => (picker.visible.value = value)}
                v-slots={{
                  reference: () => (
                    <button
                      type="button"
                      title="选择图标"
                      aria-label="选择图标"
                      class={pickerBtnClass}
                      disabled={props.disabled}
                    >
                      <Grid3x3 size={14} />
                    </button>
                  ),
                  default: () => (
                    <PickerPanel
                      keyword={picker.keyword.value}
                      loading={picker.loading.value}
                      icons={picker.pagedIcons.value}
                      totalCount={picker.filtered.value.length}
                      selectedName={picker.selectedName.value}
                      pageSize={props.pageSize}
                      currentPage={picker.currentPage.value}
                      onSearch={(value: string) => (picker.keyword.value = value)}
                      onPick={picker.choose}
                      onPage={(page: number) => (picker.currentPage.value = page)}
                    />
                  ),
                }}
              />
            ),
          }}
        />
      </div>
    );
  },
});
