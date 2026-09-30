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

const isIdentStart = (char: string) => /[A-Za-z_$]/.test(char);
const isIdentPart = (char: string) => /[A-Za-z0-9_$]/.test(char);
const isDigit = (char: string) => /[0-9]/.test(char);

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let position = 0;
  const textLength = source.length;

  while (position < textLength) {
    const char = source[position];
    if (char === ' ' || char === '\t' || char === '\n' || char === '\r') {
      position++;
      continue;
    }

    // 字符串
    if (char === '"' || char === "'") {
      const quote = char;
      let cursor = position + 1;
      let out = '';
      while (cursor < textLength && source[cursor] !== quote) {
        if (source[cursor] === '\\' && cursor + 1 < textLength) {
          cursor++;
          out += source[cursor];
          cursor++;
        } else {
          out += source[cursor];
          cursor++;
        }
      }
      position = cursor + 1;
      tokens.push({ type: 'str', value: out });
      continue;
    }

    // 数字（含 0.5 / .5 形式的小数）
    if (isDigit(char)) {
      let cursor = position;
      while (cursor < textLength && (isDigit(source[cursor]) || source[cursor] === '.')) cursor++;
      tokens.push({ type: 'num', value: parseFloat(source.slice(position, cursor)) });
      position = cursor;
      continue;
    }

    // 以小数点开头的小数（.5 → 0.5）；但紧跟标识符字符/右括号时视为属性访问（vars.2 → vars . 2，避免被吞成 0.2）
    if (char === '.' && isDigit(source[position + 1] || '')) {
      const previous = position > 0 ? source[position - 1] : '';
      if (!/[A-Za-z0-9_$\])"']/.test(previous)) {
        let cursor = position;
        while (cursor < textLength && (isDigit(source[cursor]) || source[cursor] === '.')) cursor++;
        tokens.push({ type: 'num', value: parseFloat(source.slice(position, cursor)) });
        position = cursor;
        continue;
      }
    }

    // 标识符 / 关键字
    if (isIdentStart(char)) {
      let cursor = position;
      while (cursor < textLength && isIdentPart(source[cursor])) cursor++;
      const word = source.slice(position, cursor);
      if (word === 'true') tokens.push({ type: 'num', value: true });
      else if (word === 'false') tokens.push({ type: 'num', value: false });
      else if (word === 'null') tokens.push({ type: 'num', value: null });
      else if (word === 'undefined') tokens.push({ type: 'num', value: undefined });
      else tokens.push({ type: 'ident', value: word });
      position = cursor;
      continue;
    }

    // 多字符运算符：必须先试三字符再试双字符。`===` / `!==` 若按 slice(pos, pos + 2) 取，
    // 只会命中 `==` / `!=`，剩下的孤立 `=` 不在任何字符集里 → 抛「表达式包含不支持的字符」。
    const three = source.slice(position, position + 3);
    if (three === '===' || three === '!==') {
      tokens.push({ type: 'op', value: three });
      position += 3;
      continue;
    }

    // 双字符运算符
    const two = source.slice(position, position + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      position += 2;
      continue;
    }

    // 单字符运算符
    if ('+-*/%<>!?'.includes(char)) {
      tokens.push({ type: 'op', value: char });
      position++;
      continue;
    }

    // 标点
    if ('()[].,:{}'.includes(char)) {
      tokens.push({ type: 'punct', value: char });
      position++;
      continue;
    }

    throw new Error(`表达式包含不支持的字符: "${char}"`);
  }

  return tokens;
}

function getMember(target: any, key: any): any {
  if (target == null) return undefined;
  return target[key];
}

function callFunction(callback: any, args: any[]): any {
  if (typeof callback !== 'function') throw new Error('尝试调用非函数值');
  return callback(...args);
}

function applyBinary(operator: string, left: any, right: any): any {
  switch (operator) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '*':
      return left * right;
    case '/':
      return left / right;
    case '%':
      return left % right;
    case '<':
      return left < right;
    case '<=':
      return left <= right;
    case '>':
      return left > right;
    case '>=':
      return left >= right;
    case '==':
      return left == right; // eslint-disable-line eqeqeq
    case '!=':
      return left != right; // eslint-disable-line eqeqeq
    case '===':
      return left === right;
    case '!==':
      return left !== right;
    default:
      throw new Error(`不支持的运算符: ${operator}`);
  }
}

class Parser {
  private tokens: Token[];
  private position = 0;
  private context: Record<string, any>;

  constructor(tokens: Token[], context: Record<string, any>) {
    this.tokens = tokens;
    this.context = context;
  }

  private peek(): Token | undefined {
    return this.tokens[this.position];
  }

  private next(): Token | undefined {
    return this.tokens[this.position++];
  }

  private expectPunct(punct: string): void {
    const token = this.next();
    if (!token || token.type !== 'punct' || token.value !== punct) throw new Error(`期望 "${punct}"`);
  }

  parse(): any {
    const value = this.parseTernary();
    if (this.position < this.tokens.length) throw new Error('表达式存在多余内容');
    return value;
  }

  private parseTernary(): any {
    const condition = this.parseOr();
    const token = this.peek();
    if (token && token.type === 'op' && token.value === '?') {
      this.next();
      const whenTrue = this.parseTernary();
      this.expectPunct(':');
      const whenFalse = this.parseTernary();
      return condition ? whenTrue : whenFalse;
    }
    return condition;
  }

  private parseOr(): any {
    let left = this.parseAnd();
    while (this.isOperator('||')) {
      this.next();
      const right = this.parseAnd();
      left = left || right;
    }
    return left;
  }

