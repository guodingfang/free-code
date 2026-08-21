/**
 * 轻量安全表达式引擎
 *
 * 只支持属性访问、数组索引、字面量、运算符、三元、方法调用等白名单子集，
 * 标识符仅从传入的 context 解析，不触及全局作用域（window/document/fetch 均不可达），
 * 因此天然安全，无需 new Function / eval。
 */

interface Token {
  type: 'num' | 'str' | 'ident' | 'op' | 'punct';
  value: any;
}

const isIdentStart = (c: string) => /[A-Za-z_$]/.test(c);
const isIdentPart = (c: string) => /[A-Za-z0-9_$]/.test(c);
const isDigit = (c: string) => /[0-9]/.test(c);

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = src.length;

  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
      i++;
      continue;
    }

    // 字符串
    if (c === '"' || c === "'") {
      const quote = c;
      let j = i + 1;
      let out = '';
      while (j < n && src[j] !== quote) {
        if (src[j] === '\\' && j + 1 < n) {
          j++;
          out += src[j];
          j++;
        } else {
          out += src[j];
          j++;
        }
      }
      i = j + 1;
      tokens.push({ type: 'str', value: out });
      continue;
    }

    // 数字（含 0.5 / .5 形式的小数）
    if (isDigit(c)) {
      let j = i;
      while (j < n && (isDigit(src[j]) || src[j] === '.')) j++;
      tokens.push({ type: 'num', value: parseFloat(src.slice(i, j)) });
      i = j;
      continue;
    }

    // 以小数点开头的小数（.5 → 0.5）；但紧跟标识符字符/右括号时视为属性访问（vars.2 → vars . 2，避免被吞成 0.2）
    if (c === '.' && isDigit(src[i + 1] || '')) {
      const prev = i > 0 ? src[i - 1] : '';
      if (!/[A-Za-z0-9_$\])"']/.test(prev)) {
        let j = i;
        while (j < n && (isDigit(src[j]) || src[j] === '.')) j++;
        tokens.push({ type: 'num', value: parseFloat(src.slice(i, j)) });
        i = j;
        continue;
      }
    }

    // 标识符 / 关键字
    if (isIdentStart(c)) {
      let j = i;
      while (j < n && isIdentPart(src[j])) j++;
      const word = src.slice(i, j);
      if (word === 'true') tokens.push({ type: 'num', value: true });
      else if (word === 'false') tokens.push({ type: 'num', value: false });
      else if (word === 'null') tokens.push({ type: 'num', value: null });
      else if (word === 'undefined') tokens.push({ type: 'num', value: undefined });
      else tokens.push({ type: 'ident', value: word });
      i = j;
      continue;
    }

    // 双字符运算符
    const two = src.slice(i, i + 2);
    if (['===', '!==', '==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    // 单字符运算符
    if ('+-*/%<>!?'.includes(c)) {
      tokens.push({ type: 'op', value: c });
      i++;
      continue;
    }

    // 标点
    if ('()[].,:{}'.includes(c)) {
      tokens.push({ type: 'punct', value: c });
      i++;
      continue;
    }

    throw new Error(`表达式包含不支持的字符: "${c}"`);
  }

  return tokens;
}

function getMember(obj: any, key: any): any {
  if (obj == null) return undefined;
  return obj[key];
}

function callFunction(fn: any, args: any[]): any {
  if (typeof fn !== 'function') throw new Error('尝试调用非函数值');
  return fn(...args);
}

function applyBinary(op: string, l: any, r: any): any {
  switch (op) {
    case '+':
      return l + r;
    case '-':
      return l - r;
    case '*':
      return l * r;
    case '/':
      return l / r;
    case '%':
      return l % r;
    case '<':
      return l < r;
    case '<=':
      return l <= r;
    case '>':
      return l > r;
    case '>=':
      return l >= r;
    case '==':
      return l == r; // eslint-disable-line eqeqeq
    case '!=':
      return l != r; // eslint-disable-line eqeqeq
    case '===':
      return l === r;
    case '!==':
      return l !== r;
    default:
      throw new Error(`不支持的运算符: ${op}`);
  }
}

class Parser {
  private tokens: Token[];
  private pos = 0;
  private context: Record<string, any>;

