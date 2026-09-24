import { randomBytes } from 'node:crypto';
import type { TicketTarget } from '@free-code/types';
import { readObject, writeObject } from './db';
import { getEpoch } from './session';

/**
 * mock 侧的**一次性票据**存储（F-1，见 docs/F1票据登录态实施方案.md §3.2 / §4.5）。
 *
 * 与真后端的对应关系：
 * - 真后端 Key = `auth:ticket:{t}`，TTL 60s，兑换用 `GETDEL` 保证"取出即删"的原子性
 *   （§3.2：**单次性是 F-1 的正确性命门**，非原子实现下同一张票能换出两个有效 token）。
 *   这里落 `.data/ticket.json`，用下面的 `serial()` 串行化等价物保证同样的原子性。
 * - **不用进程内 Map**（§4.5 的建议）：nitro dev 是热重载的，改任何 handler 都会把 Map 清空，
 *   而票据窗口只有 60s —— 验证时改一个文件就会看到"票据凭空失效"，会被误判成 bug。
 *   `utils/session.ts:8-10` 已为同一原因弃用 Map。
 * - 记录里带签发时的 `jti`（对齐 §3.2：真后端靠 jti 黑名单让"登出后未兑换的票据"立即失效）
 *   与签发时的 `epoch`（mock 侧可用的近似手段：登出提升 epoch → 旧票据作废）。
 */

/**
 * 票据有效期（秒）。默认 60，可用 MOCK_TICKET_TTL 覆盖——验证"过期即失败"时不用真等一分钟。
 * 注意：要生效得绕过 turbo（`pnpm --filter mock-server dev`），turbo 不会把未声明的 env 透传下去。
 */
const TICKET_TTL = Number(process.env.MOCK_TICKET_TTL) || 60;

interface TicketRecord {
  ticket: string;
  userId: string;
  username: string;
  /** 受众；**不参与校验**，只随记录返回供审计（§3.5：它不是访问控制） */
  target: TicketTarget;
  /** 签发该票据时发起方当前会话的 jti */
  jti: string;
  /** 签发时的用户会话代际；兑换时不一致即作废 */
  epoch: number;
  expireAt: number;
}

interface TicketStore {
  records: TicketRecord[];
}

const EMPTY: TicketStore = { records: [] };

/** 串行化读-改-写，等价于真后端 GETDEL 的原子性 */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

async function readStore(): Promise<TicketStore> {
  const raw = await readObject<Partial<TicketStore>>('ticket', EMPTY);
  return { records: raw.records || [] };
}

/** 32 字节 CSPRNG。用 base64url（不含 `=` 补位）而非 base64，免得进 URL fragment 再编码一次（§3.2） */
function newTicket(): string {
  return randomBytes(32).toString('base64url');
}

/** 签发票据：绑定签发者与受众，60s 后作废 */
export async function issueTicket(
  userId: string,
  username: string,
  target: TicketTarget,
  jti: string,
): Promise<{ ticket: string; expiresIn: number }> {
  const epoch = await getEpoch(userId);
  return serial(async () => {
    const store = await readStore();
    const nowMs = Date.now();
    const record: TicketRecord = {
      ticket: newTicket(),
      userId,
      username,
      target,
      jti,
      epoch,
      expireAt: nowMs + TICKET_TTL * 1000,
    };
    store.records = store.records.filter((record) => record.expireAt > nowMs);
    store.records.push(record);
    await writeObject('ticket', store);
    return { ticket: record.ticket, expiresIn: TICKET_TTL };
  });
}

/**
 * 兑换：**原子取出即删**（对应真后端 GETDEL）。
 *
 * 无论后续校验是否通过，这张票都不会再被兑换第二次——单次性只增不减。
 * 过期 / 不存在 / 签发后用户已登出（epoch 变了）一律返回 null，调用方回同一句文案，
 * 不能区分（§3.2：避免被探测出"票存在但过期了"这类信息）。
 */
export async function takeTicket(ticket: string): Promise<TicketRecord | null> {
  if (!ticket) return null;
  return serial(async () => {
    const store = await readStore();
    const nowMs = Date.now();
    const before = store.records.length;
    const index = store.records.findIndex((record) => record.ticket === ticket);
    const record = index >= 0 ? store.records.splice(index, 1)[0] : null;
    // 顺手清过期记录（票据是短命凭据，不值得为它们单独做清理任务）
    store.records = store.records.filter((record) => record.expireAt > nowMs);
    if (record || store.records.length !== before) await writeObject('ticket', store);
    if (!record || record.expireAt <= nowMs) return null;
    // 签发之后用户登出（epoch 提升）→ 未兑换的票据立即失效（真后端靠 jti 黑名单，§3.2）
    if (record.epoch !== (await getEpoch(record.userId))) return null;
    return record;
  });
}
