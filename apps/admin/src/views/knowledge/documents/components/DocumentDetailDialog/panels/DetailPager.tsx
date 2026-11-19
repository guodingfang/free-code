import { defineComponent, PropType, reactive, watchEffect } from 'vue';
import { Pagination } from '@free-code/ui';
import { DETAIL_PAGE_SIZES } from '../../../../constants';
import { pagerBarClass } from '@/style/detail-layout';

/**
 * 详情面板的分页条。
 *
 * 必须用 `@free-code/ui` 的 `Pagination`（内部 `v-model:current-page` / `v-model:page-size`）：
 * 直接在 JSX 里手写 `<ElPagination currentPage=... />` 只传了初始值，EP 拿不到受控状态，
 * 整块会渲染成空注释节点——表现就是「只有 10 条、也没有翻页」。
 *
 * 它同时是**固定页脚**：列表在自己内部的滚动区里滚，页脚不动，长列表才看得到「共 104 条」。
 */
export default defineComponent({
  name: 'DetailPager',
  props: {
    page: { type: Number, default: 1 },
    total: { type: Number, default: 0 },
    pageSize: { type: Number, default: 20 },
  },
  emits: ['pageChange', 'pageSizeChange'],
  setup(props, { emit }) {
    const model = reactive({ page: props.page, total: props.total, pageSize: props.pageSize });

    watchEffect(() => {
      model.page = props.page;
      model.total = props.total;
      model.pageSize = props.pageSize;
    });

    return () => (
      <div class={pagerBarClass}>
        <Pagination
          modelValue={model}
          pageSizes={DETAIL_PAGE_SIZES}
          layout="total, sizes, prev, pager, next, jumper"
          onChange={(page: number, pageSize: number) => {
            if (pageSize !== props.pageSize) emit('pageSizeChange', pageSize);
            if (page !== props.page) emit('pageChange', page);
          }}
        />
      </div>
    );
  },
});
