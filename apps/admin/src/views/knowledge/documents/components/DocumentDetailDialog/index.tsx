import { defineComponent, ref } from 'vue';
import type { PropType } from 'vue';
import { ElOption, ElSelect, ElTag } from 'element-plus';
import Lock from '~icons/lucide/lock';
import FileImage from '~icons/lucide/file-image';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import Sparkles from '~icons/lucide/sparkles';
import Trash2 from '~icons/lucide/trash-2';
import UploadIcon from '~icons/lucide/upload';
import type { ModuleItem } from '@free-code/types';
import { Button } from '@free-code/ui';
import { getDocumentAclListApi, grantDocumentAclApi, revokeDocumentAclApi, type DocumentAclPermission } from '@/api';
import AclDialog from '@/components/AclDialog';
import DetailDialog from '@/components/DetailDialog';
import { hasAuth } from '@/router/utils/auth';
import { codeChipClass } from '@/style/detail-layout';
import {
  DOCUMENT_ACL_OPTIONS,
  INGEST_STATUS_LABEL,
  INGEST_STATUS_TAG,
  STATUS_LABEL,
  STATUS_TAG,
} from '../../../constants';
import DocumentFormDialog from '../DocumentFormDialog';
import DocumentLinkDialog from '../DocumentLinkDialog';
import DocumentUploadDialog from '../DocumentUploadDialog';
import { useDocumentDetail } from './composables/useDocumentDetail';
import type { DocumentSectionKey } from './constants';

/** 这些分区把分页条当固定页脚：正文区不整体滚动，由面板内部滚动 */
const FIXED_FOOTER_SECTIONS = new Set<DocumentSectionKey>(['chunks', 'suggestions', 'versions']);
import ChunksPanel from './panels/ChunksPanel';
import OriginalDialog from './panels/OriginalDialog';
import ContentPanel from './panels/ContentPanel';
import LinksPanel from './panels/LinksPanel';
import OverviewPanel from './panels/OverviewPanel';
import SuggestionsPanel from './panels/SuggestionsPanel';
import VersionsPanel from './panels/VersionsPanel';

