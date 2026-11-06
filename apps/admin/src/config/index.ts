import axios from 'axios';
import type { App } from 'vue';

let config: object = {};
const { VITE_PUBLIC_PATH } = import.meta.env;

const setConfig = (nextConfig?: unknown) => {
  config = Object.assign(config, nextConfig);
};

const getConfig = (key?: string): PlatformConfigs => {
  if (typeof key === 'string') {
    const keyPath = key.split('.');
    if (keyPath && keyPath.length) {
      let data = config;
      keyPath.forEach((segment) => {
        if (data && typeof data[segment] !== 'undefined') {
          data = data[segment];
        } else {
          data = null;
        }
      });
      return data;
    }
  }
  return config;
};

/** 获取项目动态全局配置 */
export const getPlatformConfig = async (app: App): Promise<undefined> => {
  app.config.globalProperties.$config = getConfig();
  return axios({
    method: 'get',
    url: `${VITE_PUBLIC_PATH}platform-config.json`,
  })
    .then(({ data: config }) => {
      let $config = app.config.globalProperties.$config;
      // 自动注入系统配置
      if (app && $config && typeof config === 'object') {
        $config = Object.assign($config, config);
        app.config.globalProperties.$config = $config;
        // 设置全局配置
        setConfig($config);
      }
      return $config;
    })
    .catch(() => {
      throw '请在public文件夹下添加platform-config.json配置文件';
    });
};

/** 本地响应式存储的命名空间 */
const responsiveStorageNameSpace = () => getConfig().ResponsiveStorageNameSpace;

export { getConfig, setConfig, responsiveStorageNameSpace };
