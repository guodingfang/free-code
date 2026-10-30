import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { DataSource, RequestInterceptors } from '@free-code/types';
import type { ModuleDataSourceDraft } from '@free-code/ai/drafts';
import { cloneJson, isBodyMethod } from '@free-code/utils';
import { createDataSourceApi, updateDataSourceApi } from '@/api';
import { buildPayloadFromForm, createEmptyForm, formFromDataSource, formFromDraft } from '../utils';
import type { DataSourceForm } from '../types';

interface DataSourceFormOptions {
  /** 弹窗可见性（getter：composable 只在 setup 中创建一次） */
  visible: () => boolean;
  dataSource: () => DataSource | null;
  /** AI 生成的草稿：只用于新建，编辑已有数据源时忽略 */
  draft?: () => ModuleDataSourceDraft | null;
  onSaved: () => void;
  onClose: () => void;
}

/** 新建 / 编辑数据源弹窗的表单状态、初始化与保存 */
export const useDataSourceForm = (options: DataSourceFormOptions) => {
  const form = reactive<DataSourceForm>(createEmptyForm());
  const submitting = ref(false);
  const showMockPreview = ref(false);
  /** 本数据源前置/后置拦截器草稿（模块权威——页面引用该模块数据源时 wire 只读；静态/表达式不配置） */
  const interceptorsDraft = ref<RequestInterceptors | null>(null);

  const isEdit = () => !!options.dataSource();

  /**
   * body 型请求方法：与编辑器 `ApiDialog` 的 `isBodyMethod` 同口径（POST / PUT / DELETE）。
   * GET 没有请求体概念，只展示 Query 参数。
   */
  const bodyMethod = computed(() => isBodyMethod(form.method));

  // 每次打开按 dataSource / AI 草稿初始化表单（编辑填充 / 新建预填 / 空白新建）
  watch(options.visible, (visible) => {
    if (!visible) return;
    const dataSource = options.dataSource();
    const draft = dataSource ? null : (options.draft?.() ?? null);
    Object.assign(form, draft ? formFromDraft(draft) : formFromDataSource(dataSource));
    interceptorsDraft.value = dataSource?.interceptors ? cloneJson(dataSource.interceptors) : null;
    showMockPreview.value = false;
  });

  const mockPreviewContent = computed(() => {
    if (!form.mockDataText.trim()) return '未配置 mock 数据';
    try {
      return JSON.stringify(JSON.parse(form.mockDataText), null, 2);
    } catch {
      return form.mockDataText;
    }
  });

  const submit = async () => {
    if (!form.code.trim() || !form.name.trim()) {
      ElMessage.warning('请填写数据源编码和名称');
      return;
    }
    if (!form.moduleIds.length) {
      ElMessage.warning('请选择归属模块');
      return;
    }
    const payload = buildPayloadFromForm(form, interceptorsDraft.value, bodyMethod.value);
    submitting.value = true;
    try {
      if (isEdit()) {
        await updateDataSourceApi(options.dataSource()!.id, payload);
        ElMessage.success('已保存');
      } else {
        await createDataSourceApi(payload);
        ElMessage.success('数据源创建成功');
      }
      options.onSaved();
      options.onClose();
    } catch {
      /* 传输层错误已由 errorMessageResponseInterceptor 提示 */
    } finally {
      submitting.value = false;
    }
  };

  return {
    form,
    submitting,
    showMockPreview,
    interceptorsDraft,
    isEdit,
    isBodyMethod: bodyMethod,
    mockPreviewContent,
    submit,
  };
};
