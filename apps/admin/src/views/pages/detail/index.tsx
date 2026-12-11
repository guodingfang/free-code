import { computed, defineComponent, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Button, Card, Page } from '@free-code/ui';
import AclDialog from '@/components/AclDialog';
import DetailSectionNav from '@/components/DetailSectionNav';
import EmptyState from '@/components/EmptyState';
import type { PageEnv } from '@free-code/types';
import { grantPageAclApi, getPageAclListApi, revokePageAclApi, type PageAclPermission } from '@/api';
import { cn } from '@/utils/cn';
import PageDetailHeader from './components/PageDetailHeader';
import DeployVersionDialog from './components/DeployVersionDialog';
import PublishDialog from '@/views/pages/components/PublishDialog';
import SaveAsTemplateDialog from './components/SaveAsTemplateDialog';
import ApisPanel from './components/panels/ApisPanel';
import BasicPanel from './components/panels/BasicPanel';
import DictsPanel from './components/panels/DictsPanel';
import InterceptorsPanel from './components/panels/InterceptorsPanel';
import StructurePanel from './components/panels/StructurePanel';
import StyleSetsPanel from './components/panels/StyleSetsPanel';
import VariablesPanel from './components/panels/VariablesPanel';
import VersionsPanel from './components/panels/VersionsPanel';
import { usePageDetail } from './composables/usePageDetail';
import { PAGE_ACL_OPTIONS, SECTION_META } from './constants';
import type { PageSectionDef, PageSectionKey } from './types';
import {
  emptyStateClass,
  footerClass,
  layoutClass,
  panelClass,
  sectionDescClass,
  sectionHeaderClass,
  sectionTitleClass,
  surfaceCardClass,
} from '@/style/detail-layout';

