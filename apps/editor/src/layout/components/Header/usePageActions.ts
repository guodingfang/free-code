import { computed, h, onMounted, ref, toRaw } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { openWithTicket } from '@free-code/utils/authTicket';
import { describePublishVersion } from '@free-code/utils';
import { PAGE_ENV_LABELS, PAGE_ENVS, resolvePreviewEnvs } from '@free-code/types';
import type { PageEnv, PageVersionRecord, PageVersionValue, PreviewEnv } from '@free-code/types';
import { usePageStore, useUserStore } from '@free-code/store';
import { getPageVersionsApi, publishPageApi, savePageSchemaApi } from '@/api';
import { isPageDirty, markPageClean } from '@/composables/pageDirty';
import { reportAdoptionOnSave } from '@/ai/agent/adoptionReporter';
import type { AdoptionMemory } from '@/api/modules/adoption';
import {
  currentComposite,
  isCompositeEditing,
  leaveCompositeEditing,
  saveCompositeContent,
} from '@/composables/compositeEditing';
import {
  currentTemplate,
  isTemplateEditing,
  leaveTemplateEditing,
  saveTemplateContent,
} from '@/composables/templateEditing';

/** 预览跳转 renderer（管理端同源路径经 vite proxy；独立启动走环境变量配置的绝对地址） */
const rendererBase = (import.meta.env.VITE_RENDERER_URL as string) || 'http://192.168.9.123:9540';

function showAdoptionMemories(memories: AdoptionMemory[]): void {
  if (!memories.length) return;
  ElMessage({
    type: 'success',
    duration: 6000,
    showClose: true,
    message: h('div', { class: 'flex flex-col gap-1' }, [
      h('div', `本次生成参考了 ${memories.length} 条记忆`),
      h(
        'div',
        { class: 'text-[11px] leading-4 text-foreground-secondary' },
        memories.map((memory) => memory.title || memory.id).join('；'),
      ),
    ]),
  });
}

/** 发布弹窗展示的「环境 → 当前版本」，由 versions[].envs 反推 */
export interface PublishEnvPointer {
  env: PageEnv;
  version: PageVersionValue;
}

/**
 * 顶栏页面动作：保存 / 发布 / 预览；pageId 在 setup 期求值一次，无响应性。
 */
