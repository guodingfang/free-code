import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElTag } from 'element-plus';
import ArrowLeft from '~icons/lucide/arrow-left';
import ChevronDown from '~icons/lucide/chevron-down';
import Copy from '~icons/lucide/copy';
import FileText from '~icons/lucide/file-text';
import { Button, Card, copyText } from '@free-code/ui';
import type { PageEnv, PageStatus, PageVersionValue, PreviewEnv } from '@free-code/types';
import { PAGE_ENVS, PAGE_ENV_LABELS, PREVIEW_ENV_LABELS, PREVIEW_ENVS } from '@free-code/types';
import { formatPageVersion } from '@free-code/utils';
import { PAGE_ENV_TAG, STATUS_LABEL, STATUS_TAG } from '@/views/pages/constants';
import type { PageEnvPointerRow } from '../types';
import {
  detailBackButtonClass,
  detailHeaderClass,
  detailIconClass,
  detailMetaClass,
  surfaceCardClass,
} from '@/style/detail-layout';

type HeaderCommand = 'copy' | 'template' | 'acl' | 'offlineAll' | 'remove';

/** 预览菜单：开发环境排最前（读当前工作副本，未发布也可看），其余按部署顺序 */
const PREVIEW_MENU_ORDER: PreviewEnv[] = [...PREVIEW_ENVS];