export default defineComponent({
  name: 'DocumentDetailDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    documentId: { type: String, default: '' },
    modules: { type: Array as PropType<ModuleItem[]>, default: () => [] },
    tagOptions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'changed'],
  setup(props, { emit }) {
    const state = useDocumentDetail({
      visible: () => props.modelValue,
      documentId: () => props.documentId,
      modules: () => props.modules,
      onChanged: () => emit('changed'),
      onDeleted: () => emit('update:modelValue', false),
    });

    /** 分区级操作统一放在右面板头部，页脚只留全局操作 */
    const canUpload = hasAuth('knowledge:doc:upload');
    const canUpdate = hasAuth('knowledge:doc:update');
    const canDelete = hasAuth('knowledge:doc:delete');
    const canAcl = hasAuth('knowledge:doc:acl');
    const aclVisible = ref(false);

    /** 分区动作按各自的功能权限码收：只读用户仍要能切版本、复制正文、刷新候选 */
    const renderSectionActions = () => {
      if (!state.detail.value) return null;
      switch (state.activeSection.value) {
        case 'overview':
          return (
            <>
              {state.canViewOriginal.value ? (
                <Button onClick={() => state.openOriginal(0)}>
                  <FileImage />
                  查看原件
                </Button>
              ) : null}
              {canUpdate ? (
                <Button onClick={() => state.openForm('edit')}>
                  <Pencil />
                  编辑元数据
                </Button>
              ) : null}
            </>
          );
        case 'versions':
          return (
            <>
              {canUpload ? (
                <Button onClick={() => (state.uploadVisible.value = true)}>
                  <UploadIcon />
                  上传新版本
                </Button>
              ) : null}
              {canUpdate ? (
                <Button type="primary" onClick={() => state.openForm('append')}>
                  <Plus />
                  追加版本
                </Button>
              ) : null}
            </>
          );
        case 'chunks':
          return (
            <>
              <ElSelect
                v-model={state.chunkState.version}
                class="w-28!"
                placeholder="版本"
                onChange={() => {
                  state.chunkState.page = 1;
                  state.loadChunks();
                }}
              >
                {(state.detail.value.versions || []).map((version) => (
                  <ElOption key={version.version} label={`v${version.version}`} value={version.version} />
                ))}
              </ElSelect>
              {canUpdate ? (
                <>
                  <Button onClick={state.handleReindex}>
                    <RefreshCw />
                    重建索引
                  </Button>
                  <Button loading={state.embeddingRebuilding.value} onClick={state.handleRebuildEmbedding}>
                    <Sparkles />
                    重建向量
                  </Button>
                </>
              ) : null}
            </>
          );
        case 'content':
          return (
            <>
              <ElSelect v-model={state.contentState.version} class="w-28!" placeholder="版本">
                {(state.detail.value.versions || []).map((version) => (
                  <ElOption key={version.version} label={`v${version.version}`} value={version.version} />
                ))}
              </ElSelect>
              <Button disabled={!state.contentState.text} onClick={state.copyContent}>
                复制
              </Button>
            </>
          );
        case 'links':
          return canUpdate ? (
            <>
              <Button onClick={() => state.openLink('page')}>
                <Plus />
                关联页面
              </Button>
              <Button onClick={() => state.openLink('metric')}>
                <Plus />
                关联指标
              </Button>
            </>
          ) : null;
        case 'suggestions':
          return (
            <>
              <Button loading={state.suggestionState.loading} onClick={() => state.loadSuggestions()}>
                <RefreshCw />
                刷新
              </Button>
              {canUpdate ? (
                <Button
                  type="primary"
                  loading={state.suggestionRebuilding.value}
                  onClick={state.handleRebuildSuggestions}
                >
                  <Sparkles />
                  重新抽取
                </Button>
              ) : null}
            </>
          );
        default:
          return null;
      }
    };

    const renderBody = () => {
      const detail = state.detail.value;
      if (!detail) return null;
      switch (state.activeSection.value) {
        case 'overview':
          return (
            <OverviewPanel
              detail={detail}
              moduleName={state.moduleName}
              sourceDetail={state.sourceDetail.value}
              isOcr={state.isOcrDocument.value}
              pageCount={state.pageCount.value ?? undefined}
            />
          );
        case 'versions':
          return (
            <VersionsPanel
              list={state.versionState.list}
              loading={state.versionState.loading}
              total={state.versionState.total}
              page={state.versionState.page}
              pageSize={state.versionState.pageSize}
              currentVersion={detail.currentVersion?.version ?? 0}
              onPageChange={state.changeVersionPage}
              onPageSizeChange={state.changeVersionPageSize}
              onShowChunks={state.showChunksOf}
            />
          );
        case 'chunks':
          return (
            <ChunksPanel
              list={state.chunkState.list}
              loading={state.chunkState.loading}
              total={state.chunkState.total}
              page={state.chunkState.page}
              pageSize={state.chunkState.pageSize}
              expandedIds={state.expandedChunkIds.value}
              onPageChange={state.changeChunkPage}
              onPageSizeChange={state.changeChunkPageSize}
              onToggle={state.toggleChunk}
              onCopy={state.copyChunk}
              onOpenPage={(page: number) => state.openOriginal(page)}
            />
          );
        case 'content':
          return (
            <ContentPanel
              text={state.contentState.text}
              loading={state.contentState.loading}
              version={state.contentState.version}
              view={state.contentState.view}
              onUpdate:view={(view: 'preview' | 'source') => {
                state.contentState.view = view;
              }}
            />
          );
        case 'links':
          return (
            <LinksPanel
              links={state.links.value}
              loading={state.linksLoading.value}
              onUnbind={state.handleDeleteLink}
            />
          );
        case 'suggestions':
          return (
            <SuggestionsPanel
              list={state.suggestionState.list}
              loading={state.suggestionState.loading}
              total={state.suggestionState.total}
              page={state.suggestionState.page}
              pageSize={state.suggestionState.pageSize}
              currentVersion={detail.currentVersion?.version ?? 0}
              onPageChange={state.changeSuggestionPage}
              onPageSizeChange={state.changeSuggestionPageSize}
            />
          );
        default:
          return null;
      }
    };

    return () => (
      <>
        <DetailDialog
          modelValue={props.modelValue}
          /* 切块 / 待建指标 / 版本自己管滚动与固定页脚，正文区不能再套一层滚动 */
          tableBody={FIXED_FOOTER_SECTIONS.has(state.activeSection.value)}
          title={state.title.value}
          sections={state.sections.value}
          activeKey={state.activeSection.value}
          loading={state.loading.value}
          ready={Boolean(state.detail.value)}
          emptyText={state.forbidden.value ? '无权限查看该文档' : '文档不存在或已删除'}
          emptyHint={state.forbidden.value ? '请联系文档所有者或管理员授予查看权限' : '请返回文档列表确认文档状态'}
          onSelect={(key) => {
            state.activeSection.value = key as DocumentSectionKey;
          }}
          onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        >
          {{
            header: () =>
              state.detail.value ? (
                <div class="flex min-w-0 flex-col gap-2 pr-10">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">
                      {state.title.value}
                    </span>
                    <ElTag size="small" type={STATUS_TAG[state.detail.value.status] || 'info'}>
                      {STATUS_LABEL[state.detail.value.status] || state.detail.value.status}
                    </ElTag>
                    <ElTag
                      size="small"
                      type={INGEST_STATUS_TAG[state.detail.value.currentVersion?.ingestStatus || ''] || 'info'}
                    >
                      {INGEST_STATUS_LABEL[state.detail.value.currentVersion?.ingestStatus || ''] ||
                        state.detail.value.currentVersion?.ingestStatus}
                    </ElTag>
                  </div>
                  <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-foreground-secondary">
                    <span class={codeChipClass}>{state.detail.value.code}</span>
                    <span>模块：{state.moduleName(state.detail.value.moduleId)}</span>
                    <span>当前 v{state.detail.value.currentVersion?.version}</span>
                    <span>切块 {state.detail.value.currentVersion?.chunkCount ?? 0}</span>
                  </div>
                </div>
              ) : (
                <div class="pr-10">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-[17px] font-semibold leading-6 text-foreground-emphasis">
                      {state.title.value}
                    </span>
                  </div>
                </div>
              ),
            actions: () => renderSectionActions(),
            navFooter: () => (
              <>
                {canAcl ? (
                  <Button
                    link
                    class="w-full! justify-start! px-2.5!"
                    disabled={!state.detail.value}
                    onClick={() => (aclVisible.value = true)}
                  >
                    <Lock />
                    权限
                  </Button>
                ) : null}
                {canDelete ? (
                  <Button
                    link
                    type="danger"
                    class="w-full! justify-start! px-2.5!"
                    disabled={!state.detail.value}
                    onClick={state.removeDocument}
                  >
                    <Trash2 />
                    删除文档
                  </Button>
                ) : null}
              </>
            ),
            default: () => renderBody(),
          }}
        </DetailDialog>

        <AclDialog
          v-model={aclVisible.value}
          title="文档权限"
          resourceId={props.documentId}
          permissions={DOCUMENT_ACL_OPTIONS}
          list={getDocumentAclListApi}
          grant={(payload) =>
            grantDocumentAclApi({
              documentId: props.documentId,
              subjectType: payload.subjectType,
              subjectId: payload.subjectId,
              permission: payload.permission as DocumentAclPermission,
            })
          }
          revoke={revokeDocumentAclApi}
        />

        <OriginalDialog
          v-model={state.originalVisible.value}
          documentId={props.documentId}
          version={state.detail.value?.currentVersion?.version}
          page={state.originalPage.value}
          pageCount={state.pageCount.value ?? 0}
        />
        <DocumentFormDialog
          v-model={state.formVisible.value}
          mode={state.formMode.value}
          document={state.detail.value}
          modules={props.modules}
          tagOptions={props.tagOptions}
          onSaved={state.handleSaved}
        />
        <DocumentUploadDialog
          v-model={state.uploadVisible.value}
          mode="append"
          document={state.detail.value}
          modules={props.modules}
          tagOptions={props.tagOptions}
          onSaved={state.handleSaved}
        />
        <DocumentLinkDialog
          v-model={state.linkVisible.value}
          documentId={props.documentId}
          kind={state.linkKind.value}
          chunks={state.linkChunks.value}
          onSaved={state.handleSaved}
        />
      </>
    );
  },
});
