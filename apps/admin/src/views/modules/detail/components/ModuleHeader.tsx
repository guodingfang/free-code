import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElTag } from 'element-plus';
import { ArrowLeft } from '@element-plus/icons-vue';
import { Icon } from '@iconify/vue';
import { Card } from '@free-code/ui';
import type { ModuleItem } from '@free-code/types';
import {
  codeChipClass,
  moduleBackButtonClass,
  moduleHeaderClass,
  moduleIconClass,
  moduleMetaClass,
  surfaceCardClass,
} from '../styles';

/** 模块信息头：返回、图标、标题、编码与元信息 */
export default defineComponent({
  name: 'ModuleDetailHeader',
  props: {
    detail: { type: Object as PropType<ModuleItem | null>, default: null },
    /** 基本信息表单里的图标名（编辑后立即反映到头部） */
    icon: { type: String, default: '' },
    onBack: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    /** 模块图标：支持 "ep:box" 这类 iconify 名称（也接受 "ep/box" 写法），否则退回首字 */
    const renderModuleIcon = () => {
      const iconName = (props.icon || '').trim().replace('/', ':');
      if (/^[a-z0-9-]+:[a-z0-9-]+$/i.test(iconName)) return <Icon icon={iconName} />;
      const displayName = (props.detail?.name || '模').trim();
      return <span>{displayName.slice(0, 1)}</span>;
    };

    return () => (
      <Card padding="16px 20px" class={surfaceCardClass}>
        <div class={moduleHeaderClass}>
          <ElButton text icon={ArrowLeft} class={moduleBackButtonClass} onClick={props.onBack}>
            返回列表
          </ElButton>
          <div class={moduleIconClass}>{renderModuleIcon()}</div>
          <div class="flex min-w-0 flex-col gap-1.5">
            <div class="flex flex-wrap items-center gap-2.5">
              <span class="text-[19px] font-semibold leading-6.5 text-foreground-emphasis">
                {props.detail?.name || '模块详情'}
              </span>
              {props.detail && (
                <ElTag size="small" type={props.detail.status === 'enabled' ? 'success' : 'info'}>
                  {props.detail.status === 'enabled' ? '启用' : '停用'}
                </ElTag>
              )}
            </div>
            <div class={moduleMetaClass}>
              {props.detail?.code && <span class={codeChipClass}>{props.detail.code}</span>}
              <span>负责人：{props.detail?.leader || '—'}</span>
              <span>更新于 {props.detail?.updatedAt || '—'}</span>
            </div>
          </div>
        </div>
      </Card>
    );
  },
});
