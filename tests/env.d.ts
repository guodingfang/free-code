/**
 * `typecheck:tests` 会把 editor 的模块图拉进来（测会话管理器时会 import 到 useAgentRun），
 * 其中用到 `import.meta.env`。tests 目录没有 vite 的环境声明，这里补最小一份。
 */
interface ImportMetaEnv {
  readonly VITE_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
