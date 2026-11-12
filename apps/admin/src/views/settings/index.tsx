import { computed, defineComponent, onMounted, reactive, ref } from 'vue';
import type { VNode } from 'vue';
import { ElInput, ElMessage, ElOption, ElSelect, ElSwitch } from 'element-plus';
import SlidersHorizontal from '~icons/lucide/sliders-horizontal';
import type { SystemSettings } from '@free-code/types';
import { getSettingsApi, saveSettingsApi, DEFAULT_SETTINGS } from '@/api';
import { Button, Page } from '@free-code/ui';
import { ListPanel, countChipClass, countChipValueClass } from '@/components/list';

/** 一行设置：左侧标签与说明，右侧控件固定列宽，长页面里标签列不会随内容抖动 */
const renderRow = (label: string, description: string, control: VNode, required = false) => (
  <div class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
    <div class="min-w-0">
      <div class="flex items-center gap-1 text-[13px] text-foreground">
        {label}
        {required ? <span class="text-danger">*</span> : null}
      </div>
      <div class="mt-0.5 text-[12px] leading-4.5 text-foreground-secondary">{description}</div>
    </div>
    <div class="w-full shrink-0 sm:w-80">{control}</div>
  </div>
);

const renderSection = (title: string, description: string, rows: VNode[]) => (
  <section class="border-b border-border-light px-5 py-4 last:border-b-0">
    <div class="flex flex-col gap-0.5">
      <div class="text-[13px] font-semibold text-foreground-emphasis">{title}</div>
      <div class="text-[12px] text-foreground-secondary">{description}</div>
    </div>
    <div class="mt-1 flex flex-col divide-y divide-border-light">{rows}</div>
  </section>
);

export default defineComponent({
  name: 'SystemSettings',
  setup() {
    const form = reactive<SystemSettings>({ ...DEFAULT_SETTINGS });
    const loading = ref(false);
    const saving = ref(false);

    /** 载入 / 保存成功后刷新基线，保存按钮与「未保存」提示都靠它判断 */
    const snapshot = () => JSON.stringify({ ...form });
    const baseline = ref(snapshot());
    const dirty = computed(() => snapshot() !== baseline.value);

    const load = async () => {
      loading.value = true;
      try {
        const response = await getSettingsApi();
        Object.assign(form, response);
        baseline.value = snapshot();
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        loading.value = false;
      }
    };

    const handleSave = async () => {
      if (!form.siteName.trim()) {
        ElMessage.warning('请填写站点名称');
        return;
      }
      saving.value = true;
      try {
        const response = await saveSettingsApi({ ...form });
        Object.assign(form, response);
        baseline.value = snapshot();
        ElMessage.success('设置已保存');
      } catch {
        /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
      } finally {
        saving.value = false;
      }
    };

    const handleReset = () => {
      Object.assign(form, JSON.parse(baseline.value));
    };

    onMounted(load);

    return () => (
      <Page>
        <ListPanel title="系统设置" description="站点信息、功能开关与默认偏好，保存后立即生效" icon={SlidersHorizontal}>
          {{
            badge: () =>
              form.updatedAt ? (
                <span class={countChipClass}>
                  更新于 <span class={countChipValueClass}>{form.updatedAt}</span>
                </span>
              ) : null,
            actions: () => (
              <>
                {dirty.value ? <span class="self-center text-xs text-foreground-secondary">有未保存的修改</span> : null}
                <Button disabled={!dirty.value || loading.value} onClick={handleReset}>
                  重置
                </Button>
                <Button
                  type="primary"
                  loading={saving.value}
                  disabled={!dirty.value || loading.value}
                  onClick={handleSave}
                >
                  保存设置
                </Button>
              </>
            ),
            default: () => (
              <div class="min-h-0 flex-1 overflow-auto" v-loading={loading.value} element-loading-text="加载中…">
                {renderSection('基本信息', '用于站点展示与登录页署名', [
                  renderRow(
                    '站点名称',
                    '显示在浏览器标题与登录页',
                    <ElInput v-model={form.siteName} placeholder="请输入站点名称" />,
                    true,
                  ),
                  renderRow(
                    '站点 Logo',
                    '可直接访问的图片地址；留空时使用默认图标',
                    <ElInput v-model={form.logo} clearable placeholder="https://… 或 /static/logo.png" />,
                  ),
                  renderRow(
                    '页脚文字',
                    '显示在登录页底部的版权信息',
                    <ElInput v-model={form.footer} clearable placeholder="如 © 2026 Free Code. All rights reserved." />,
                  ),
                  renderRow(
                    'ICP 备案号',
                    '展示在登录页页脚，留空则不显示',
                    <ElInput v-model={form.icp} clearable placeholder="如 京ICP备00000000号" />,
                  ),
                ])}
                {renderSection('功能开关', '控制注册入口与页面发布前的审核流程', [
                  renderRow('开放注册', '关闭后登录页不展示注册入口', <ElSwitch v-model={form.enableRegister} />),
                  renderRow('页面审核', '开启后页面发布前需要审核通过', <ElSwitch v-model={form.enableReview} />),
                ])}
                {renderSection('默认配置', '新用户首次进入时的界面偏好', [
                  renderRow(
                    '默认主题',
                    '新用户首次进入时使用的主题',
                    <ElSelect v-model={form.theme} class="w-full!">
                      <ElOption label="浅色" value="light" />
                      <ElOption label="深色" value="dark" />
                    </ElSelect>,
                  ),
                  renderRow(
                    '默认语言',
                    '新用户首次进入时使用的界面语言',
                    <ElSelect v-model={form.language} class="w-full!">
                      <ElOption label="简体中文" value="zh-CN" />
                      <ElOption label="English" value="en-US" />
                    </ElSelect>,
                  ),
                ])}
              </div>
            ),
          }}
        </ListPanel>
      </Page>
    );
  },
});
