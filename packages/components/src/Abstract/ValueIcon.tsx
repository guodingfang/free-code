import { computed, defineComponent, h, ref, shallowRef, watch } from 'vue';
import { ElIcon } from 'element-plus';
import { elementIconName } from '@free-code/utils';

/** 物料图片地址与 Element Plus 图标虚拟地址共用的展示组件；图标模块按需加载 */
let iconsPromise: Promise<Record<string, any>> | null = null;
const iconCache = new Map<string, any>();

async function resolveElementIcon(name: string): Promise<any> {
  if (!name) return null;
  if (iconCache.has(name)) return iconCache.get(name) ?? null;
  iconsPromise ||= import('@element-plus/icons-vue').then((module) => module as unknown as Record<string, any>);
  try {
    const icons = await iconsPromise;
    const component = icons[name];
    if (!component) return null;
    iconCache.set(name, component);
    return component;
  } catch {
    iconsPromise = null;
    return null;
  }
}

const cssSize = (value: unknown): string | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  return typeof value === 'number' || /^\d+(\.\d+)?$/.test(String(value)) ? `${value}px` : String(value);
};

/** 图片 / Element Plus 图标二选一；加载失败或未配置时渲染 fallback 插槽 */
export default defineComponent({
  name: 'ValueIcon',
  props: {
    value: { type: String, default: '' },
    width: { type: [Number, String], default: undefined },
    height: { type: [Number, String], default: undefined },
    alt: { type: String, default: '' },
    fit: { type: String, default: 'contain' },
  },
  setup(props, { slots }) {
    const iconName = computed(() => elementIconName(props.value));
    const iconComponent = shallowRef<any>(null);
    const loading = ref(false);
    const failed = ref(false);
    let requestVersion = 0;

    const load = async () => {
      const version = ++requestVersion;
      failed.value = false;
      if (!iconName.value) {
        loading.value = false;
        iconComponent.value = null;
        return;
      }
      loading.value = true;
      const component = await resolveElementIcon(iconName.value);
      if (version !== requestVersion) return;
      loading.value = false;
      iconComponent.value = component;
      failed.value = !component;
    };

    watch(
      () => props.value,
      () => {
        failed.value = false;
      },
    );
    watch(iconName, () => void load(), { immediate: true });

    return () => {
      const value = String(props.value || '').trim();
      const fontSize = cssSize(props.height ?? props.width);
      const wrapStyle = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        lineHeight: 0,
        width: cssSize(props.width),
        height: cssSize(props.height),
        fontSize,
      };

      if (!value || failed.value) return slots.default ? <span style={wrapStyle}>{slots.default()}</span> : null;

      if (iconName.value) {
        if (loading.value || !iconComponent.value) return <span style={wrapStyle} />;
        return <span style={wrapStyle}>{h(ElIcon, null, () => h(iconComponent.value))}</span>;
      }

      return (
        <span style={wrapStyle}>
          <img
            src={value}
            alt={props.alt}
            style={{
              display: 'block',
              width: props.width !== undefined ? '100%' : 'auto',
              height: props.height !== undefined ? '100%' : 'auto',
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: props.fit as any,
            }}
            onError={() => (failed.value = true)}
          />
        </span>
      );
    };
  },
});