  private parseAnd(): any {
    let left = this.parseEquality();
    while (this.isOperator('&&')) {
      this.next();
      const right = this.parseEquality();
      left = left && right;
    }
    return left;
  }

  private parseEquality(): any {
    let left = this.parseComparison();
    while (this.peek()?.type === 'op' && ['==', '!=', '===', '!=='].includes(this.peek()!.value)) {
      const operator = this.next()!.value;
      const right = this.parseComparison();
      left = applyBinary(operator, left, right);
    }
    return left;
  }

  private parseComparison(): any {
    let left = this.parseAdditive();
    while (this.peek()?.type === 'op' && ['<', '<=', '>', '>='].includes(this.peek()!.value)) {
      const operator = this.next()!.value;
      const right = this.parseAdditive();
      left = applyBinary(operator, left, right);
    }
    return left;
  }

  private parseAdditive(): any {
    let left = this.parseMultiplicative();
    while (this.peek()?.type === 'op' && ['+', '-'].includes(this.peek()!.value)) {
      const operator = this.next()!.value;
      const right = this.parseMultiplicative();
      left = applyBinary(operator, left, right);
    }
    return left;
  }

  private parseMultiplicative(): any {
    let left = this.parseUnary();
    while (this.peek()?.type === 'op' && ['*', '/', '%'].includes(this.peek()!.value)) {
      const operator = this.next()!.value;
      const right = this.parseUnary();
      left = applyBinary(operator, left, right);
    }
    return left;
  }

  private parseUnary(): any {
    const token = this.peek();
    if (token && token.type === 'op' && ['!', '-', '+'].includes(token.value)) {
      this.next();
      const operand = this.parseUnary();
      if (token.value === '!') return !operand;
      if (token.value === '-') return -operand;
      return +operand;
    }
    return this.parsePostfix();
  }

  private parsePostfix(): any {
    let node = this.parsePrimary();
    for (;;) {
      const token = this.peek();
      if (!token) break;
      if (token.type === 'punct' && token.value === '.') {
        this.next();
        const keyToken = this.next();
        if (!keyToken || (keyToken.type !== 'ident' && keyToken.type !== 'num')) throw new Error('期望属性名');
        node = getMember(node, keyToken.value);
      } else if (token.type === 'punct' && token.value === '[') {
        this.next();
        const key = this.parseTernary();
        this.expectPunct(']');
        node = getMember(node, key);
      } else if (token.type === 'punct' && token.value === '(') {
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
    const token = this.next();
    if (!token) throw new Error('表达式意外结束');
    if (token.type === 'num') return token.value;
    if (token.type === 'str') return token.value;
    if (token.type === 'ident') return getMember(this.context, token.value);

    if (token.type === 'punct' && token.value === '(') {
      const value = this.parseTernary();
      this.expectPunct(')');
      return value;
    }

    if (token.type === 'punct' && token.value === '[') {
      const array: any[] = [];
      if (!(this.peek()?.type === 'punct' && this.peek()?.value === ']')) {
        array.push(this.parseTernary());
        while (this.peek()?.type === 'punct' && this.peek()?.value === ',') {
          this.next();
          array.push(this.parseTernary());
        }
      }
      this.expectPunct(']');
      return array;
    }

    if (token.type === 'punct' && token.value === '{') {
      const record: Record<string, any> = {};
      if (this.peek()?.type === 'punct' && this.peek()?.value === '}') {
        this.next();
        return record;
      }
      for (;;) {
        const keyToken = this.next();
        let key: string;
        if (keyToken && (keyToken.type === 'ident' || keyToken.type === 'str')) key = keyToken.value;
        else throw new Error('对象键需为标识符或字符串');
        this.expectPunct(':');
        record[key] = this.parseTernary();
        if (this.peek()?.type === 'punct' && this.peek()?.value === ',') {
          this.next();
          continue;
        }
        break;
      }
      this.expectPunct('}');
      return record;
    }

    throw new Error(`意外的 token: ${JSON.stringify(token.value)}`);
  }

  private isOperator(operator: string): boolean {
    const token = this.peek();
    return !!token && token.type === 'op' && token.value === operator;
  }
}

/** 字符串是否含 "{{ … }}" 表达式 */
export function hasExpression(value: unknown): boolean {
  return typeof value === 'string' && value.includes('{{');
}

/** 求值单条表达式（不含 {{ }} 包裹） */
export function evaluateExpression(expression: string, context: Record<string, any>): any {
  const tokens = tokenize(expression);
  if (tokens.length === 0) return undefined;
  return new Parser(tokens, context).parse();
}

/**
 * 求值「条件」表达式：`{{ expr }}` 与裸 `expr` 两种写法都接受（解析失败会抛）。
 *
 * 条件与「值」的差别就在这里：值走 resolveExpressions（本来就认 {{ }}），
 * 而条件过去被直接交给 evaluateExpression，后者会把 `{` 当对象字面量开始解析，
 * 遇到第二个 `{` 立刻抛「对象键需为标识符或字符串」—— 所以带括号的条件必然解析失败。
 *
 * 运行时（@free-code/store 的 passWhen）与编辑器侧的合法性校验共用此函数，
 * 保证「UI 说能解析」与「运行时真能解析」是同一口径。
 */
export function evaluateCondition(when: string, context: Record<string, any>): any {
  return when.includes('{{') ? resolveExpressions(when, context) : evaluateExpression(when, context);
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
    return value.replace(/\{\{\s*([\s\S]+?)\s*\}\}/g, (_match, expression: string) => {
      const resolved = evaluateExpression(expression, context);
      return resolved == null ? '' : String(resolved);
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