/** 页面详情聚合页：页面信息头 + 左侧分区导航 + 右侧只读内容面板 */
export default defineComponent({
  name: 'PageDetail',
  setup() {
    const route = useRoute();
    const router = useRouter();
    const pageId = String(route.params.id);

    const detail = usePageDetail(pageId);

    const sections = computed<PageSectionDef[]>(() => {
      const counts: Partial<Record<PageSectionKey, number>> = {
        versions: detail.versions.value.length,
        apis: detail.apiRows.value.length,
        variables: detail.variableRows.value.length,
        dicts: detail.dictRows.value.length,
        stylesets: detail.styleSetRows.value.length,
        structure: detail.structureRows.value.length,
      };
      return SECTION_META.map((section) => ({ ...section, count: counts[section.key] }));
    });

    const notFound = computed(() => detail.loaded.value && !detail.canView.value && !detail.schema.value);
    const forbidden = computed(() => detail.loaded.value && !detail.canView.value);

    const renderBody = () => {
      switch (detail.activeTab.value) {
        case 'basic':
          return (
            <BasicPanel
              meta={detail.meta.value}
              schema={detail.schema.value}
              moduleId={detail.moduleIdDraft.value}
              moduleOptions={detail.moduleOptions.value}
              moduleDirty={detail.moduleDirty.value}
              saving={detail.moduleSaving.value}
              editable={detail.canEdit.value}
              onUpdateModuleId={(value) => {
                detail.moduleIdDraft.value = value;
              }}
              onSaveModule={detail.saveModule}
            />
          );
        case 'versions':
          return (
            <VersionsPanel
              list={detail.versions.value}
              loading={detail.versionLoading.value}
              canRollback={detail.canRollback.value}
              canDeploy={detail.canPublish.value}
              onRollback={detail.rollback}
              onDeploy={detail.openDeployDialog}
            />
          );
        case 'interceptors':
          return (
            <InterceptorsPanel
              draft={detail.interceptorDraft.value}
              onUpdateDraft={(value) => {
                detail.interceptorDraft.value = value;
              }}
            />
          );
        case 'apis':
          return <ApisPanel list={detail.apiRows.value} />;
        case 'variables':
          return <VariablesPanel list={detail.variableRows.value} />;
        case 'dicts':
          return <DictsPanel list={detail.dictRows.value} />;
        case 'stylesets':
          return (
            <StyleSetsPanel
              list={detail.styleSetRows.value}
              loading={detail.styleSetLoading.value}
              hint={detail.styleSetHint.value}
            />
          );
        case 'structure':
          return <StructurePanel list={detail.structureRows.value} />;
        default:
          return null;
      }
    };

    onMounted(() => {
      detail.load();
    });

    return () => {
      const activeSection =
        sections.value.find((section) => section.key === detail.activeTab.value) || sections.value[0];
      return (
        <Page
          v-slots={{
            header: () => (
              <PageDetailHeader
                name={detail.pageName.value}
                status={detail.status.value}
                moduleName={detail.moduleName.value}
                pagePath={detail.pagePath.value}
                version={detail.version.value}
                author={detail.author.value}
                updatedAt={detail.updatedAt.value}
                publishing={detail.publishing.value}
                canEdit={detail.canEdit.value}
                canPublish={detail.canPublish.value}
                canDelete={detail.canDelete.value}
                canAcl={detail.canAcl.value}
                canCopy={detail.canCopy.value}
                canTemplate={detail.canTemplate.value}
                envPointers={detail.envPointers.value}
                onBack={() => router.push('/admin/pages')}
                onEdit={detail.edit}
                onPreview={detail.preview}
                onPublish={detail.openPublishDialog}
                onOffline={detail.offline}
                onCopy={detail.copy}
                onSaveAsTemplate={detail.saveAsTemplate}
                onAcl={detail.openAcl}
                onRemove={detail.remove}
              />
            ),
            default: () =>
              forbidden.value ? (
                <Card padding="0" class={surfaceCardClass}>
                  <div class={emptyStateClass}>
                    <EmptyState description="无权限查看该页面" hint="请联系页面所有者或管理员授予查看权限" />
                  </div>
                </Card>
              ) : (
                <div class={layoutClass}>
                  <DetailSectionNav
                    sections={sections.value}
                    activeTab={detail.activeTab.value}
                    onSelect={(key) => {
                      detail.activeTab.value = key as PageSectionKey;
                    }}
                  />

                  <Card padding="0" class={cn(surfaceCardClass, 'flex-1 min-w-0')}>
                    <div class={panelClass} v-loading={detail.loading.value}>
                      <div class={sectionHeaderClass}>
                        <div>
                          <div class={sectionTitleClass}>{activeSection.label}</div>
                          <div class={sectionDescClass}>{activeSection.description}</div>
                        </div>
                      </div>
                      {notFound.value ? (
                        <div class={emptyStateClass}>
                          <EmptyState description="页面不存在或已被删除" hint="请返回页面管理确认页面状态" />
                        </div>
                      ) : (
                        renderBody()
                      )}
                      {!notFound.value && detail.activeTab.value === 'interceptors' && detail.canEdit.value && (
                        <div class={footerClass}>
                          <Button
                            type="primary"
                            loading={detail.interceptorSaving.value}
                            disabled={!detail.interceptorDirty.value}
                            onClick={detail.saveInterceptors}
                          >
                            保存请求拦截器
                          </Button>
                        </div>
                      )}
                    </div>
                  </Card>

                  <AclDialog
                    v-model={detail.aclDialogVisible.value}
                    title="页面权限"
                    resourceId={pageId}
                    permissions={PAGE_ACL_OPTIONS}
                    list={getPageAclListApi}
                    grant={(payload) =>
                      grantPageAclApi({
                        pageId,
                        subjectType: payload.subjectType,
                        subjectId: payload.subjectId,
                        permission: payload.permission as PageAclPermission,
                      })
                    }
                    revoke={revokePageAclApi}
                    onChanged={detail.loadAcl}
                  />

                  <SaveAsTemplateDialog
                    v-model={detail.templateDialogVisible.value}
                    pageId={pageId}
                    pageName={detail.pageName.value}
                    pageDescription={detail.meta.value?.description || ''}
                  />

                  <PublishDialog
                    modelValue={detail.publishDialogVisible.value}
                    version={detail.version.value}
                    envPointers={detail.envPointers.value}
                    loading={detail.publishing.value}
                    onUpdate:modelValue={(value: boolean) => {
                      detail.publishDialogVisible.value = value;
                    }}
                    onConfirm={(env: PageEnv, version: string) => detail.publish(env, version)}
                  />

                  <DeployVersionDialog
                    modelValue={detail.deployTarget.value !== null}
                    record={detail.deployTarget.value}
                    envPointers={detail.envPointers.value}
                    loading={detail.deploying.value}
                    onUpdate:modelValue={(value: boolean) => {
                      if (!value) detail.closeDeployDialog();
                    }}
                    onConfirm={detail.deploy}
                  />
                </div>
              ),
          }}
        />
      );
    };
  },
});
