import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage, ElDivider } from 'element-plus';
import { css } from '@emotion/css';
import type { SystemSettings } from '@free-code/types';
import { getSettingsApi, saveSettingsApi, DEFAULT_SETTINGS } from '@/api';
import { Card, Page, FormList } from '@free-code/ui';
import type { FormSchema } from '@free-code/ui';

const basicSchema: FormSchema = [
  { value: 'siteName', label: '站点名称', type: 'input', required: true },
  { value: 'logo', label: '站点 Logo', type: 'input', placeholder: '请输入 Logo URL' },
  { value: 'footer', label: '页脚文字', type: 'input' },
  { value: 'icp', label: 'ICP 备案号', type: 'input' },
];

const switchSchema: FormSchema = [
  { value: 'enableRegister', label: '开放注册', type: 'switch' },
  { value: 'enableReview', label: '页面审核', type: 'switch' },
];

const configSchema: FormSchema = [
  {
    value: 'theme',
    label: '默认主题',
    type: 'select',
    options: [
      { label: '浅色', value: 'light' },
      { label: '深色', value: 'dark' },
    ],
  },
  {
    value: 'language',
    label: '默认语言',
    type: 'select',
    options: [
      { label: '简体中文', value: 'zh-CN' },
      { label: 'English', value: 'en-US' },
    ],
  },
];

export default defineComponent({
  name: 'SystemSettings',
  setup() {
    const form = reactive<SystemSettings>({ ...DEFAULT_SETTINGS });
    const loading = ref(false);
    const saving = ref(false);

    const load = async () => {
      loading.value = true;
      try {
        const response = await getSettingsApi();
        Object.assign(form, response);
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const handleSave = async () => {
      saving.value = true;
      try {
        const response = await saveSettingsApi({ ...form });
        Object.assign(form, response);
        ElMessage.success('设置已保存');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        saving.value = false;
      }
    };

    onMounted(load);

    return () => (
      <Page
        class={css({ height: '100%', display: 'flex', flexDirection: 'column', gap: '12px' })}
        v-loading={loading.value}
      >
        <Card class={css({ flex: 1, minHeight: 0, maxWidth: '600px' })} padding="20px">
          <div class={css({ fontSize: '15px', fontWeight: 600, marginBottom: '16px' })}>系统设置</div>

          <ElDivider contentPosition="left">基本信息</ElDivider>
          <FormList schema={basicSchema} modelValue={form} labelWidth="100px" />

          <ElDivider contentPosition="left">功能开关</ElDivider>
          <FormList schema={switchSchema} modelValue={form} labelWidth="100px" />

          <ElDivider contentPosition="left">默认配置</ElDivider>
          <FormList schema={configSchema} modelValue={form} labelWidth="100px" />

          <div class={css({ marginTop: '16px' })}>
            <ElButton type="primary" loading={saving.value} onClick={handleSave}>
              保存设置
            </ElButton>
          </div>
        </Card>
      </Page>
    );
  },
});
