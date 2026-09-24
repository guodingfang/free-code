import { randomBytes } from 'node:crypto';
import { genId, readObject, writeObject } from './db';

/**
 * mock 侧的刷新令牌存储。
 *
 * 与真后端的对应关系（见 docs/F3刷新令牌实施方案.md）：
 * - 真后端把每条记录放 Redis（Key = auth:refresh:{sha256(rt)}），这里落在 .data/refresh.json。
 *   **不要用进程内 Map**：nitro dev 是热重载的，改任何 handler 都会把 Map 清零，
 *   验证过程会被反复打断（表现是"莫名其妙又要重新登录"）。
 * - 真后端的旋转靠 Lua/`GETDEL` 保证原子；这里用下面的 `serial()` 串行化等价物
 *   （handler 是 async 的，不串行的话两个并发刷新会在 await 间隙交错、双双成功）。
 * - 存明文 rt 只为了 mock 好查（真后端按 sha256 建 Key，不存明文）。
 */

/** refresh token 绝对有效期（秒），可用 MOCK_REFRESH_TTL 覆盖 */
const REFRESH_TTL = Number(process.env.MOCK_REFRESH_TTL) || 7 * 24 * 60 * 60;

/**
 * 旋转宽限窗口（毫秒）：旧 RT 在窗口内再次出现 → 幂等返回同一对，**不判复用**。
 * 这是跨标签页并发的主要防线（`navigator.locks` 在 IP 访问下不可用，见前端实现）。
 * 设 0 可关闭——用于反证"复用检测真的在跑"（plan §七 步骤 3）。
 */
const GRACE_MS = Number(process.env.MOCK_REFRESH_GRACE_MS ?? 30000);

interface RefreshRecord {
  /** 刷新令牌明文（mock 专用，真后端只存 sha256） */
  rt: string;
  userId: string;
  username: string;
  /** 该会话的 jti；刷新时**保持不变**（让 jti 黑名单/票据绑定在多次刷新后依然有效） */
  jti: string;
  familyId: string;
  /** 签发时的用户会话代际；与当前代际不一致即失效（登出广播） */
  epoch: number;
  issuedAt: number;
  /** 绝对上限，旋转时不得重置 */
  expireAt: number;
  status: 'active' | 'rotated';
  successor?: string;
  rotatedAt?: number;
}

interface SessionStore {
  /** userId → 会话代际；登出/改密 INCR */
  epochs: Record<string, number>;
  /** familyId → 吊销时间；复用检测命中时置位 */
  revokedFamilies: Record<string, number>;
  records: RefreshRecord[];
}

const EMPTY: SessionStore = { epochs: {}, revokedFamilies: {}, records: [] };

/** 串行化读-改-写，等价于真后端旋转脚本的原子性 */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

function newRt(): string {
  return randomBytes(32).toString('base64url');
}

async function readStore(): Promise<SessionStore> {
  const raw = await readObject<Partial<SessionStore>>('refresh', EMPTY);
  return {
    epochs: raw.epochs || {},
    revokedFamilies: raw.revokedFamilies || {},
    records: raw.records || [],
  };
}

/** 清掉已过绝对上限的记录与过期吊销标记（旋转产生的旧记录要留到上限，否则复用检测认不出来） */
function prune(store: SessionStore): void {
  const nowMs = Date.now();
  store.records = store.records.filter((record) => record.expireAt > nowMs);
  for (const [familyId, revokedAt] of Object.entries(store.revokedFamilies)) {
    if (nowMs - revokedAt > REFRESH_TTL * 1000) delete store.revokedFamilies[familyId];
  }
}

/** 当前会话代际（无记录视为 0） */
export async function getEpoch(userId: string): Promise<number> {
  const store = await readStore();
  return store.epochs[userId] || 0;
}

/**
 * 登出/改密：提升该用户会话代际 → 其**全部** refresh 立即失效（用户级广播）。
 */
export async function bumpEpoch(userId: string): Promise<number> {
  return serial(async () => {
    const store = await readStore();
    store.epochs[userId] = (store.epochs[userId] || 0) + 1;
    await writeObject('refresh', store);
    return store.epochs[userId];
  });
}

/**
 * 签发一个新会话（login / 未来的 exchange 用）。
 * **必须读当前 epoch**：否则"登出一次之后再也登不进去"——
 * 新 RT 带 epoch 0，而当前已是 1，首个刷新就 0 !== 1 被拒。
 */
export async function issueSession(
  userId: string,
  username: string,
  jti?: string,
): Promise<{ refreshToken: string; jti: string }> {
  return serial(async () => {
    const store = await readStore();
    prune(store);
    const nowMs = Date.now();
    const record: RefreshRecord = {
      rt: newRt(),
      userId,
      username,
      jti: jti || genId('jti'),
      familyId: genId('fam'),
      epoch: store.epochs[userId] || 0,
      issuedAt: nowMs,
      expireAt: nowMs + REFRESH_TTL * 1000,
      status: 'active',
    };
    store.records.push(record);
    await writeObject('refresh', store);
    return { refreshToken: record.rt, jti: record.jti };
  });
}

/** 登出用：凭 RT 定位用户；不存在/已过期/已被吊销 family 返回 null（避免"拿乱串就能踢人下线"） */
export async function resolveRefreshOwner(refreshToken: string): Promise<{ userId: string; username: string } | null> {
  if (!refreshToken) return null;
  const store = await readStore();
  const record = store.records.find((record) => record.rt === refreshToken && record.expireAt > Date.now());
  if (!record || store.revokedFamilies[record.familyId]) return null;
  return { userId: record.userId, username: record.username };
}

export type RotateResult =
  | { ok: true; refreshToken: string; record: RefreshRecord; grace: boolean }
  | { ok: false; reason: 'invalid' | 'reuse' };

/**
 * 旋转：旧 RT 换新 RT。三分支——
 * ① 正常旋转（同 family、同 jti、同绝对上限）；
 * ② 宽限窗口内再次出现旧 RT → 幂等返回同一对（跨标签页并发的兜底）；
 * ③ 超过宽限再出现 → 判复用，吊销整条 family（**不踢该用户其它会话**）。
 */
export async function rotateRefresh(refreshToken: string): Promise<RotateResult> {
  if (!refreshToken) return { ok: false, reason: 'invalid' };
  return serial(async () => {
    const store = await readStore();
    prune(store);
    const record = store.records.find((record) => record.rt === refreshToken);
    if (!record) return { ok: false, reason: 'invalid' };
    if (store.revokedFamilies[record.familyId]) return { ok: false, reason: 'invalid' };
    if (record.epoch !== (store.epochs[record.userId] || 0)) return { ok: false, reason: 'invalid' };

    if (record.status === 'rotated') {
      const withinGrace = GRACE_MS > 0 && record.rotatedAt != null && Date.now() - record.rotatedAt <= GRACE_MS;
      const successor =
        withinGrace && record.successor
          ? store.records.find((successorRecord) => successorRecord.rt === record.successor)
          : undefined;
      if (successor && successor.status === 'active') {
        return { ok: true, refreshToken: successor.rt, record: successor, grace: true };
      }
      store.revokedFamilies[record.familyId] = Date.now();
      await writeObject('refresh', store);
      return { ok: false, reason: 'reuse' };
    }

    const next: RefreshRecord = { ...record, rt: newRt(), issuedAt: Date.now(), status: 'active' };
    record.status = 'rotated';
    record.rotatedAt = Date.now();
    record.successor = next.rt;
    store.records.push(next);
    await writeObject('refresh', store);
    return { ok: true, refreshToken: next.rt, record: next, grace: false };
  });
}
