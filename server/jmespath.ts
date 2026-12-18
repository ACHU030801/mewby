// JMESPath (https://jmespath.org/specification.html), the query language of the aws CLI's --query option, evaluated
// here rather than by the CLI. Context hides secrets in an AWS answer first and only then runs Claude's query over it,
// so a query can neither pick a secret out from under its name nor test one (Functions[?starts_with(…)]).
// The whole language: fields, sub-expressions, indexes, slices, projections, flatten, filters, multi-select lists and
// hashes, pipes, and/or/not, comparisons, literals, expression references and the built-in functions.

export class JmesError extends Error {}

type Tok = { type: string; value?: unknown; start: number };
type Node = { type: string; name?: string; value?: unknown; children?: Node[] };

const BP: Record<string, number> = {
  EOF: 0,
  Ident: 0,
  QIdent: 0,
  Rbracket: 0,
  Rparen: 0,
  Comma: 0,
  Rbrace: 0,
  Number: 0,
  Current: 0,
  Expref: 0,
  Colon: 0,
  Literal: 0,
  Pipe: 1,
  Or: 2,
  And: 3,
  EQ: 5,
  GT: 5,
  LT: 5,
  GTE: 5,
  LTE: 5,
  NE: 5,
  Flatten: 9,
  Star: 20,
  Filter: 21,
  Dot: 40,
  Not: 45,
  Lbrace: 50,
  Lbracket: 55,
  Lparen: 60,
};

const SIMPLE: Record<string, string> = { '.': 'Dot', '*': 'Star', ',': 'Comma', ':': 'Colon', '{': 'Lbrace', '}': 'Rbrace', ']': 'Rbracket', ')': 'Rparen', '@': 'Current' };

function lex(text: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  const fail = (what: string): never => {
    throw new JmesError(`${what} at character ${i + 1} of the query.`);
  };
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[A-Za-z_]/.test(c)) {
      const start = i;
      while (i < text.length && /[A-Za-z0-9_]/.test(text[i])) i++;
      out.push({ type: 'Ident', value: text.slice(start, i), start });
    } else if (c === '"') {
      const start = i;
      i++;
      while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
      if (i >= text.length) fail('An unclosed "');
      i++;
      try {
        out.push({ type: 'QIdent', value: JSON.parse(text.slice(start, i)), start });
      } catch {
        fail('A quoted name that isn’t valid');
      }
    } else if (c === "'") {
      const start = i;
      i++;
      let s = '';
      while (i < text.length && text[i] !== "'") {
        if (text[i] === '\\' && (text[i + 1] === "'" || text[i + 1] === '\\')) {
          s += text[i + 1];
          i += 2;
        } else s += text[i++];
      }
      if (i >= text.length) fail("An unclosed '");
      i++;
      out.push({ type: 'Literal', value: s, start });
    } else if (c === '`') {
      const start = i;
      i++;
      let s = '';
      while (i < text.length && text[i] !== '`') {
        if (text[i] === '\\' && text[i + 1] === '`') {
          s += '`';
          i += 2;
        } else s += text[i++];
      }
      if (i >= text.length) fail('An unclosed `');
      i++;
      try {
        out.push({ type: 'Literal', value: JSON.parse(s), start });
      } catch {
        fail('A `literal` that isn’t JSON');
      }
    } else if (/[0-9-]/.test(c)) {
      const start = i;
      i++;
      while (i < text.length && /[0-9]/.test(text[i])) i++;
      const n = Number(text.slice(start, i));
      if (!Number.isFinite(n)) fail('A number that isn’t one');
      out.push({ type: 'Number', value: n, start });
    } else if (c === '[') {
      const start = i;
      if (text[i + 1] === ']') {
        out.push({ type: 'Flatten', start });
        i += 2;
      } else if (text[i + 1] === '?') {
        out.push({ type: 'Filter', start });
        i += 2;
      } else {
        out.push({ type: 'Lbracket', start });
        i++;
      }
    } else if (c === '(') {
      out.push({ type: 'Lparen', start: i++ });
    } else if (c === '|') {
      if (text[i + 1] === '|') {
        out.push({ type: 'Or', start: i });
        i += 2;
      } else out.push({ type: 'Pipe', start: i++ });
    } else if (c === '&') {
      if (text[i + 1] === '&') {
        out.push({ type: 'And', start: i });
        i += 2;
      } else out.push({ type: 'Expref', start: i++ });
    } else if (c === '!') {
      if (text[i + 1] === '=') {
        out.push({ type: 'NE', start: i });
        i += 2;
      } else out.push({ type: 'Not', start: i++ });
    } else if (c === '=') {
      if (text[i + 1] !== '=') fail('A single = (comparisons use ==)');
      out.push({ type: 'EQ', start: i });
      i += 2;
    } else if (c === '<' || c === '>') {
      const eq = text[i + 1] === '=';
      out.push({ type: (c === '<' ? 'LT' : 'GT') + (eq ? 'E' : ''), start: i });
      i += eq ? 2 : 1;
    } else if (Object.hasOwn(SIMPLE, c)) {
      out.push({ type: SIMPLE[c], start: i++ });
    } else fail(`An unexpected “${c}”`);
  }
  out.push({ type: 'EOF', start: text.length });
  return out;
}