  constructor(tokens: Token[], context: Record<string, any>) {
    this.tokens = tokens;
    this.context = context;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private next(): Token | undefined {
    return this.tokens[this.pos++];
  }

  private expectPunct(v: string): void {
    const t = this.next();
    if (!t || t.type !== 'punct' || t.value !== v) throw new Error(`期望 "${v}"`);
  }

  parse(): any {
    const v = this.parseTernary();
    if (this.pos < this.tokens.length) throw new Error('表达式存在多余内容');
    return v;
  }

  private parseTernary(): any {
    const cond = this.parseOr();
    const t = this.peek();
    if (t && t.type === 'op' && t.value === '?') {
      this.next();
      const a = this.parseTernary();
      this.expectPunct(':');
      const b = this.parseTernary();
      return cond ? a : b;
    }
    return cond;
  }

  private parseOr(): any {
    let left = this.parseAnd();
    while (this.isOp('||')) {
      this.next();
      const right = this.parseAnd();
      left = left || right;
    }
    return left;
  }

  private parseAnd(): any {
    let left = this.parseEquality();
    while (this.isOp('&&')) {
      this.next();
      const right = this.parseEquality();
      left = left && right;
    }
    return left;
  }

  private parseEquality(): any {
    let left = this.parseComparison();
    while (this.peek()?.type === 'op' && ['==', '!=', '===', '!=='].includes(this.peek()!.value)) {
      const op = this.next()!.value;
      const right = this.parseComparison();
      left = applyBinary(op, left, right);
    }
    return left;
  }

  private parseComparison(): any {
    let left = this.parseAdditive();
    while (this.peek()?.type === 'op' && ['<', '<=', '>', '>='].includes(this.peek()!.value)) {
      const op = this.next()!.value;
      const right = this.parseAdditive();
      left = applyBinary(op, left, right);
    }
    return left;
  }

  private parseAdditive(): any {
    let left = this.parseMultiplicative();
    while (this.peek()?.type === 'op' && ['+', '-'].includes(this.peek()!.value)) {
      const op = this.next()!.value;
      const right = this.parseMultiplicative();
      left = applyBinary(op, left, right);
    }
    return left;
  }

  private parseMultiplicative(): any {
    let left = this.parseUnary();
    while (this.peek()?.type === 'op' && ['*', '/', '%'].includes(this.peek()!.value)) {
      const op = this.next()!.value;
      const right = this.parseUnary();
      left = applyBinary(op, left, right);
    }
    return left;
  }

  private parseUnary(): any {
    const t = this.peek();
    if (t && t.type === 'op' && ['!', '-', '+'].includes(t.value)) {
      this.next();
      const v = this.parseUnary();
      if (t.value === '!') return !v;
      if (t.value === '-') return -v;
      return +v;
    }
    return this.parsePostfix();
  }

  private parsePostfix(): any {
    let node = this.parsePrimary();
    for (;;) {
      const t = this.peek();
      if (!t) break;
      if (t.type === 'punct' && t.value === '.') {
        this.next();
        const keyTok = this.next();
        if (!keyTok || (keyTok.type !== 'ident' && keyTok.type !== 'num')) throw new Error('期望属性名');
        node = getMember(node, keyTok.value);
      } else if (t.type === 'punct' && t.value === '[') {
        this.next();
        const key = this.parseTernary();
        this.expectPunct(']');
        node = getMember(node, key);
      } else if (t.type === 'punct' && t.value === '(') {
        this.next();
        const args: any[] = [];
        if (!(this.peek()?.type === 'punct' && this.peek()?.value === ')')) {
          args.push(this.parseTernary());
          while (this.peek()?.type === 'punct' && this.peek()?.value === ',') {
            this.next();
            args.push(this.parseTernary());
          }
        }
        this.expectPunct(')');
        node = callFunction(node, args);
      } else {
        break;
      }
    }
    return node;
  }

  private parsePrimary(): any {
    const t = this.next();
    if (!t) throw new Error('表达式意外结束');
    if (t.type === 'num') return t.value;
    if (t.type === 'str') return t.value;
    if (t.type === 'ident') return getMember(this.context, t.value);

    if (t.type === 'punct' && t.value === '(') {
      const v = this.parseTernary();
      this.expectPunct(')');
      return v;
    }

    if (t.type === 'punct' && t.value === '[') {
      const arr: any[] = [];
      if (!(this.peek()?.type === 'punct' && this.peek()?.value === ']')) {
        arr.push(this.parseTernary());
        while (this.peek()?.type === 'punct' && this.peek()?.value === ',') {
          this.next();
          arr.push(this.parseTernary());
        }
      }
      this.expectPunct(']');
      return arr;
    }

    if (t.type === 'punct' && t.value === '{') {
      const obj: Record<string, any> = {};
      if (this.peek()?.type === 'punct' && this.peek()?.value === '}') {
        this.next();
        return obj;
      }
      for (;;) {
        const keyTok = this.next();
        let key: string;
        if (keyTok && (keyTok.type === 'ident' || keyTok.type === 'str')) key = keyTok.value;
        else throw new Error('对象键需为标识符或字符串');
        this.expectPunct(':');
        obj[key] = this.parseTernary();
        if (this.peek()?.type === 'punct' && this.peek()?.value === ',') {
          this.next();
          continue;
        }
        break;
      }
      this.expectPunct('}');
      return obj;
    }

    throw new Error(`意外的 token: ${JSON.stringify(t.value)}`);
  }

  private isOp(v: string): boolean {
    const t = this.peek();
    return !!t && t.type === 'op' && t.value === v;
  }
}

/** 字符串是否含 "{{ … }}" 表达式 */
export function hasExpression(v: unknown): boolean {
  return typeof v === 'string' && v.includes('{{');
}

/** 求值单条表达式（不含 {{ }} 包裹） */
export function evaluateExpression(expr: string, context: Record<string, any>): any {
  const tokens = tokenize(expr);
  if (tokens.length === 0) return undefined;
  return new Parser(tokens, context).parse();
}

const FULL_EXPR_RE = /^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/;

/**
 * 深遍历对象/数组，解析所有含表达式的值：
 * - 纯字符串整体为 "{{ expr }}" → 返回求值结果（可任意类型）
 * - 混合文本 "xx {{ expr }} yy" → 字符串拼接
 */
export function resolveExpressions<T>(value: T, context: Record<string, any>): T {
  if (value == null) return value;
  if (typeof value === 'string') {
    if (!value.includes('{{')) return value;
    const full = value.match(FULL_EXPR_RE);
    if (full) return evaluateExpression(full[1], context);
    return value.replace(/\{\{\s*([\s\S]+?)\s*\}\}/g, (_m, expr: string) => {
      const v = evaluateExpression(expr, context);
      return v == null ? '' : String(v);
    }) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveExpressions(item, context)) as unknown as T;
  }
  if (typeof value === 'object') {
    const result: Record<string, any> = {};
    Object.keys(value as Record<string, any>).forEach((key) => {
      result[key] = resolveExpressions((value as Record<string, any>)[key], context);
    });
    return result as unknown as T;
  }
  return value;
}
