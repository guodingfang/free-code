import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElOption, ElSelect, ElTag } from 'element-plus';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import RefreshCw from '~icons/lucide/refresh-cw';
import Sparkles from '~icons/lucide/sparkles';
import Trash2 from '~icons/lucide/trash-2';
import UploadIcon from '~icons/lucide/upload';
import type { ModuleItem } from '@free-code/types';
import { Button } from '@free-code/ui';
import DetailDialog from '@/components/DetailDialog';
import { codeChipClass } from '@/style/detail-layout';
import { INGEST_STATUS_LABEL, INGEST_STATUS_TAG, STATUS_LABEL, STATUS_TAG } from '../../../constants';
import DocumentFormDialog from '../DocumentFormDialog';
import DocumentLinkDialog from '../DocumentLinkDialog';
import DocumentUploadDialog from '../DocumentUploadDialog';
import { useDocumentDetail } from './composables/useDocumentDetail';
import type { DocumentSectionKey } from './constants';
import ChunksPanel from './panels/ChunksPanel';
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
    const renderSectionActions = () => {
      if (!state.detail.value) return null;
      switch (state.activeSection.value) {
        case 'overview':
          return (
            <Button onClick={() => state.openForm('edit')}>
              <Pencil />
              编辑元数据
            </Button>
          );
        case 'versions':
          return (
            <>
              <Button onClick={() => (state.uploadVisible.value = true)}>
                <UploadIcon />
                上传新版本
              </Button>
              <Button type="primary" onClick={() => state.openForm('append')}>
                <Plus />
                追加版本
              </Button>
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
              <Button onClick={state.handleReindex}>
                <RefreshCw />
                重建索引
              </Button>
              <Button loading={state.embeddingRebuilding.value} onClick={state.handleRebuildEmbedding}>
                <Sparkles />
                重建向量
              </Button>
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
          return (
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
          );
        case 'suggestions':
          return (
            <>
              <Button loading={state.suggestionState.loading} onClick={() => state.loadSuggestions()}>
                <RefreshCw />
                刷新
              </Button>
              <Button
                type="primary"
                loading={state.suggestionRebuilding.value}
                onClick={state.handleRebuildSuggestions}
              >
                <Sparkles />
                重新抽取
              </Button>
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
            <OverviewPanel detail={detail} moduleName={state.moduleName} sourceDetail={state.sourceDetail.value} />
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
              onToggle={state.toggleChunk}
              onCopy={state.copyChunk}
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
          title={state.title.value}
          sections={state.sections.value}
          activeKey={state.activeSection.value}
          loading={state.loading.value}
          ready={Boolean(state.detail.value)}
          emptyText="文档不存在或已删除"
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
            ),
            default: () => renderBody(),
          }}
        </DetailDialog>

        <DocumentFormDialog
          v-model={state.formVisible.value}
          mode={state.formMode.value}
          document={state.detail.value}
          currentVersion={state.detail.value?.currentVersion?.version ?? 0}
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