class Parser {
  private toks: Tok[] = [];
  private at = 0;

  parse(text: string): Node {
    this.toks = lex(text);
    this.at = 0;
    const ast = this.expression(0);
    if (this.peek() !== 'EOF') this.fail(`Unexpected ${this.peek()}`);
    return ast;
  }

  private peek(n = 0) {
    return this.toks[this.at + n].type;
  }
  private tok(n = 0) {
    return this.toks[this.at + n];
  }
  private fail(what: string): never {
    throw new JmesError(`${what} at character ${this.tok().start + 1} of the query.`);
  }
  private match(type: string) {
    if (this.peek() !== type) this.fail(`Expected ${type}, found ${this.peek()}`);
    this.at++;
  }

  private expression(rbp: number): Node {
    const t = this.tok();
    this.at++;
    let left = this.nud(t);
    while (rbp < BP[this.peek()]) {
      const type = this.peek();
      this.at++;
      left = this.led(type, left);
    }
    return left;
  }

  private nud(t: Tok): Node {
    switch (t.type) {
      case 'Literal':
        return { type: 'Literal', value: t.value };
      case 'Ident':
      case 'QIdent':
        if (t.type === 'QIdent' && this.peek() === 'Lparen') this.fail('A function name can’t be quoted');
        return { type: 'Field', name: t.value as string };
      case 'Not':
        return { type: 'Not', children: [this.expression(BP.Not)] };
      case 'Star':
        return { type: 'ValueProjection', children: [{ type: 'Identity' }, this.peek() === 'Rbracket' ? { type: 'Identity' } : this.projectionRhs(BP.Star)] };
      case 'Filter':
        return this.led('Filter', { type: 'Identity' });
      case 'Lbrace':
        return this.hash();
      case 'Flatten':
        return { type: 'Projection', children: [{ type: 'Flatten', children: [{ type: 'Identity' }] }, this.projectionRhs(BP.Flatten)] };
      case 'Lbracket':
        if (this.peek() === 'Number' || this.peek() === 'Colon') return this.projectIfSlice({ type: 'Identity' }, this.indexExpression());
        if (this.peek() === 'Star' && this.peek(1) === 'Rbracket') {
          this.at += 2;
          return { type: 'Projection', children: [{ type: 'Identity' }, this.projectionRhs(BP.Star)] };
        }
        return this.list();
      case 'Current':
        return { type: 'Current' };
      case 'Expref':
        return { type: 'Expref', children: [this.expression(BP.Expref)] };
      case 'Lparen': {
        const inner = this.expression(0);
        this.match('Rparen');
        return inner;
      }
      default:
        this.at--;
        return this.fail(`Unexpected ${t.type}`);
    }
  }

