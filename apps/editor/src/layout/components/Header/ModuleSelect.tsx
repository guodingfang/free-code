import { ElImage, ElSelect } from 'element-plus';
import { computed, defineComponent, reactive } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';

export interface ModuleItem {
  label: string;
  value: string;
  image: string;
}

const moduleSelect = reactive({
  moduleList: [{ label: '新能源', value: 'newEnergy' }],
  pageList: [
    { label: '数据看板', value: 'dashboard' },
    { label: '工作台', value: 'workbench' },
  ],
  versionList: [
    { label: '陕西-v1.0', value: 'dashboard', image: 'https://picsum.photos/seed/dashboard/160/90' },
    { label: '新疆-v1.0', value: 'dashboard2', image: 'https://picsum.photos/seed/dashboard/160/90' },
  ],
  selectModule: 'newEnergy',
  selectPage: 'dashboard',
  selectVersion: 'dashboard',
});

const thumbCss = css({
  width: '64px',
  height: '36px',
  borderRadius: '6px',
  border: '1px solid var(--border-color)',
  overflow: 'hidden',
  flexShrink: 0,
  background: 'var(--background-color-emphasis)',
});

export default defineComponent({
  name: 'ModuleSelect',
  props: {
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue', 'change'],
  setup(props, { emit }) {
    const selected = computed(
      () => moduleSelect.versionList.find((m) => m.value === moduleSelect.selectVersion) ?? moduleSelect.versionList[0],
    );
    const selectedImage = computed(() => selected.value.image);
    const selectedLabel = computed(() => selected.value.label);

    const handleChange = (v: string) => {
      emit('update:modelValue', v);
      emit('change', v);
    };

    return () => (
      <div class={css(cs.flex, cs.ai_c, cs.gap_x4, cs.of_h)}>
        <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
          <span class={css(cs.fs_14, { color: 'var(--foreground-color)' })}>选择模块</span>
          <ElSelect
            class={css({ width: '120px' })}
            size="small"
            v-model={moduleSelect.selectModule}
            placeholder="选择模块"
            options={moduleSelect.moduleList.map((m) => ({ label: m.label, value: m.value }))}
          />
        </div>

        <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
          <span class={css(cs.fs_14, { color: 'var(--foreground-color)' })}>选择页面</span>
          <ElSelect
            class={css({ width: '120px' })}
            size="small"
            v-model={moduleSelect.selectPage}
            placeholder="选择页面"
            options={moduleSelect.pageList.map((m) => ({ label: m.label, value: m.value }))}
          />
        </div>

        <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
          {moduleSelect.versionList?.map((item) => (
            <div key={item.value} class={css(cs.flex, cs.fd_c, cs.ai_c, cs.gap_x1, cs.cur_p)}>
              <ElImage
                class={thumbCss}
                src={item.image}
                fit="cover"
                v-slots={{
                  error: () => (
                    <div
                      class={css(cs.flex, cs.center, cs.fs_12, {
                        height: '100%',
                        color: 'var(--foreground-color-secondary)',
                      })}
                    >
                      暂无预览
                    </div>
                  ),
                }}
              />
              <span class={css(cs.fs_12, { color: 'var(--foreground-color-secondary)' })}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  },
});
