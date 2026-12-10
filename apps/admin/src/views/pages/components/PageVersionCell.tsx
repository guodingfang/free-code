import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';
import type { PageEnv, PageEnvPointer, PageVersionValue } from '@free-code/types';
import { PAGE_ENVS, PAGE_ENV_LABELS } from '@free-code/types';
import { formatPageVersion } from '@free-code/utils';
import { PAGE_ENV_TAG } from '@/views/pages/constants';

/**
 * 页面版本：一行里从左到右是「开发 → 测试 → 预发布 → 生产」各自当前的版本。
 * 工作副本版本就是开发环境的版本（渲染器 env=dev 直接读它），所以第一段固定是开发；
 * 拆成两行会撑高行高，统一压成一行，环境仍用原来的徽标（配色与详情页一致）。
 */

export default defineComponent({
  name: 'PageVersionCell',
  props: {
    /** 工作副本版本（PageMeta.version），即开发环境版本 */
    version: { type: [Number, String] as PropType<PageVersionValue | null>, default: null },
    /** 各环境当前指向的版本；未部署为 []，接口没返回为 null */
    envs: { type: Array as PropType<PageEnvPointer[] | null>, default: null },
  },
  setup(props) {
    return () => {
      const pointers = props.envs ?? [];
      const devText = formatPageVersion(props.version);
      const fullText = [
        `开发 ${devText}`,
        ...PAGE_ENVS.map((env) => pointers.find((pointer) => pointer.env === env))
          .filter((pointer): pointer is PageEnvPointer => Boolean(pointer))
          .map((pointer) => `${PAGE_ENV_LABELS[pointer.env]} ${formatPageVersion(pointer.version)}`),
      ].join(' · ');

      return (
        <span class="flex items-center gap-1 overflow-hidden whitespace-nowrap" title={fullText}>
          {/* 开发读的是工作副本、没有环境指针，配色用中性 info 与三个部署环境区分 */}
          <ElTag size="small" type="info">
            {`开发 ${devText}`}
          </ElTag>
          {PAGE_ENVS.map((env) => {
            const pointer = pointers.find((item) => item.env === env);
            if (!pointer) return null;
            return (
              <ElTag key={env} size="small" type={PAGE_ENV_TAG[env] as any}>
                {PAGE_ENV_LABELS[env]} {formatPageVersion(pointer.version)}
              </ElTag>
            );
          })}
          {pointers.length ? null : (
            <span class="shrink-0 text-[11px] leading-4 text-foreground-secondary">未发布</span>
          )}
        </span>
      );
    };
  },
});
