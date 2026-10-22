import { computed, defineComponent } from 'vue';
import { ElAvatar, ElDropdown, ElDropdownItem, ElDropdownMenu, ElMessage, ElMessageBox } from 'element-plus';
import { ChevronDown, LogOut } from '@free-code/icons';
import { useUserStore } from '@free-code/store';
import { adminLoginUrl } from '@/utils/admin';
import { dividerClass } from '../styles';

/** 当前用户：头像 + 名称，过长省略 */
const userClass =
  'flex items-center gap-2 h-8 pl-1 pr-1.5 rounded-md max-w-45 cursor-pointer border-0 bg-transparent font-[inherit] text-left transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus';

const userNameClass = 'overflow-hidden text-ellipsis whitespace-nowrap text-[12px] text-foreground-secondary';

const chevronClass = 'shrink-0 text-foreground-secondary';

/** 顶栏右侧当前用户（未登录时不渲染，避免挂着「未登录」占位）；点击展开账号菜单 */
export default defineComponent({
  name: 'HeaderUserChip',
  setup() {
    const userStore = useUserStore();
    const userName = computed(() => userStore.name);
    const userInitial = computed(() => (userStore.name || '?').slice(0, 1).toUpperCase());

    const handleLogout = async () => {
      try {
        await ElMessageBox.confirm('退出后将返回登录页，当前页面未保存的修改会丢失。', '退出登录', {
          type: 'warning',
          confirmButtonText: '退出',
          cancelButtonText: '取消',
        });
      } catch {
        return; // 用户取消
      }
      userStore.logout();
      ElMessage.success('已退出登录');
      // 等一拍再跳转：logout 请求是 store 里的 fire-and-forget，跨页导航会打断未发出的请求
      window.setTimeout(() => {
        window.location.href = adminLoginUrl;
      }, 300);
    };

    const handleCommand = (command: string) => {
      if (command === 'logout') void handleLogout();
    };

    return () =>
      userStore.isLogin ? (
        <>
          <span class={dividerClass} />
          <ElDropdown trigger="click" onCommand={handleCommand}>
            {{
              default: () => (
                <button type="button" class={userClass} title={userName.value} aria-haspopup="menu">
                  <ElAvatar size={26} src={userStore.userInfo?.avatar || undefined}>
                    {userInitial.value}
                  </ElAvatar>
                  <span class={userNameClass}>{userName.value}</span>
                  <ChevronDown size={14} class={chevronClass} />
                </button>
              ),
              dropdown: () => (
                <ElDropdownMenu>
                  <ElDropdownItem command="logout" icon={LogOut}>
                    退出登录
                  </ElDropdownItem>
                </ElDropdownMenu>
              ),
            }}
          </ElDropdown>
        </>
      ) : null;
  },
});