  private led(type: string, left: Node): Node {
    switch (type) {
      case 'Dot':
        if (this.peek() !== 'Star') return { type: 'Subexpression', children: [left, this.dotRhs(BP.Dot)] };
        this.at++;
        return { type: 'ValueProjection', children: [left, this.projectionRhs(BP.Dot)] };
      case 'Pipe':
        return { type: 'Pipe', children: [left, this.expression(BP.Pipe)] };
      case 'Or':
        return { type: 'Or', children: [left, this.expression(BP.Or)] };
      case 'And':
        return { type: 'And', children: [left, this.expression(BP.And)] };
      case 'Lparen': {
        if (left.type !== 'Field') this.fail('Only a name can be called as a function');
        const args: Node[] = [];
        while (this.peek() !== 'Rparen') {
          args.push(this.expression(0));
          if (this.peek() === 'Comma') this.match('Comma');
        }
        this.match('Rparen');
        return { type: 'Function', name: left.name, children: args };
      }
      case 'Filter': {
        const condition = this.expression(0);
        this.match('Rbracket');
        const right = this.peek() === 'Flatten' ? { type: 'Identity' } : this.projectionRhs(BP.Filter);
        return { type: 'FilterProjection', children: [left, right, condition] };
      }
      case 'Flatten':
        return { type: 'Projection', children: [{ type: 'Flatten', children: [left] }, this.projectionRhs(BP.Flatten)] };
      case 'EQ':
      case 'NE':
      case 'GT':
      case 'GTE':
      case 'LT':
      case 'LTE':
        return { type: 'Comparator', name: type, children: [left, this.expression(BP[type])] };
      case 'Lbracket':
        if (this.peek() === 'Number' || this.peek() === 'Colon') return this.projectIfSlice(left, this.indexExpression());
        this.match('Star');
        this.match('Rbracket');
        return { type: 'Projection', children: [left, this.projectionRhs(BP.Star)] };
      default:
        return this.fail(`Unexpected ${type}`);
    }
  }

  private indexExpression(): Node {
    if (this.peek() === 'Colon' || this.peek(1) === 'Colon') {
      const parts: (number | null)[] = [null, null, null];
      let n = 0;
      while (this.peek() !== 'Rbracket' && n < 3) {
        if (this.peek() === 'Colon') {
          n++;
          this.at++;
        } else if (this.peek() === 'Number') {
          parts[n] = this.tok().value as number;
          this.at++;
        } else this.fail(`Unexpected ${this.peek()} in a slice`);
      }
      this.match('Rbracket');
      return { type: 'Slice', value: parts };
    }
    const index = this.tok().value as number;
    this.match('Number');
    this.match('Rbracket');
    return { type: 'Index', value: index };
  }

  private projectIfSlice(left: Node, right: Node): Node {
    const indexed = { type: 'IndexExpression', children: [left, right] };
    return right.type === 'Slice' ? { type: 'Projection', children: [indexed, this.projectionRhs(BP.Star)] } : indexed;
  }

  private projectionRhs(rbp: number): Node {
    const next = this.peek();
    if (BP[next] < 10) return { type: 'Identity' };
    if (next === 'Lbracket' || next === 'Filter') return this.expression(rbp);
    if (next === 'Dot') {
      this.match('Dot');
      return this.dotRhs(rbp);
    }
    return this.fail(`Unexpected ${next} after a projection`);
  }

  private dotRhs(rbp: number): Node {
    const next = this.peek();
    if (next === 'Ident' || next === 'QIdent' || next === 'Star') return this.expression(rbp);
    if (next === 'Lbracket') {
      this.match('Lbracket');
      return this.list();
    }
    if (next === 'Lbrace') {
      this.match('Lbrace');
      return this.hash();
    }
    return this.fail(`Unexpected ${next} after a dot`);
  }

