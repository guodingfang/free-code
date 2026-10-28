/**
 * SSE 分帧解析：按行消费，而不是每个 chunk 直接 split('\n\n')。
 *
 * 网络 chunk 的切分与 SSE 帧边界无关：`\r\n` 可能被劈成两个 chunk，`data:` 的 JSON
 * 也可能横跨多个 chunk。这里维护行缓冲，只有遇到完整的一行才消费。
 */

export interface SseBlock {
  /** 事件名；缺省为 message */
  event: string;
  /** 多行 data 用 \n 拼接后的原始文本（不做 JSON 解析） */
  data: string;
}

export class SseBlockParser {
  private buffer = '';
  private eventName = 'message';
  private dataLines: string[] = [];

  /** 喂入一段已解码的文本，返回本次能完整解析出的帧 */
  push(chunk: string): SseBlock[] {
    this.buffer += chunk;
    const blocks: SseBlock[] = [];
    for (;;) {
      const line = this.takeLine();
      if (line === null) break;
      const block = this.consumeLine(line);
      if (block) blocks.push(block);
    }
    return blocks;
  }

  /** 流结束时调用：处理最后一段没有换行符的行，并派发仍挂起的事件 */
  flush(): SseBlock[] {
    const blocks: SseBlock[] = [];
    if (this.buffer) {
      // 末尾孤立的 \r 只是被截断的换行符，丢掉它
      const rest = this.buffer.endsWith('\r') ? this.buffer.slice(0, -1) : this.buffer;
      this.buffer = '';
      const block = this.consumeLine(rest);
      if (block) blocks.push(block);
    }
    const last = this.dispatch();
    if (last) blocks.push(last);
    return blocks;
  }

  /** 取出一整行（不含换行符）；没有完整行时返回 null */
  private takeLine(): string | null {
    for (let index = 0; index < this.buffer.length; index += 1) {
      const char = this.buffer[index];
      if (char === '\n') {
        const line = this.buffer.slice(0, index);
        this.buffer = this.buffer.slice(index + 1);
        return line;
      }
      if (char === '\r') {
        // 末尾的 \r 可能只是 \r\n 的前半截，等下一个 chunk 再判断
        if (index + 1 >= this.buffer.length) return null;
        const line = this.buffer.slice(0, index);
        const rest = this.buffer[index + 1] === '\n' ? index + 2 : index + 1;
        this.buffer = this.buffer.slice(rest);
        return line;
      }
    }
    return null;
  }

  private consumeLine(line: string): SseBlock | null {
    // 空行 = 一帧结束
    if (line === '') return this.dispatch();
    // 注释行（常用于保活）
    if (line.startsWith(':')) return null;

    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');

    if (field === 'event') {
      this.eventName = value || 'message';
    } else if (field === 'data') {
      this.dataLines.push(value);
    }
    // id / retry / 未知字段忽略
    return null;
  }

  private dispatch(): SseBlock | null {
    if (!this.dataLines.length) {
      // 没有 data 的 event 行不构成帧（保持与浏览器 EventSource 一致）
      this.eventName = 'message';
      return null;
    }
    const block: SseBlock = {
      event: this.eventName || 'message',
      data: this.dataLines.join('\n'),
    };
    this.eventName = 'message';
    this.dataLines = [];
    return block;
  }
}