/** 页面详情信息头：返回、标题 / 状态 / 归属模块 / 环境版本，右侧是编辑、预览、发布与更多操作 */
export default defineComponent({
  name: 'PageDetailHeader',
  props: {
    name: { type: String, required: true },
    status: { type: String as PropType<PageStatus | null>, default: null },
    moduleName: { type: String, default: '' },
    /** 访问路径（模块内唯一）；空 = 未配置，只能用 pageId 访问 */
    pagePath: { type: String, default: '' },
    version: { type: [Number, String] as PropType<PageVersionValue | null>, default: null },
    author: { type: String, default: '—' },
    updatedAt: { type: String, default: '—' },
    publishing: { type: Boolean, default: false },
    /** 功能权限 ∧ 页面 ACL 的组合结果，由 composable 算好；header 只负责隐藏按钮 */
    canEdit: { type: Boolean, default: false },
    canPublish: { type: Boolean, default: false },
    canDelete: { type: Boolean, default: false },
    canAcl: { type: Boolean, default: false },
    canCopy: { type: Boolean, default: false },
    canTemplate: { type: Boolean, default: false },
    /** 各环境当前指向的版本，来自 versions[].envs */
    envPointers: { type: Array as PropType<PageEnvPointerRow[]>, default: () => [] },
    onBack: { type: Function as PropType<() => void>, required: true },
    onEdit: { type: Function as PropType<() => void>, required: true },
    onPreview: { type: Function as PropType<(env: PreviewEnv) => void>, required: true },
    onPublish: { type: Function as PropType<() => void>, required: true },
    onOffline: { type: Function as PropType<(env?: PageEnv) => void>, required: true },
    onCopy: { type: Function as PropType<() => void>, required: true },
    onSaveAsTemplate: { type: Function as PropType<() => void>, required: true },
    onAcl: { type: Function as PropType<() => void>, required: true },
    onRemove: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const handleCommand = (command: HeaderCommand) => {
      if (command === 'copy') props.onCopy();
      if (command === 'template') props.onSaveAsTemplate();
      if (command === 'acl') props.onAcl();
      if (command === 'offlineAll') props.onOffline();
      if (command === 'remove') props.onRemove();
    };

    const pointerVersion = (env: PreviewEnv): PageVersionValue | undefined =>
      props.envPointers.find((pointer) => pointer.env === env)?.version;

    const envMenuLabel = (env: PageEnv): string => {
      const version = pointerVersion(env);
      return version === undefined
        ? `${PAGE_ENV_LABELS[env]}环境`
        : `${PAGE_ENV_LABELS[env]}环境（${formatPageVersion(version)}）`;
    };

    /** 开发环境读工作副本，始终可预览；其余环境没有指针就是没部署过 */
    const previewAvailable = (env: PreviewEnv): boolean => {
      if (env === 'dev') return true;
      if (pointerVersion(env) !== undefined) return true;
      // 存量页面（迁移前发布）没有指针，按已发布放行
      return props.envPointers.length === 0 && props.status === 'published';
    };

    const previewMenuLabel = (env: PreviewEnv): string => {
      const version = env === 'dev' ? undefined : pointerVersion(env);
      return version === undefined
        ? `${PREVIEW_ENV_LABELS[env]}环境`
        : `${PREVIEW_ENV_LABELS[env]}环境（${formatPageVersion(version)}）`;
    };

    /** 有指针时只列已部署环境；存量页面（迁移前发布）没有指针，退回全部环境让用户自己选 */
    const offlineEnvs = (): PageEnv[] =>
      props.envPointers.length ? props.envPointers.map((pointer) => pointer.env) : [...PAGE_ENVS];

    /** 「更多」里没有任何可用项时整颗按钮隐藏，否则只读用户会看到一个空菜单 */
    const hasMoreActions = (): boolean =>
      props.canCopy ||
      props.canTemplate ||
      props.canAcl ||
      props.canDelete ||
      (props.status === 'published' && props.canPublish);

    return () => (
      <Card padding="16px 20px" class={surfaceCardClass}>
        <div class={detailHeaderClass}>
          <Button text icon={ArrowLeft} class={detailBackButtonClass} onClick={props.onBack}>
            返回列表
          </Button>
          <div class={detailIconClass}>
            <FileText class="size-5" />
          </div>
          <div class="flex min-w-0 flex-1 flex-col gap-1.5">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="truncate text-[19px] font-semibold leading-6.5 text-foreground-emphasis">{props.name}</span>
              {props.status && (
                <ElTag size="small" type={(STATUS_TAG[props.status] || 'info') as any}>
                  {STATUS_LABEL[props.status] || props.status}
                </ElTag>
              )}
              {props.moduleName && (
                <ElTag size="small" type="primary">
                  {props.moduleName}
                </ElTag>
              )}
            </div>
            {props.pagePath ? (
              <div class="flex items-center gap-1.5">
                <span class="text-[12px] text-foreground-secondary">访问路径</span>
                <span class="font-mono text-[12px] break-all text-foreground">{`/${props.pagePath}`}</span>
                <Button text size="small" icon={Copy} onClick={() => copyText(props.pagePath)}>
                  复制
                </Button>
              </div>
            ) : null}
            <div class={detailMetaClass}>
              {props.version !== null && <span>版本 {formatPageVersion(props.version)}</span>}
              <span>作者：{props.author}</span>
              <span>更新于 {props.updatedAt}</span>
              {props.envPointers.length > 0 && (
                <span class="flex flex-wrap items-center gap-1">
                  {props.envPointers.map((pointer) => (
                    <ElTag key={pointer.env} size="small" type={PAGE_ENV_TAG[pointer.env] as any}>
                      {PAGE_ENV_LABELS[pointer.env]} {formatPageVersion(pointer.version)}
                    </ElTag>
                  ))}
                </span>
              )}
            </div>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <ElDropdown trigger="click" onCommand={(env: string) => props.onPreview(env as PreviewEnv)}>
              {{
                default: () => (
                  <Button>
                    预览
                    <ChevronDown class="action-more-icon" />
                  </Button>
                ),
                dropdown: () => (
                  <ElDropdownMenu>
                    {PREVIEW_MENU_ORDER.map((env) => (
                      <ElDropdownItem key={env} command={env} disabled={!previewAvailable(env)}>
                        {previewMenuLabel(env)}
                      </ElDropdownItem>
                    ))}
                  </ElDropdownMenu>
                ),
              }}
            </ElDropdown>
            {props.canEdit ? (
              <Button type="primary" onClick={props.onEdit}>
                编辑
              </Button>
            ) : null}
            {props.status && props.canPublish ? (
              <Button type="success" onClick={props.onPublish}>
                发布
              </Button>
            ) : null}
            {props.status === 'published' && props.canPublish ? (
              <ElDropdown trigger="click" onCommand={(env: string) => props.onOffline(env as PageEnv)}>
                {{
                  default: () => (
                    <Button type="warning" plain loading={props.publishing}>
                      下线
                      <ChevronDown class="action-more-icon" />
                    </Button>
                  ),
                  dropdown: () => (
                    <ElDropdownMenu>
                      {offlineEnvs().map((env) => (
                        <ElDropdownItem key={env} command={env}>
                          下线{envMenuLabel(env)}
                        </ElDropdownItem>
                      ))}
                    </ElDropdownMenu>
                  ),
                }}
              </ElDropdown>
            ) : null}
            {hasMoreActions() ? (
              <ElDropdown trigger="click" onCommand={handleCommand}>
                {{
                  default: () => (
                    <Button>
                      更多
                      <ChevronDown class="action-more-icon" />
                    </Button>
                  ),
                  dropdown: () => (
                    <ElDropdownMenu>
                      {props.canCopy && <ElDropdownItem command="copy">复制页面</ElDropdownItem>}
                      {props.canTemplate && (
                        <ElDropdownItem command="template" disabled={props.status !== 'published'}>
                          存为模板
                        </ElDropdownItem>
                      )}
                      {props.canAcl && <ElDropdownItem command="acl">权限</ElDropdownItem>}
                      {props.status === 'published' && props.canPublish && (
                        <ElDropdownItem command="offlineAll" divided class="is-danger">
                          下线全部环境
                        </ElDropdownItem>
                      )}
                      {props.canDelete && (
                        <ElDropdownItem command="remove" divided class="is-danger">
                          删除
                        </ElDropdownItem>
                      )}
                    </ElDropdownMenu>
                  ),
                }}
              </ElDropdown>
            ) : null}
          </div>
        </div>
      </Card>
    );
  },
});