  private list(): Node {
    const items: Node[] = [];
    while (this.peek() !== 'Rbracket') {
      items.push(this.expression(0));
      if (this.peek() === 'Comma') {
        this.match('Comma');
        if (this.peek() === 'Rbracket') this.fail('Unexpected ]');
      }
    }
    this.match('Rbracket');
    return { type: 'List', children: items };
  }

  private hash(): Node {
    const pairs: Node[] = [];
    for (;;) {
      const key = this.tok();
      if (key.type !== 'Ident' && key.type !== 'QIdent') this.fail('Expected a name in {…}');
      this.at++;
      this.match('Colon');
      pairs.push({ type: 'Pair', name: key.value as string, children: [this.expression(0)] });
      if (this.peek() === 'Comma') this.match('Comma');
      else if (this.peek() === 'Rbrace') {
        this.match('Rbrace');
        break;
      } else this.fail(`Unexpected ${this.peek()} in {…}`);
    }
    return { type: 'Hash', children: pairs };
  }
}

type J = unknown;
const isObject = (v: J): v is Record<string, J> => v !== null && typeof v === 'object' && !Array.isArray(v);
const isFalse = (v: J) => v === null || v === false || v === '' || (Array.isArray(v) && !v.length) || (isObject(v) && !Object.keys(v).length);
const typeOf = (v: J) => (v === null ? 'null' : Array.isArray(v) ? 'array' : isObject(v) && (v as { __expref?: Node }).__expref ? 'expref' : typeof v === 'object' ? 'object' : typeof v);

function slice(list: J[], [start, stop, step]: (number | null)[]) {
  const s = step ?? 1;
  if (s === 0) throw new JmesError('A slice’s step can’t be 0.');
  const len = list.length;
  const cap = (v: number | null, dflt: number) => {
    if (v === null) return dflt;
    if (v < 0) return Math.max(v + len, s < 0 ? -1 : 0);
    return Math.min(v, s < 0 ? len - 1 : len);
  };
  const from = cap(start, s < 0 ? len - 1 : 0);
  const to = cap(stop, s < 0 ? -1 : len);
  const out: J[] = [];
  if (s > 0) for (let i = from; i < to; i += s) out.push(list[i]);
  else for (let i = from; i > to; i += s) out.push(list[i]);
  return out;
}

/** The work a query may do, counted in steps: one for each expression it runs and each value it makes, looks at or
 *  compares, and one for every 16 characters of text it goes through. Answers can share parts ([@,@,@] holds the
 *  answer three times without copying it), so what a query makes is counted as it's made, not by what it holds. */
const WORK = 2_000_000;
/** The most text to_string() and join() may make. */
const MAX_TEXT = 1_000_000;

class Interpreter {
  private work = 0;

  private spend(n: number) {
    this.work += n;
    if (this.work > WORK) throw new JmesError('The query does too much work. Make it simpler.');
  }

