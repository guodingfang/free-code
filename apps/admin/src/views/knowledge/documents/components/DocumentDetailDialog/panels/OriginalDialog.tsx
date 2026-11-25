import { computed, defineComponent, PropType, ref, watch } from 'vue';
import { ElEmpty } from 'element-plus';
import ChevronLeft from '~icons/lucide/chevron-left';
import LoaderCircle from '~icons/lucide/loader-circle';
import ChevronRight from '~icons/lucide/chevron-right';
import { Button, Dialog } from '@free-code/ui';
import { BlobFetchError, fetchAuthenticatedBlob, revokeBlobUrl } from '@free-code/utils';
import { documentOriginalUrl } from '@/api';
import { mutedClass } from '../../../../styles';

/**
 * 原页预览。图片必须走 fetch + blob：网关只认 Authorization 头，
 * `<img src>` 带不上，未认证时拿到的是 200 + JSON，只会显示破图。
 */
export default defineComponent({
  name: 'DocumentOriginalDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    documentId: { type: String, default: '' },
    version: { type: Number, default: undefined },
    /** 初始页（1 起）；不传表示看整份原件（PDF / 图片） */
    page: { type: Number, default: 0 },
    /** 总页数；为 0 时隐藏翻页 */
    pageCount: { type: Number, default: 0 },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const loading = ref(false);
    const errorText = ref('');
    const objectUrl = ref('');
    const currentPage = ref(props.page);

    const close = () => emit('update:modelValue', false);
    const hasPager = computed(() => props.pageCount > 1);
    const canPrev = computed(() => currentPage.value > 1);
    const canNext = computed(() => currentPage.value < props.pageCount);

    const release = () => {
      revokeBlobUrl(objectUrl.value);
      objectUrl.value = '';
    };

    const load = async () => {
      if (!props.documentId) return;
      release();
      errorText.value = '';
      loading.value = true;
      try {
        const result = await fetchAuthenticatedBlob(
          documentOriginalUrl({
            documentId: props.documentId,
            version: props.version,
            page: currentPage.value > 0 ? currentPage.value : undefined,
          }),
        );
        objectUrl.value = result.objectUrl;
      } catch (error) {
        errorText.value = error instanceof BlobFetchError ? error.message : '原页加载失败，可能已删除或无权访问';
      } finally {
        loading.value = false;
      }
    };

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) {
          release();
          return;
        }
        // 每次打开都从入口带上来的页码开始，不沿用上一次的位置
        currentPage.value = props.page;
        void load();
      },
    );

    const goTo = (page: number) => {
      if (page < 1 || (props.pageCount && page > props.pageCount)) return;
      currentPage.value = page;
      void load();
    };

    return () => (
      <Dialog
        modelValue={props.modelValue}
        title={currentPage.value > 0 ? `查看原页 · 第 ${currentPage.value} 页` : '查看原件'}
        width="min(1080px, 92vw)"
        contentHeight="76vh"
        appendToBody
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
      >
        {{
          default: () => (
            <div class="flex h-full min-h-0 flex-col gap-3">
              <div class="flex min-h-0 flex-1 items-center justify-center overflow-auto rounded-base border border-border-light bg-background-subtle/40 p-3">
                {loading.value ? (
                  <span class="flex flex-col items-center gap-2">
                    <LoaderCircle class="size-6 animate-spin text-primary" />
                    <span class={mutedClass}>正在加载原页…</span>
                  </span>
                ) : errorText.value ? (
                  <ElEmpty description={errorText.value} />
                ) : objectUrl.value ? (
                  <img src={objectUrl.value} alt="原页" class="max-h-full max-w-full object-contain" />
                ) : null}
              </div>
              {hasPager.value ? (
                <div class="flex shrink-0 items-center justify-between gap-2">
                  <span class={mutedClass}>
                    第 {currentPage.value} / {props.pageCount} 页
                  </span>
                  <div class="flex items-center gap-2">
                    <Button disabled={!canPrev.value || loading.value} onClick={() => goTo(currentPage.value - 1)}>
                      <ChevronLeft class="size-3.5" />
                      上一页
                    </Button>
                    <Button disabled={!canNext.value || loading.value} onClick={() => goTo(currentPage.value + 1)}>
                      下一页
                      <ChevronRight class="size-3.5" />
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          ),
          footer: () => (
            <div class="flex items-center justify-end">
              <Button onClick={close}>关闭</Button>
            </div>
          ),
        }}
      </Dialog>
    );
  },
});
