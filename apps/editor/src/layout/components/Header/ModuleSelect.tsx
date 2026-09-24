import { ElImage, ElPopover, ElSelect } from 'element-plus';
import { defineComponent, reactive } from 'vue';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import Image from '@/assets/images/image.png';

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
    { label: '陕西-v1.0', value: 'dashboard', image: Image },
    { label: '新疆-v1.0', value: 'dashboard2', image: Image },
  ],
  selectModule: 'newEnergy',
  selectPage: 'dashboard',
  selectVersion: 'dashboard',
});

export default defineComponent({
  name: 'ModuleSelect',
  props: {
    modelValue: { type: String, default: '' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () => (
      <div class={css(cs.flex, cs.ai_c, cs.gap_x4)}>
        <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
          <span class={css(cs.fs_14)}>选择模块</span>
          <ElSelect
            class={css({ width: '120px' })}
            size="small"
            v-model={moduleSelect.selectModule}
            placeholder="选择模块"
            options={moduleSelect.moduleList.map((module) => ({ label: module.label, value: module.value }))}
          />
        </div>

        <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
          <span class={css(cs.fs_14)}>选择页面</span>
          <ElSelect
            class={css({ width: '120px' })}
            size="small"
            v-model={moduleSelect.selectPage}
            placeholder="选择页面"
            options={moduleSelect.pageList.map((page) => ({ label: page.label, value: page.value }))}
          />
        </div>

        <div class={css(cs.flex, cs.ai_c, cs.gap_x2)}>
          {moduleSelect.versionList?.map((item) => (
            <ElPopover
              key={item.value}
              width={320}
              v-slots={{
                default: () => (
                  <ElImage
                    src={item.image}
                    class={css({
                      width: '100%',
                    })}
                    fit="cover"
                  />
                ),
                reference: () => (
                  <div class={css(cs.flex, cs.fd_c, cs.ai_c, cs.gap_x1, cs.cur_p)}>
                    <ElImage
                      class={css({
                        width: '64px',
                        height: '36px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        overflow: 'hidden',
                        flexShrink: 0,
                        background: 'var(--background-color-emphasis)',
                      })}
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
                    <span class={css(cs.fs_12, cs.ws_nw, { color: 'var(--foreground-color-secondary)' })}>
                      {item.label}
                    </span>
                  </div>
                ),
              }}
            />
          ))}
        </div>
      </div>
    );
  },
});