  private same(a: J, b: J): boolean {
    this.spend(typeof a === 'string' ? 1 + a.length / 16 : 1);
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => this.same(v, b[i]));
    if (isObject(a) && isObject(b)) {
      const ka = Object.keys(a);
      return ka.length === Object.keys(b).length && ka.every((k) => k in b && this.same(a[k], b[k]));
    }
    return false;
  }

  visit(node: Node, value: J): J {
    this.spend(1);
    const c = node.children ?? [];
    switch (node.type) {
      case 'Field':
        return isObject(value) && Object.hasOwn(value, node.name!) ? value[node.name!] : null;
      case 'Subexpression': {
        let result = this.visit(c[0], value);
        for (let i = 1; i < c.length && result !== null; i++) result = this.visit(c[i], result);
        return result;
      }
      case 'IndexExpression':
        return this.visit(c[1], this.visit(c[0], value));
      case 'Index': {
        if (!Array.isArray(value)) return null;
        const i = node.value as number;
        return value[i < 0 ? value.length + i : i] ?? null;
      }
      case 'Slice': {
        if (!Array.isArray(value)) return null;
        const out = slice(value, node.value as (number | null)[]);
        this.spend(out.length);
        return out;
      }
      case 'Projection': {
        const base = this.visit(c[0], value);
        if (!Array.isArray(base)) return null;
        return base.map((v) => this.visit(c[1], v)).filter((v) => v !== null);
      }
      case 'ValueProjection': {
        const base = this.visit(c[0], value);
        if (!isObject(base)) return null;
        return Object.values(base)
          .map((v) => this.visit(c[1], v))
          .filter((v) => v !== null);
      }
      case 'FilterProjection': {
        const base = this.visit(c[0], value);
        if (!Array.isArray(base)) return null;
        return base
          .filter((v) => !isFalse(this.visit(c[2], v)))
          .map((v) => this.visit(c[1], v))
          .filter((v) => v !== null);
      }
      case 'Flatten': {
        const base = this.visit(c[0], value);
        if (!Array.isArray(base)) return null;
        this.spend(base.reduce((n: number, v) => n + (Array.isArray(v) ? v.length : 1), 0));
        return base.flatMap((v) => (Array.isArray(v) ? v : [v]));
      }
      case 'Comparator': {
        const a = this.visit(c[0], value);
        const b = this.visit(c[1], value);
        if (node.name === 'EQ') return this.same(a, b);
        if (node.name === 'NE') return !this.same(a, b);
        if (typeof a !== 'number' || typeof b !== 'number') return null;
        return node.name === 'GT' ? a > b : node.name === 'GTE' ? a >= b : node.name === 'LT' ? a < b : a <= b;
      }
      case 'Identity':
      case 'Current':
        return value;
      case 'Literal':
        return node.value;
      case 'List':
        return value === null ? null : c.map((n) => this.visit(n, value));
      case 'Hash':
        return value === null ? null : Object.fromEntries(c.map((p) => [p.name!, this.visit(p.children![0], value)]));
      case 'Or': {
        const a = this.visit(c[0], value);
        return isFalse(a) ? this.visit(c[1], value) : a;
      }
      case 'And': {
        const a = this.visit(c[0], value);
        return isFalse(a) ? a : this.visit(c[1], value);
      }
      case 'Not':
        return isFalse(this.visit(c[0], value));
      case 'Pipe':
        return this.visit(c[1], this.visit(c[0], value));
      case 'Expref':
        return { __expref: c[0] };
      case 'Function':
        return this.call(node.name!, c.map((n) => (n.type === 'Expref' ? { __expref: n.children![0] } : this.visit(n, value))));
      default:
        throw new JmesError(`Mewby can’t read “${node.type}” in a query.`);
    }
  }

  private call(name: string, args: J[]): J {
    const want = (n: number, max = n) => {
      if (args.length < n || args.length > max) throw new JmesError(`${name}() takes ${n === max ? n : `${n} to ${max}`} argument${max === 1 ? '' : 's'}.`);
    };
    const kind = (v: J, ...types: string[]) => {
      if (!types.includes(typeOf(v))) throw new JmesError(`${name}() was given ${typeOf(v)}, where it needs ${types.join(' or ')}.`);
      return v;
    };
    const ref = (v: J) => (kind(v, 'expref') as { __expref: Node }).__expref;
    const text = (v: J) => {
      const t = kind(v, 'string') as string;
      this.spend(t.length / 16);
      return t;
    };
    const list = (v: J) => {
      const l = kind(v, 'array') as J[];
      this.spend(l.length);
      return l;
    };
    const keyed = (list: J[], expr: Node) => {
      const keys = list.map((v) => this.visit(expr, v));
      const t = typeOf(keys[0]);
      if (keys.some((k) => typeOf(k) !== t || (t !== 'number' && t !== 'string'))) throw new JmesError(`${name}() needs its expression to give all numbers or all strings.`);
      return keys as (number | string)[];
    };
    const numbers = (v: J) => {
      const l = list(v);
      if (l.some((n) => typeof n !== 'number')) throw new JmesError(`${name}() needs a list of numbers.`);
      return l as number[];
    };
    switch (name) {
      case 'abs':
        want(1);
        return Math.abs(kind(args[0], 'number') as number);
      case 'avg': {
        want(1);
        const list = numbers(args[0]);
        return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
      }
      case 'ceil':
        want(1);
        return Math.ceil(kind(args[0], 'number') as number);
      case 'floor':
        want(1);
        return Math.floor(kind(args[0], 'number') as number);
      case 'contains': {
        want(2);
        const subject = kind(args[0], 'array', 'string');
        return typeof subject === 'string' ? typeof args[1] === 'string' && text(subject).includes(args[1]) : list(subject).some((v) => this.same(v, args[1]));
      }
      case 'starts_with':
        want(2);
        return text(args[0]).startsWith(text(args[1]));
      case 'ends_with':
        want(2);
        return text(args[0]).endsWith(text(args[1]));
      case 'join': {
        want(2);
        const parts = list(args[1]);
        if (parts.some((v) => typeof v !== 'string')) throw new JmesError('join() needs a list of strings.');
        const glue = text(args[0]);
        const size = (parts as string[]).reduce((n, v) => n + v.length + glue.length, 0);
        if (size > MAX_TEXT) throw new JmesError('join() would make too much text.');
        this.spend(size / 16);
        return parts.join(glue);
      }
      case 'keys':
        want(1);
        return list(Object.keys(kind(args[0], 'object') as object));
      case 'values':
        want(1);
        return list(Object.values(kind(args[0], 'object') as object));
      case 'length': {
        want(1);
        const v = kind(args[0], 'string', 'array', 'object');
        if (typeof v !== 'string') return Array.isArray(v) ? v.length : Object.keys(v as object).length;
        this.spend(v.length / 16);
        let n = 0;
        for (const _ of v) n++;
        return n;
      }
      case 'map': {
        want(2);
        const expr = ref(args[0]);
        return list(args[1]).map((v) => this.visit(expr, v));
      }
      case 'max':
      case 'min': {
        want(1);
        const l = list(args[0]);
        if (!l.length) return null;
        const t = typeOf(l[0]);
        if (l.some((v) => typeOf(v) !== t || (t !== 'number' && t !== 'string'))) throw new JmesError(`${name}() needs all numbers or all strings.`);
        return l.reduce((a, b) => ((name === 'max' ? (b as number) > (a as number) : (b as number) < (a as number)) ? b : a));
      }
      case 'max_by':
      case 'min_by': {
        want(2);
        const l = list(args[0]);
        if (!l.length) return null;
        const keys = keyed(l, ref(args[1]));
        let best = 0;
        for (let i = 1; i < l.length; i++) if (name === 'max_by' ? keys[i] > keys[best] : keys[i] < keys[best]) best = i;
        return l[best];
      }
      case 'merge':
        if (!args.length) throw new JmesError('merge() needs at least one object.');
        return Object.assign({}, ...args.map((a) => list(Object.keys(kind(a, 'object') as object)) && (a as object)));
      case 'not_null':
        if (!args.length) throw new JmesError('not_null() needs at least one argument.');
        return args.find((a) => a !== null) ?? null;
      case 'reverse': {
        want(1);
        const v = kind(args[0], 'string', 'array');
        return typeof v === 'string' ? [...text(v)].reverse().join('') : [...list(v)].reverse();
      }
      case 'sort': {
        want(1);
        const l = list(args[0]);
        if (!l.length) return [];
        const t = typeOf(l[0]);
        if (l.some((v) => typeOf(v) !== t || (t !== 'number' && t !== 'string'))) throw new JmesError('sort() needs all numbers or all strings.');
        this.spend(l.length * Math.log2(l.length + 1));
        return [...(l as (number | string)[])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      }
      case 'sort_by': {
        want(2);
        const l = list(args[0]);
        if (!l.length) return [];
        const keys = keyed(l, ref(args[1]));
        this.spend(l.length * Math.log2(l.length + 1));
        return l
          .map((v, i) => [v, keys[i], i] as const)
          .sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[2] - b[2]))
          .map(([v]) => v);
      }
      case 'sum':
        want(1);
        return numbers(args[0]).reduce((a, b) => a + b, 0);
      case 'to_array':
        want(1);
        return Array.isArray(args[0]) ? args[0] : [args[0]];
      case 'to_string':
        want(1);
        if (typeof args[0] === 'string') return args[0];
        {
          const made = jsonText(args[0], MAX_TEXT);
          if (made.cut) throw new JmesError('to_string() would make too much text.');
          this.spend(1 + made.text.length / 16);
          return made.text;
        }
      case 'to_number': {
        want(1);
        if (typeof args[0] === 'number') return args[0];
        if (typeof args[0] !== 'string') return null;
        const n = Number(args[0]);
        return args[0].trim() && Number.isFinite(n) ? n : null;
      }
      case 'type':
        want(1);
        return typeOf(args[0]);
      default:
        throw new JmesError(`There’s no JMESPath function called ${name}().`);
    }
  }
}

