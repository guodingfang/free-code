import { defineComponent, reactive, ref, onMounted } from 'vue';
import { ElButton, ElMessage } from 'element-plus';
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

    // 设置分组卡片：标题 + 说明 + 表单，分组之间用卡片分隔，不再用 ElDivider
    const renderSection = (title: string, description: string, schema: FormSchema) => (
      <Card padding="0">
        <div class="border-b border-border-light px-5 py-4">
          <div class="text-[13px] font-semibold text-foreground-emphasis">{title}</div>
          <div class="mt-1 text-xs text-foreground-secondary">{description}</div>
        </div>
        <div class="px-5 py-5">
          <FormList schema={schema} modelValue={form} labelWidth="96px" />
        </div>
      </Card>
    );

    // Page 自带 gap:10px，用 important 覆盖为 12px；高度 / flex 列布局由 Page 自身提供
    return () => (
      <Page class="gap-3!" v-loading={loading.value} element-loading-text="加载中…">
        <div class="flex items-center justify-between gap-4">
          <div>
            <div class="text-[16px] font-semibold text-foreground-emphasis">系统设置</div>
            <div class="mt-1 text-xs text-foreground-secondary">站点信息、功能开关与默认偏好，保存后立即生效</div>
          </div>
          <ElButton type="primary" loading={saving.value} onClick={handleSave}>
            保存设置
          </ElButton>
        </div>

        <div class="flex max-w-190 flex-col gap-3">
          {renderSection('基本信息', '站点名称会显示在浏览器标题与登录页', basicSchema)}
          {renderSection('功能开关', '控制注册入口与页面发布前是否需要审核', switchSchema)}
          {renderSection('默认配置', '新用户首次进入时使用的主题与语言', configSchema)}
        </div>
      </Page>
    );
  },
});
