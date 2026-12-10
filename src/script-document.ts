// A conservative, source-span script tree. No effect execution or serialization.
export type ScriptNode = {
  key: string | null; operator: string | null;
  start: number; end: number; valueStart: number; valueEnd: number;
  children: ScriptNode[] | null; close: number | null;
};
type Token = { text: string; start: number; end: number };
const operators = new Set(['=', '==', '!=', '<', '>', '<=', '>=', '?=']);
function tokens(source: string): Token[] {
  const out: Token[] = [];
  const re = /\s+|#[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|[{}]|\[\?[^\s#{}"\[\]]+\]|(?:[!<>=?]=|[=<>])|args\^\d+\?[+-]?\d+(?:\.\d+)?(?=$|[\s#{}])|[^\s#{}"=<>!?]+/gy;
  let p = 0;
  while (p < source.length) {
    re.lastIndex = p;
    const m = re.exec(source);
    if (!m) throw Error('Unsupported script token at ' + p);
    if (!/^[\s#]/.test(m[0])) out.push({text:m[0],start:p,end:re.lastIndex});
    p = re.lastIndex;
  }
  return out;
}
export function parseScript(source: string): ScriptNode[] {
  const t = tokens(source); let i = 0;
  function value(depth: number): Pick<ScriptNode,'valueStart'|'valueEnd'|'children'|'close'> {
    if (depth > 128) throw Error('Script nesting limit');
    const first = t[i++];
    if (!first || first.text === '}' || operators.has(first.text)) throw Error('Missing script value');
    if (first.text !== '{') return {valueStart:first.start,valueEnd:first.end,children:null,close:null};
    const children = list(depth + 1, true);
    const close = t[i++];
    return {valueStart:first.start,valueEnd:close.end,children,close:close.start};
  }
  function list(depth: number, nested: boolean): ScriptNode[] {
    const out: ScriptNode[] = [];
    while (i < t.length && t[i].text !== '}') {
      const first = t[i];
      let key: string|null = null, operator: string|null = null;
      if (first.text !== '{' && !operators.has(first.text) && operators.has(t[i+1]?.text)) {
        key = first.text; operator = t[i+1].text; i += 2;
      }
      let v = value(depth);
      // Tagged values such as rgb { ... }; keep the tag inside the value span.
      if (key !== null && v.children === null && t[i]?.text === '{') {
        const block = value(depth); v = {...block,valueStart:v.valueStart};
      }
      out.push({key,operator,start:first.start,end:v.valueEnd,...v});
    }
    if (nested && t[i]?.text !== '}') throw Error('Unclosed script block');
    if (!nested && i !== t.length) throw Error('Unexpected closing brace');
    return out;
  }
  return list(0, false);
}
// Read-only recovery for exactly one superfluous final closing brace. Never
// synthesize missing text or change source spans, and never use in write replay.
export function recoverScriptTrailingBrace(source:string):ScriptNode[] {
  try{return parseScript(source);}catch(error){
    if(!(error instanceof Error)||error.message!=='Unexpected closing brace')throw error;
    const all=tokens(source),last=all[all.length-1];
    if(last?.text!=='}')throw error;
    return parseScript(source.slice(0,last.start));
  }
}
function find(nodes: ScriptNode[], key: string): ScriptNode|undefined {
  const matches = nodes.filter(n => n.key === key);
  if (matches.length > 1) throw Error('Ambiguous repeated key: ' + key);
  if (matches[0] && matches[0].operator !== '=') throw Error('Not a direct assignment: ' + key);
  return matches[0];
}
export function directNode(source: string, path: readonly string[]): ScriptNode|undefined {
  if (!path.length) throw Error('Empty script path');
  let nodes = parseScript(source);
  for (let i=0;i<path.length;i++) {
    const n = find(nodes,path[i]);
    if (!n) return undefined;
    if (i === path.length-1) return n;
    if (!n.children || source[n.valueStart] !== '{') throw Error('Expected plain block: ' + path[i]);
    nodes = n.children;
  }
  return undefined;
}
// Set/remove a unique direct assignment. Missing parents are explicit separate edits.
// Values must themselves parse as one complete assignment; reject injected siblings.
export function editDirect(source: string, path: readonly string[], value: string|null): string {
  if (!path.length || path.some(k=>!/^[A-Za-z0-9_.@:-]+$/.test(k))) throw Error('Unsupported edit path');
  const key = path[path.length-1];
  if (value !== null) {
    const probe = key + ' = ' + value;
    const nodes = parseScript(probe);
    if (nodes.length !== 1 || nodes[0].key !== key || nodes[0].operator !== '=' || nodes[0].end !== probe.length) throw Error('Expected one complete value');
  }
  const n = directNode(source,path);
  if (n) {
    if (value === null) return source.slice(0,n.start) + source.slice(n.end);
    return source.slice(0,n.valueStart) + value + source.slice(n.valueEnd);
  }
  if (value === null) return source;
  const parent = path.length === 1 ? null : directNode(source,path.slice(0,-1));
  if (path.length > 1 && (!parent || parent.close === null || source[parent.valueStart] !== '{')) throw Error('Missing plain parent block');
  const at = parent ? parent.close! : source.length;
  const nl = source.includes('\r\n') ? '\r\n' : '\n';
  const indent = '\t'.repeat(path.length-1);
  // Do not normalize surrounding text or remove unrelated comments/whitespace.
  const next = source.slice(0,at) + nl + indent + key + ' = ' + value + nl + '\t'.repeat(Math.max(0,path.length-2)) + source.slice(at);
  parseScript(next);
  return next;
}