export const usePageActions = () => {
  const pageStore = usePageStore();
  const userStore = useUserStore();
  const route = useRoute();
  const pageId = (route.query.pageId as string) || '';
  /** 组合组件内容编辑：画布是组件资产而不是页面，保存 / 发布语义都要换 */
  const compositeEditing = computed(() => isCompositeEditing());
  /** 模板编辑：画布是模板 schema，保存写回模板，同样没有发布 */
  const templateEditing = computed(() => isTemplateEditing());
  /** 两者都是「资产编辑」：都没有工作副本 / 发布 / 预览，保存写回各自资源 */
  const assetEditing = computed(() => compositeEditing.value || templateEditing.value);

  const saving = ref(false);
  const publishing = ref(false);
  /** 发布弹窗：发布 = 生成新版本并把**一个**环境指针指过去，必须先选目标环境 */
  const publishDialogVisible = ref(false);

  const versions = ref<PageVersionRecord[]>([]);

  /** 可预览环境：开发环境始终可用，其余看版本记录里是否有环境指针 */
  const previewEnvs = computed<PreviewEnv[]>(() =>
    resolvePreviewEnvs(versions.value.flatMap((version) => version.envs)),
  );

  /** 环境指针只能从 versions[].envs 反推，不能拿「最新版本」代替某个环境的版本 */
  const envPointers = computed<PublishEnvPointer[]>(() =>
    PAGE_ENVS.flatMap((env) => {
      const record = versions.value.find((version) => version.envs.includes(env));
      return record ? [{ env, version: record.version }] : [];
    }),
  );

  /** 工作副本版本号（弹窗里的「下一版」提示用）；没发布过就是 null */
  // 按 createdAt 取最近一次发布，不能按版本号数值取最大 —— 语义化后 1.10.0 会小于 1.9.0
  const latestVersion = computed<PageVersionValue | null>(() => {
    const latest = versions.value.reduce<PageVersionRecord | null>(
      (max, record) => (max === null || record.createdAt > max.createdAt ? record : max),
      null,
    );
    return latest?.version ?? null;
  });

  /** 版本记录取不到时保留上次结果：宁可少给选项，也不打开没部署过的环境。 */
  const loadVersions = async () => {
    if (!pageId) return;
    try {
      versions.value = await getPageVersionsApi(pageId);
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示
    }
  };

  onMounted(() => {
    void loadVersions();
  });

  /** 保存：组合组件内容编辑模式写回资产 content，否则序列化画布真值写回页面工作副本 */
  const handleSave = async () => {
    if (saving.value) return;
    saving.value = true;
    try {
      if (isTemplateEditing()) {
        const saved = await saveTemplateContent();
        if (saved) ElMessage.success('已保存模板');
        // 后端原文靠 errorMessageResponseInterceptor 提示，这里只是兜底文案
        else ElMessage.error('保存失败');
        return;
      }
      if (isCompositeEditing()) {
        const saved = await saveCompositeContent();
        if (saved) ElMessage.success('已保存组件内容');
        // 后端原文靠 errorMessageResponseInterceptor 提示，这里只是兜底文案
        else ElMessage.error('保存失败');
        return;
      }
      if (!pageId) return;
      const schema = JSON.parse(JSON.stringify(toRaw(pageStore.buildPageSnapshot())));
      // moduleName 来自 modules/detail 的只读展示字段，不写回页面 JSON：
      // 落库只会有模块改名后留下的旧名字。
      delete schema.moduleName;
      const meta = await savePageSchemaApi({ pageId, schema });
      if (meta) {
        // 采用率埋点：必须在 markPageClean 之前读快照，否则基线被刷新后判不出有没有改过
        void reportAdoptionOnSave(pageId)
          .then((reported) => showAdoptionMemories(reported?.memories ?? []))
          .catch(() => undefined);
        // 保存成功即刷新脏基线：Agent 写当前页前的「有未保存修改」提示依赖它
        markPageClean();
        ElMessage.success('已保存');
      }
      // 后端原文要靠 preset-interceptors 的失败判定修好后由 errorMessageResponseInterceptor 弹出，
      // 这里只是兜底文案
      else ElMessage.error('保存失败');
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示
    } finally {
      saving.value = false;
    }
  };

  /** 打开发布弹窗：目标环境在弹窗里选，打开时刷新一次指针（别处可能刚发过） */
  const openPublishDialog = () => {
    if (isCompositeEditing() || !pageId || publishing.value) return;
    publishDialogVisible.value = true;
    void loadVersions();
  };

  /** 发布：版本 +1 + 快照，只挪目标环境指针，其它环境不动 */
  const handlePublish = async (env: PageEnv, version: string) => {
    if (isCompositeEditing() || !pageId || publishing.value) return;
    publishing.value = true;
    try {
      const published = await publishPageApi(pageId, env, version);
      const notice = describePublishVersion(version, published.version, PAGE_ENV_LABELS[env]);
      if (notice.mismatch) ElMessage.warning(notice.text);
      else ElMessage.success(notice.text);
      publishDialogVisible.value = false;
      // 新指针可能解锁该环境的预览菜单
      await loadVersions();
    } catch {
      // 传输层错误已由 errorMessageResponseInterceptor 提示；弹窗保持打开便于重试
    } finally {
      publishing.value = false;
    }
  };

  /** 预览带票据打开 renderer；env=dev 是工作副本，其余环境只有版本指针指向时才可选。 */
  const handlePreview = (env: PreviewEnv = 'dev') => {
    if (isCompositeEditing() || !pageId) return;
    const envQuery = env === 'prod' ? '' : `&env=${env}`;
    void openWithTicket(`${rendererBase}/renderer?pageId=${pageId}${envQuery}`, () =>
      userStore.requestTicket('renderer'),
    );
  };

  /**
   * 退出内容编辑：未保存的改动没有落库，先确认；页面是从管理端新标签打开的，优先直接关窗，
   * 直接粘地址进来的场景下 close 被忽略，回退到编辑器首页。
   */
  /** 退出模板编辑：模板没有工作副本，未保存改动必须确认 */
  const handleExitTemplate = async () => {
    if (!isTemplateEditing()) return;
    if (isPageDirty()) {
      try {
        await ElMessageBox.confirm('模板有未保存的修改，确定退出吗？', '退出编辑', {
          type: 'warning',
          confirmButtonText: '放弃修改并退出',
          cancelButtonText: '继续编辑',
        });
      } catch {
        return;
      }
    }
    leaveTemplateEditing();
    window.close();
  };

  const handleExitComposite = async () => {
    if (!isCompositeEditing()) return;
    if (isPageDirty()) {
      try {
        await ElMessageBox.confirm('组合组件内容有未保存的修改，确定退出吗？', '退出编辑', {
          type: 'warning',
          confirmButtonText: '放弃修改并退出',
          cancelButtonText: '继续编辑',
        });
      } catch {
        return;
      }
    }
    leaveCompositeEditing();
    window.close();
    // 同一路由只改 query 不会重挂视图、bootstrap 不会重跑，画布会留着组件内容：
    // 关窗被浏览器忽略时整页回到编辑器首页
    window.location.assign('/editor');
  };

  return {
    pageId,
    compositeEditing,
    templateEditing,
    assetEditing,
    currentComposite,
    currentTemplate,
    handleExitComposite,
    handleExitTemplate,
    saving,
    publishing,
    publishDialogVisible,
    previewEnvs,
    envPointers,
    latestVersion,
    handleSave,
    openPublishDialog,
    handlePublish,
    handlePreview,
  };
};
