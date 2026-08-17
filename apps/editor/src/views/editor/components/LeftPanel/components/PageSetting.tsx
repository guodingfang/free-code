import { computed, defineComponent } from 'vue';
import {
  ElInput,
  ElInputNumber,
  ElSelect,
  ElOption,
  ElRadioGroup,
  ElRadioButton,
  ElColorPicker,
  ElButton,
  ElScrollbar,
} from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { usePageStore } from '@free-code/store';
import { useTheme } from '@free-code/ui/src/Themes';
import type { CoreTokens } from '@free-code/ui/src/Themes';

const ENV_OPTIONS = [
  { value: '', label: '跟随构建 (VITE_ENV)' },
  { value: 'stg', label: '测试 stg' },
  { value: 'pre', label: '预发 pre' },
  { value: 'prd', label: '生产 prd' },
];

type TokenItem = { key: keyof CoreTokens; label: string; type: 'color' | 'text' };

const TOKEN_GROUPS: { title: string; keys: TokenItem[] }[] = [
  {
    title: '前景色',
    keys: [
      { key: '--foreground-color', label: '默认文本', type: 'color' },
      { key: '--foreground-color-secondary', label: '次要文本', type: 'color' },
      { key: '--foreground-color-emphasis', label: '强调/标题', type: 'color' },
    ],
  },
  {
    title: '背景色',
    keys: [
      { key: '--background-color', label: '主背景', type: 'color' },
      { key: '--background-color-subtle', label: '浅背景', type: 'color' },
      { key: '--background-color-emphasis', label: '深背景', type: 'color' },
      { key: '--background-color-glass', label: '毛玻璃', type: 'color' },
    ],
  },
  {
    title: '遮罩',
    keys: [{ key: '--overlay-color', label: '弹层遮罩', type: 'color' }],
  },
  {
    title: '品牌色',
    keys: [
      { key: '--primary-color', label: '主题色', type: 'color' },
      { key: '--primary-color-foreground', label: '主题色文字', type: 'color' },
    ],
  },
  {
    title: '边框 & 圆角',
    keys: [
      { key: '--border-color', label: '边框色', type: 'color' },
      { key: '--border-radius', label: '圆角', type: 'text' },
    ],
  },
];

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const { isDark, light, dark, setToken, reset } = useTheme();

    const pageName = computed({
      get: () => pageStore.pageName,
      set: (v: string) => pageStore.setPageName(v),
    });
    const apiPrefix = computed({
      get: () => pageStore.config.props.apiPrefix ?? '',
      set: (v: string) => pageStore.setConfigProps({ apiPrefix: v }),
    });
    const env = computed({
      get: () => pageStore.config.props.env ?? '',
      set: (v: '' | 'stg' | 'pre' | 'prd') => pageStore.setConfigProps({ env: v }),
    });
    const timeout = computed({
      get: () => pageStore.config.props.timeout,
      set: (v?: number) => pageStore.setConfigProps({ timeout: v }),
    });

    const mode = computed({
      get: () => (isDark.value ? 'dark' : 'light'),
      set: (v: 'light' | 'dark') => (isDark.value = v === 'dark'),
    });
    const currentTokens = computed<CoreTokens>(() => (isDark.value ? dark : light));

    return () => (
      <ElScrollbar class={css(cs.flex, cs.fd_c, cs.hei_100)}>
        <div class={css(cs.flex, cs.fd_c, cs.pa_x3, cs.gap_x4)}>
          {/* 基础信息 */}
          <div class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
            <div class={css(cs.fs_15, cs.fw_b)}>基础信息</div>
            <div class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
              <span class={css(cs.fs_12, cs.co_Grey2)}>页面名称</span>
              <ElInput v-model={pageName.value} placeholder="页面名称" />
            </div>
          </div>

          {/* 接口配置 */}
          <div class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
            <div class={css(cs.fs_15, cs.fw_b)}>接口配置</div>
            <div class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
              <span class={css(cs.fs_12, cs.co_Grey2)}>API 公共前缀</span>
              <ElInput v-model={apiPrefix.value} placeholder="/gateway（留空用默认 /api）" />
            </div>
            <div class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
              <span class={css(cs.fs_12, cs.co_Grey2)}>API 环境</span>
              <ElSelect v-model={env.value} style={{ width: '100%' }}>
                {ENV_OPTIONS.map((o) => (
                  <ElOption key={o.value} label={o.label} value={o.value} />
                ))}
              </ElSelect>
            </div>
            <div class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
              <span class={css(cs.fs_12, cs.co_Grey2)}>请求超时 (ms)</span>
              <ElInputNumber v-model={timeout.value} min={0} placeholder="0 表示不超时" style={{ width: '100%' }} />
            </div>
          </div>

          {/* 主题色 */}
          <div class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
            <div class={css(cs.flex, cs.ai_c, cs.jc_sb)}>
              <div class={css(cs.fs_15, cs.fw_b)}>主题色</div>
              <ElRadioGroup v-model={mode.value} size="small">
                <ElRadioButton value="light">浅色</ElRadioButton>
                <ElRadioButton value="dark">暗色</ElRadioButton>
              </ElRadioGroup>
            </div>
            {TOKEN_GROUPS.map((g) => (
              <div key={g.title} class={css(cs.flex, cs.fd_c, cs.gap_x2)}>
                <span class={css(cs.fs_12, cs.co_Grey2)}>{g.title}</span>
                {g.keys.map((item) => (
                  <div key={item.key} class={css(cs.flex, cs.ai_c, cs.jc_sb)}>
                    <span class={css(cs.fs_12)}>{item.label}</span>
                    {item.type === 'color' ? (
                      <ElColorPicker
                        model-value={currentTokens.value[item.key]}
                        onUpdate:modelValue={(v: string | null) => setToken(item.key, v ?? '')}
                        show-alpha
                        color-format="rgb"
                      />
                    ) : (
                      <ElInput
                        model-value={currentTokens.value[item.key]}
                        onUpdate:modelValue={(v: string) => setToken(item.key, v)}
                        style={{ width: '120px' }}
                      />
                    )}
                  </div>
                ))}
              </div>
            ))}
            <ElButton size="small" onClick={reset}>
              恢复默认
            </ElButton>
          </div>
        </div>
      </ElScrollbar>
    );
  },
});