/** JSON text for a value, as JSON.stringify(value, null, indent) gives it, but stopping once it passes limit characters
 *  (cut is then true), so an answer that holds the same parts many times over is never written out whole. */
export function jsonText(value: unknown, limit: number, indent = 0): { text: string; cut: boolean } {
  const parts: string[] = [];
  let size = 0;
  const STOP = {};
  const put = (t: string) => {
    parts.push(t);
    size += t.length;
    if (size > limit) throw STOP;
  };
  const write = (v: unknown, depth: number) => {
    if (v === null || v === undefined || typeof v === 'function' || typeof v === 'symbol') return put('null');
    if (typeof v === 'boolean') return put(v ? 'true' : 'false');
    if (typeof v === 'number') return put(Number.isFinite(v) ? String(v) : 'null');
    if (typeof v === 'bigint') return put(String(v));
    if (typeof v === 'string') return put(JSON.stringify(v.length > limit ? v.slice(0, limit + 1) : v));
    const pad = indent ? `\n${' '.repeat(indent * (depth + 1))}` : '';
    const end = indent ? `\n${' '.repeat(indent * depth)}` : '';
    if (Array.isArray(v)) {
      if (!v.length) return put('[]');
      put('[');
      v.forEach((item, i) => {
        put(i ? `,${pad}` : pad);
        write(item, depth + 1);
      });
      return put(`${end}]`);
    }
    const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined && typeof x !== 'function' && typeof x !== 'symbol');
    if (!entries.length) return put('{}');
    put('{');
    entries.forEach(([k, x], i) => {
      put(`${i ? ',' : ''}${pad}${JSON.stringify(k)}${indent ? ': ' : ':'}`);
      write(x, depth + 1);
    });
    return put(`${end}}`);
  };
  try {
    write(value, 0);
    return { text: parts.join(''), cut: false };
  } catch (err) {
    if (err !== STOP) throw err;
    return { text: parts.join('').slice(0, limit), cut: true };
  }
}

/** The result of a JMESPath query over data. Throws JmesError for a query that can't be read or run. */
export function jmesSearch(data: unknown, query: string): unknown {
  if (query.length > 2000) throw new JmesError('The query is too long.');
  return new Interpreter().visit(new Parser().parse(query), data);
}
