import { computed, shallowRef } from 'vue';
import { ElMessage } from 'element-plus';
import { usePageStore } from '@free-code/store';
import { getTemplateDetailApi, updateTemplateApi, type TemplateApi } from '@/api';
import { markPageClean } from './pageDirty';

/**
 * 模板编辑模式：把模板 schema 当成一份临时页面载入画布，
 * 保存写回模板（`/templates/update`）而不是页面工作副本。
 *
 * 与组合组件编辑同构（见 `compositeEditing.ts`）：模板本身没有「工作副本」概念，
 * 只能整份覆盖保存，所以离开前要拦一次未保存提示。
 */
const editingTemplate = shallowRef<TemplateApi.TemplateVO | null>(null);

export const currentTemplate = computed(() => editingTemplate.value);

export const isTemplateEditing = () => Boolean(editingTemplate.value);

/** 画布真值 → 模板 schema：`moduleId` 不属于模板内容 */
export function buildTemplateSchema(): Record<string, any> {
  const pageStore = usePageStore();
  const snapshot = JSON.parse(JSON.stringify(pageStore.buildPageSnapshot())) as Record<string, any>;
  // 模板没有归属页，这些页面级标识写进去只会污染模板
  delete snapshot.pageId;
  delete snapshot.pageName;
  delete snapshot.moduleName;
  return snapshot;
}

export function enterTemplateEditing(template: TemplateApi.TemplateVO) {
  editingTemplate.value = template;
  usePageStore().setPageData({
    ...(template.schema ?? {}),
    pageName: template.name,
    // 模板可能带模块上下文：不设的话模块 env / 拦截器取不到，画布里的接口会拼错地址
    moduleId: template.moduleId ?? undefined,
  } as Record<string, any>);
  markPageClean();
}

/** 关闭模式只清状态，画布内容由调用方的下一次 bootstrap 覆盖 */
export function leaveTemplateEditing() {
  editingTemplate.value = null;
}

export async function bootstrapTemplateEditor(templateId: string): Promise<TemplateApi.TemplateVO | null> {
  const template = await getTemplateDetailApi(templateId);
  if (!template) {
    ElMessage.error('模板不存在或加载失败');
    return null;
  }
  enterTemplateEditing(template);
  return template;
}

/** 写回 `/templates/update`：元数据原样带上，否则名称 / 描述会被清空 */
export async function saveTemplateContent(): Promise<boolean> {
  const template = editingTemplate.value;
  if (!template) return false;
  const updated = await updateTemplateApi({
    id: template.id,
    name: template.name,
    ...(template.description ? { description: template.description } : {}),
    ...(template.previewImg ? { previewImg: template.previewImg } : {}),
    schema: buildTemplateSchema() as TemplateApi.TemplateVO['schema'],
  });
  if (!updated) return false;
  editingTemplate.value = { ...template, ...updated };
  markPageClean();
  return true;
}
