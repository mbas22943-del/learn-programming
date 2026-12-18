/* تعلّم البرمجة من الصفر — ملف واحد، بدون مكتبات وبدون خطوة بناء. */
(function () {
'use strict';
const __mod = {};

/* ===== python ===== */
(function () {
/* A small Python interpreter for the lessons: enough of the language to write
   real beginner programs, with Arabic error messages. No dependencies. */
class PyError extends Error {
    constructor(message, line) {
        super(message);
        this.line = line;
    }
}
const KEYWORDS = new Set([
    'if', 'elif', 'else', 'for', 'in', 'while', 'def', 'return', 'break', 'continue', 'pass',
    'and', 'or', 'not', 'True', 'False', 'None', 'import', 'from',
]);
function syntaxError(message, line) {
    return new PyError('خطأ في الكتابة في السطر ' + line + ': ' + message, line);
}
function tokenize(src) {
    const tokens = [];
    const indents = [0];
    let i = 0;
    let line = 1;
    let atLineStart = true;
    const push = (type, value, ln) => tokens.push({ type, value, line: ln });
    const isNameStart = (ch) => /[A-Za-z_\u0600-\u06FF]/.test(ch);
    const isNamePart = (ch) => /[A-Za-z0-9_\u0600-\u06FF]/.test(ch);
    while (i < src.length) {
        if (atLineStart) {
            let j = i;
            let width = 0;
            while (j < src.length && (src[j] === ' ' || src[j] === '\t')) {
                width += src[j] === '\t' ? 4 : 1;
                j++;
            }
            if (j >= src.length) {
                i = j;
                break;
            }
            if (src[j] === '\n') {
                i = j + 1;
                line++;
                continue;
            }
            if (src[j] === '\r') {
                i = j + 1;
                continue;
            }
            if (src[j] === '#') {
                while (j < src.length && src[j] !== '\n')
                    j++;
                i = j;
                continue;
            }
            if (width > indents[indents.length - 1]) {
                indents.push(width);
                push('INDENT', '', line);
            }
            else {
                while (width < indents[indents.length - 1]) {
                    indents.pop();
                    push('DEDENT', '', line);
                }
                if (width !== indents[indents.length - 1])
                    throw syntaxError('المسافات البادئة مش مظبوطة', line);
            }
            i = j;
            atLineStart = false;
            continue;
        }
        const c = src[i];
        if (c === '\n') {
            push('NEWLINE', '', line);
            line++;
            i++;
            atLineStart = true;
            continue;
        }
        if (c === ' ' || c === '\t' || c === '\r') {
            i++;
            continue;
        }
        if (c === '#') {
            while (i < src.length && src[i] !== '\n')
                i++;
            continue;
        }
        if (c === '"' || c === "'" || ((c === 'f' || c === 'F') && (src[i + 1] === '"' || src[i + 1] === "'"))) {
            let isF = false;
            if (c === 'f' || c === 'F') {
                isF = true;
                i++;
            }
            const quote = src[i];
            i++;
            let val = '';
            let closed = false;
            while (i < src.length) {
                if (src[i] === '\\') {
                    const n = src[i + 1];
                    val += n === 'n' ? '\n' : n === 't' ? '\t' : n === '\\' ? '\\' : n === quote ? quote : '\\' + n;
                    i += 2;
                    continue;
                }
                if (src[i] === quote) {
                    closed = true;
                    i++;
                    break;
                }
                if (src[i] === '\n')
                    break;
                val += src[i];
                i++;
            }
            if (!closed)
                throw syntaxError('النص مش مقفول، ناقص علامة تنصيص', line);
            push(isF ? 'FSTRING' : 'STRING', val, line);
            continue;
        }
        if (/[0-9]/.test(c)) {
            let j = i;
            while (j < src.length && /[0-9]/.test(src[j]))
                j++;
            if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) {
                j++;
                while (j < src.length && /[0-9]/.test(src[j]))
                    j++;
            }
            push('NUMBER', Number(src.slice(i, j)), line);
            i = j;
            continue;
        }
        if (isNameStart(c)) {
            let j = i;
            while (j < src.length && isNamePart(src[j]))
                j++;
            push('NAME', src.slice(i, j), line);
            i = j;
            continue;
        }
        const three = src.slice(i, i + 3);
        const two = src.slice(i, i + 2);
        if (['**=', '//='].includes(three)) {
            push('OP', three, line);
            i += 3;
            continue;
        }
        if (['==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '**', '//'].includes(two)) {
            push('OP', two, line);
            i += 2;
            continue;
        }
        if ('+-*/%=<>()[],:.;{}!'.includes(c)) {
            push('OP', c, line);
            i++;
            continue;
        }
        throw syntaxError('الرمز ' + c + ' مش مفهوم', line);
    }
    push('NEWLINE', '', line);
    while (indents.length > 1) {
        indents.pop();
        push('DEDENT', '', line);
    }
    push('EOF', '', line);
    return tokens;
}
function parse(tokens) {
    let pos = 0;
    const peek = () => tokens[pos];
    const at = (type, value) => {
        const t = tokens[pos];
        return t && t.type === type && (value === undefined || t.value === value);
    };
    const next = () => tokens[pos++];
    const expect = (type, value) => {
        const t = tokens[pos];
        if (!t || t.type !== type || (value !== undefined && t.value !== value)) {
            const want = value !== undefined ? '"' + value + '"' : type;
            throw syntaxError('متوقع ' + want + ' بس لقيت ' + (t && t.type !== 'NEWLINE' && t.type !== 'EOF' ? '"' + t.value + '"' : 'آخر السطر'), t ? t.line : 1);
        }
        pos++;
        return t;
    };
    function parseBlock() {
        if (at('NEWLINE')) {
            next();
            if (!at('INDENT'))
                throw syntaxError('لازم تسيب مسافة بادئة جوه البلوك', peek().line);
            next();
            const stmts = [];
            while (!at('DEDENT') && !at('EOF')) {
                if (at('NEWLINE')) {
                    next();
                    continue;
                }
                stmts.push(parseStatement());
            }
            if (at('DEDENT'))
                next();
            return stmts;
        }
        return [parseStatement()];
    }
    function parseStatement() {
        const t = peek();
        const line = t.line;
        if (t.type === 'NAME') {
            if (t.value === 'if') {
                next();
                const test = parseExpr();
                expect('OP', ':');
                const body = parseBlock();
                const branches = [{ test, body }];
                let otherwise = null;
                while (at('NAME', 'elif')) {
                    next();
                    const test2 = parseExpr();
                    expect('OP', ':');
                    branches.push({ test: test2, body: parseBlock() });
                }
                if (at('NAME', 'else')) {
                    next();
                    expect('OP', ':');
                    otherwise = parseBlock();
                }
                return { type: 'If', branches, otherwise, line };
            }
            if (t.value === 'while') {
                next();
                const test = parseExpr();
                expect('OP', ':');
                const body = parseBlock();
                return { type: 'While', test, body, line };
            }
            if (t.value === 'for') {
                next();
                const name = expect('NAME').value;
                expect('NAME', 'in');
                const iter = parseExpr();
                expect('OP', ':');
                const body = parseBlock();
                return { type: 'For', name, iter, body, line };
            }
            if (t.value === 'def') {
                next();
                const name = expect('NAME').value;
                expect('OP', '(');
                const params = [];
                while (!at('OP', ')')) {
                    params.push(expect('NAME').value);
                    if (at('OP', ','))
                        next();
                }
                expect('OP', ')');
                expect('OP', ':');
                const body = parseBlock();
                return { type: 'Def', name, params, body, line };
            }
            if (t.value === 'return') {
                next();
                let value = null;
                if (!at('NEWLINE') && !at('EOF') && !at('DEDENT'))
                    value = parseExpr();
                return { type: 'Return', value, line };
            }
            if (t.value === 'break') {
                next();
                return { type: 'Break', line };
            }
            if (t.value === 'continue') {
                next();
                return { type: 'Continue', line };
            }
            if (t.value === 'pass') {
                next();
                return { type: 'Pass', line };
            }
            if (t.value === 'import' || t.value === 'from') {
                throw syntaxError('النسخة دي مش بتدعم import', line);
            }
            // assignment?
            if (tokens[pos + 1] && tokens[pos + 1].type === 'OP' && ['=', '+=', '-=', '*=', '/=', '//=', '%='].includes(tokens[pos + 1].value)) {
                const name = t.value;
                next();
                const op = next().value;
                const value = parseExpr();
                return { type: 'Assign', name, op, value, line };
            }
        }
        const expr = parseExpr();
        return { type: 'Expr', expr, line };
    }
    function parseExpr() {
        return parseOr();
    }
    function parseOr() {
        let left = parseAnd();
        while (at('NAME', 'or')) {
            next();
            const right = parseAnd();
            left = { type: 'Bool', op: 'or', left, right };
        }
        return left;
    }
    function parseAnd() {
        let left = parseNot();
        while (at('NAME', 'and')) {
            next();
            const right = parseNot();
            left = { type: 'Bool', op: 'and', left, right };
        }
        return left;
    }
    function parseNot() {
        if (at('NAME', 'not')) {
            next();
            return { type: 'Unary', op: 'not', operand: parseNot() };
        }
        return parseCompare();
    }
    function parseCompare() {
        let left = parseArith();
        while (at('OP') && ['==', '!=', '<', '>', '<=', '>='].includes(peek().value)) {
            const op = next().value;
            const right = parseArith();
            left = { type: 'Compare', op, left, right };
        }
        return left;
    }
    function parseArith() {
        let left = parseTerm();
        while (at('OP') && ['+', '-'].includes(peek().value)) {
            const op = next().value;
            const right = parseTerm();
            left = { type: 'Bin', op, left, right };
        }
        return left;
    }
    function parseTerm() {
        let left = parseUnary();
        while (at('OP') && ['*', '/', '//', '%'].includes(peek().value)) {
            const op = next().value;
            const right = parseUnary();
            left = { type: 'Bin', op, left, right };
        }
        return left;
    }
    function parseUnary() {
        if (at('OP', '-')) {
            next();
            return { type: 'Unary', op: '-', operand: parseUnary() };
        }
        if (at('OP', '+')) {
            next();
            return parseUnary();
        }
        return parsePower();
    }
    function parsePower() {
        const base = parsePostfix();
        if (at('OP', '**')) {
            next();
            const exp = parseUnary();
            return { type: 'Bin', op: '**', left: base, right: exp };
        }
        return base;
    }
    function parseArgs() {
        const args = [];
        expect('OP', '(');
        while (!at('OP', ')')) {
            args.push(parseExpr());
            if (at('OP', ','))
                next();
        }
        expect('OP', ')');
        return args;
    }
    function parsePostfix() {
        let node = parsePrimary();
        for (;;) {
            if (at('OP', '(')) {
                node = { type: 'Call', callee: node, args: parseArgs() };
                continue;
            }
            if (at('OP', '[')) {
                next();
                const index = parseExpr();
                expect('OP', ']');
                node = { type: 'Index', object: node, index };
                continue;
            }
            if (at('OP', '.')) {
                next();
                const name = expect('NAME').value;
                if (at('OP', '(')) {
                    node = { type: 'Method', object: node, name, args: parseArgs() };
                }
                else {
                    node = { type: 'Attr', object: node, name };
                }
                continue;
            }
            break;
        }
        return node;
    }
    function parsePrimary() {
        const t = peek();
        if (t.type === 'NUMBER') {
            next();
            return { type: 'Const', value: t.value };
        }
        if (t.type === 'STRING') {
            next();
            return { type: 'Const', value: t.value };
        }
        if (t.type === 'FSTRING') {
            next();
            return { type: 'FString', value: t.value };
        }
        if (t.type === 'NAME') {
            if (t.value === 'True') {
                next();
                return { type: 'Const', value: true };
            }
            if (t.value === 'False') {
                next();
                return { type: 'Const', value: false };
            }
            if (t.value === 'None') {
                next();
                return { type: 'Const', value: null };
            }
            if (KEYWORDS.has(t.value))
                throw syntaxError('"' + t.value + '" مش في مكانها هنا', t.line);
            next();
            return { type: 'Name', name: t.value, line: t.line };
        }
        if (t.type === 'OP' && t.value === '(') {
            next();
            const inner = parseExpr();
            expect('OP', ')');
            return inner;
        }
        if (t.type === 'OP' && t.value === '[') {
            next();
            const items = [];
            while (!at('OP', ']')) {
                items.push(parseExpr());
                if (at('OP', ','))
                    next();
            }
            expect('OP', ']');
            return { type: 'List', items };
        }
        throw syntaxError('مش فاهم الجزء ده', t.line);
    }
    const program = [];
    while (!at('EOF')) {
        if (at('NEWLINE')) {
            next();
            continue;
        }
        if (at('DEDENT')) {
            next();
            continue;
        }
        program.push(parseStatement());
    }
    return program;
}
class Env {
    constructor(parent) {
        this.vars = new Map();
        this.parent = parent;
    }
    get(name) {
        if (this.vars.has(name))
            return this.vars.get(name);
        if (this.parent)
            return this.parent.get(name);
        throw new PyError('الاسم "' + name + '" مش معروف. اتأكد إنك كتبته صح وعرفتّه قبل ما تستخدمه.', 0);
    }
    has(name) {
        if (this.vars.has(name))
            return true;
        return this.parent ? this.parent.has(name) : false;
    }
    set(name, value) {
        let env = this;
        while (env) {
            if (env.vars.has(name)) {
                env.vars.set(name, value);
                return;
            }
            env = env.parent;
        }
        this.vars.set(name, value);
    }
    define(name, value) {
        this.vars.set(name, value);
    }
}
const RETURN = { type: 'return' };
const BREAK = { type: 'break' };
const CONTINUE = { type: 'continue' };
function itemStr(value) {
    if (typeof value === 'string')
        return "'" + value + "'";
    return toStr(value);
}
function toStr(value) {
    if (value === null || value === undefined)
        return 'None';
    if (value === true)
        return 'True';
    if (value === false)
        return 'False';
    if (typeof value === 'number')
        return String(value);
    if (typeof value === 'string')
        return value;
    if (Array.isArray(value))
        return '[' + value.map(itemStr).join(', ') + ']';
    if (value && value.__fn)
        return '<function>';
    return String(value);
}
function truthy(value) {
    if (value === null || value === undefined || value === false)
        return false;
    if (value === 0 || value === '')
        return false;
    if (Array.isArray(value))
        return value.length > 0;
    return true;
}
function num(value, line) {
    if (typeof value === 'number')
        return value;
    if (typeof value === 'string' && value.trim() !== '' && !isNaN(Number(value)))
        return Number(value);
    if (typeof value === 'boolean')
        return value ? 1 : 0;
    throw new PyError('العملية دي محتاجة رقم، بس لقيت ' + (typeof value === 'string' ? 'نص' : toStr(value)) + '.', line);
}
function formatPrint(args) {
    return args.map(toStr).join(' ');
}
function callBuiltin(name, args, line) {
    switch (name) {
        case 'print':
            return { printed: formatPrint(args) };
        case 'len': {
            const value = args[0];
            if (typeof value === 'string')
                return value.length;
            if (Array.isArray(value))
                return value.length;
            throw new PyError('len بتحتاج نص أو قائمة.', line);
        }
        case 'range': {
            const nums = args.map((a) => num(a, line));
            const start = nums.length > 1 ? nums[0] : 0;
            const stop = nums.length > 1 ? nums[1] : nums[0];
            const step = nums.length > 2 ? nums[2] : 1;
            if (step === 0)
                throw new PyError('range محتاجة خطوة مش صفر.', line);
            const out = [];
            if (step > 0)
                for (let v = start; v < stop; v += step)
                    out.push(v);
            else
                for (let v = start; v > stop; v += step)
                    out.push(v);
            if (out.length > 100000)
                throw new PyError('range كبيرة أوي.', line);
            return out;
        }
        case 'int':
            if (args[0] === undefined)
                return 0;
            return Math.trunc(num(args[0], line));
        case 'float':
            if (args[0] === undefined)
                return 0;
            return num(args[0], line);
        case 'str':
            return toStr(args[0]);
        case 'abs':
            return Math.abs(num(args[0], line));
        case 'round':
            return Math.round(num(args[0], line));
        case 'min':
            if (Array.isArray(args[0]))
                return args[0].reduce((a, b) => (b < a ? b : a));
            return args.reduce((a, b) => (b < a ? b : a));
        case 'max':
            if (Array.isArray(args[0]))
                return args[0].reduce((a, b) => (b > a ? b : a));
            return args.reduce((a, b) => (b > a ? b : a));
        case 'sum': {
            const list = args[0];
            if (!Array.isArray(list))
                throw new PyError('sum بتحتاج قائمة.', line);
            return list.reduce((a, b) => a + num(b, line), 0);
        }
        default:
            throw new PyError('الدالة "' + name + '" مش موجودة في النسخة دي.', line);
    }
}
const BUILTINS = new Set(['print', 'len', 'range', 'int', 'float', 'str', 'abs', 'round', 'min', 'max', 'sum']);
function callMethod(object, name, args, line) {
    if (typeof object === 'string') {
        const text = object;
        switch (name) {
            case 'upper':
                return text.toUpperCase();
            case 'lower':
                return text.toLowerCase();
            case 'strip':
                return text.trim();
            case 'split':
                return args[0] ? text.split(String(args[0])) : text.split(/\s+/).filter((part) => part.length > 0);
            case 'replace':
                return text.split(String(args[0])).join(String(args[1]));
            case 'startswith':
                return text.startsWith(String(args[0]));
            case 'endswith':
                return text.endsWith(String(args[0]));
            case 'count':
                return text.split(String(args[0])).length - 1;
            case 'capitalize':
                return text.charAt(0).toUpperCase() + text.slice(1);
            default:
                throw new PyError('ميثود "' + name + '" مش موجودة للنصوص.', line);
        }
    }
    if (Array.isArray(object)) {
        switch (name) {
            case 'append':
                object.push(args[0]);
                return null;
            case 'pop':
                return args.length ? object.splice(num(args[0], line), 1)[0] : object.pop();
            case 'sort':
                object.sort((a, b) => (a > b ? 1 : a < b ? -1 : 0));
                return null;
            case 'reverse':
                object.reverse();
                return null;
            case 'count':
                return object.filter((item) => item === args[0]).length;
            case 'index':
                return object.indexOf(args[0]);
            default:
                throw new PyError('ميثود "' + name + '" مش موجودة للقوائم.', line);
        }
    }
    throw new PyError('مفيش ميثود اسمها "' + name + '" على القيمة دي.', line);
}
function runPython(source) {
    const out = [];
    let steps = 0;
    const LIMIT = 400000;
    function tick(line) {
        steps++;
        if (steps > LIMIT) {
            throw new PyError('الكود أخد وقت طويل أوي. يمكن عندك حلقة مش بتخلص (while مش بتوقف).', line);
        }
    }
    function evalExpr(node, env) {
        tick(node.line || 0);
        switch (node.type) {
            case 'Const':
                return node.value;
            case 'Name': {
                if (BUILTINS.has(node.name))
                    return { __builtin: node.name };
                return env.get(node.name);
            }
            case 'FString': {
                return String(node.value).replace(/\{([^{}]+)\}/g, (_all, expr) => {
                    const value = runSnippet(expr, env);
                    return toStr(value);
                });
            }
            case 'List':
                return node.items.map((item) => evalExpr(item, env));
            case 'Bool': {
                if (node.op === 'and') {
                    const left = evalExpr(node.left, env);
                    return truthy(left) ? evalExpr(node.right, env) : left;
                }
                const left = evalExpr(node.left, env);
                return truthy(left) ? left : evalExpr(node.right, env);
            }
            case 'Unary': {
                if (node.op === 'not')
                    return !truthy(evalExpr(node.operand, env));
                const value = evalExpr(node.operand, env);
                return -num(value, node.line);
            }
            case 'Compare': {
                const left = evalExpr(node.left, env);
                const right = evalExpr(node.right, env);
                switch (node.op) {
                    case '==':
                        return left === right;
                    case '!=':
                        return left !== right;
                    case '<':
                        return left < right;
                    case '>':
                        return left > right;
                    case '<=':
                        return left <= right;
                    case '>=':
                        return left >= right;
                }
                return false;
            }
            case 'Bin': {
                const left = evalExpr(node.left, env);
                const right = evalExpr(node.right, env);
                switch (node.op) {
                    case '+':
                        if (typeof left === 'string' || typeof right === 'string') {
                            if (typeof left === 'string' && typeof right === 'string')
                                return left + right;
                            throw new PyError('مينفعش تجمع نص مع رقم من غير str().', node.line);
                        }
                        if (Array.isArray(left) && Array.isArray(right))
                            return left.concat(right);
                        return num(left, node.line) + num(right, node.line);
                    case '-':
                        return num(left, node.line) - num(right, node.line);
                    case '*':
                        if (typeof left === 'string' && typeof right === 'number')
                            return left.repeat(Math.max(0, right));
                        if (Array.isArray(left) && typeof right === 'number') {
                            const out2 = [];
                            for (let k = 0; k < right; k++)
                                out2.push(...left);
                            return out2;
                        }
                        return num(left, node.line) * num(right, node.line);
                    case '/': {
                        const divisor = num(right, node.line);
                        if (divisor === 0)
                            throw new PyError('مينفعش تقسم على صفر.', node.line);
                        return num(left, node.line) / divisor;
                    }
                    case '//': {
                        const divisor = num(right, node.line);
                        if (divisor === 0)
                            throw new PyError('مينفعش تقسم على صفر.', node.line);
                        return Math.floor(num(left, node.line) / divisor);
                    }
                    case '%': {
                        const divisor = num(right, node.line);
                        if (divisor === 0)
                            throw new PyError('مينفعش تقسم على صفر.', node.line);
                        return num(left, node.line) % divisor;
                    }
                    case '**':
                        return Math.pow(num(left, node.line), num(right, node.line));
                }
                return null;
            }
            case 'Index': {
                const object = evalExpr(node.object, env);
                const index = evalExpr(node.index, env);
                if (typeof object === 'string' || Array.isArray(object)) {
                    let i = num(index, node.line);
                    if (i < 0)
                        i += object.length;
                    if (i < 0 || i >= object.length)
                        throw new PyError('مفيش عنصر بالرقم ده في القائمة.', node.line);
                    return object[i];
                }
                throw new PyError('مينفعش تقرأ بالشكل ده.', node.line);
            }
            case 'Attr': {
                throw new PyError('الخصائص بالشكل ده مش مدعومة.', node.line);
            }
            case 'Method': {
                const object = evalExpr(node.object, env);
                const args = node.args.map((arg) => evalExpr(arg, env));
                return callMethod(object, node.name, args, node.line);
            }
            case 'Call': {
                const args = node.args.map((arg) => evalExpr(arg, env));
                if (node.callee.type === 'Name' && BUILTINS.has(node.callee.name)) {
                    const result = callBuiltin(node.callee.name, args, node.line);
                    if (result && typeof result === 'object' && 'printed' in result) {
                        out.push(result.printed);
                        return null;
                    }
                    return result;
                }
                const fn = evalExpr(node.callee, env);
                if (fn && fn.__fn) {
                    if (args.length !== fn.params.length) {
                        throw new PyError('الدالة "' + fn.name + '" بتاخد ' + fn.params.length + ' مدخل، وانت بعتت ' + args.length + '.', node.line);
                    }
                    const local = new Env(fn.closure);
                    fn.params.forEach((param, index) => local.define(param, args[index]));
                    try {
                        execBlock(fn.body, local);
                    }
                    catch (error) {
                        if (error && error.__return)
                            return error.value;
                        throw error;
                    }
                    return null;
                }
                throw new PyError('الاسم ده مش دالة.', node.line);
            }
        }
        throw new PyError('مش فاهم التعبير ده.', node.line);
    }
    function execBlock(stmts, env) {
        for (const stmt of stmts)
            execStatement(stmt, env);
    }
    function execStatement(stmt, env) {
        tick(stmt.line || 0);
        switch (stmt.type) {
            case 'Expr':
                evalExpr(stmt.expr, env);
                return;
            case 'Assign': {
                const value = evalExpr(stmt.value, env);
                if (stmt.op === '=') {
                    env.set(stmt.name, value);
                    return;
                }
                const current = env.get(stmt.name);
                let updated;
                switch (stmt.op) {
                    case '+=':
                        updated = typeof current === 'string' ? current + toStr(value) : num(current, stmt.line) + num(value, stmt.line);
                        break;
                    case '-=':
                        updated = num(current, stmt.line) - num(value, stmt.line);
                        break;
                    case '*=':
                        updated = num(current, stmt.line) * num(value, stmt.line);
                        break;
                    case '/=':
                        updated = num(current, stmt.line) / num(value, stmt.line);
                        break;
                    case '//=':
                        updated = Math.floor(num(current, stmt.line) / num(value, stmt.line));
                        break;
                    case '%=':
                        updated = num(current, stmt.line) % num(value, stmt.line);
                        break;
                }
                env.set(stmt.name, updated);
                return;
            }
            case 'If': {
                for (const branch of stmt.branches) {
                    if (truthy(evalExpr(branch.test, env))) {
                        execBlock(branch.body, env);
                        return;
                    }
                }
                if (stmt.otherwise)
                    execBlock(stmt.otherwise, env);
                return;
            }
            case 'While': {
                for (;;) {
                    tick(stmt.line);
                    if (!truthy(evalExpr(stmt.test, env)))
                        return;
                    try {
                        execBlock(stmt.body, env);
                    }
                    catch (error) {
                        if (error === BREAK)
                            return;
                        if (error === CONTINUE)
                            continue;
                        throw error;
                    }
                }
            }
            case 'For': {
                const items = evalExpr(stmt.iter, env);
                if (!Array.isArray(items) && typeof items !== 'string') {
                    throw new PyError('for بتحتاج قائمة أو range.', stmt.line);
                }
                for (const item of items) {
                    tick(stmt.line);
                    env.set(stmt.name, item);
                    try {
                        execBlock(stmt.body, env);
                    }
                    catch (error) {
                        if (error === BREAK)
                            return;
                        if (error === CONTINUE)
                            continue;
                        throw error;
                    }
                }
                return;
            }
            case 'Def': {
                env.define(stmt.name, { __fn: true, name: stmt.name, params: stmt.params, body: stmt.body, closure: env });
                return;
            }
            case 'Return': {
                throw { __return: true, value: stmt.value ? evalExpr(stmt.value, env) : null };
            }
            case 'Break':
                throw BREAK;
            case 'Continue':
                throw CONTINUE;
            case 'Pass':
                return;
        }
    }
    function runSnippet(expr, env) {
        const wrapper = 'pyapp_value = ' + expr + '\n';
        const nodes = parse(tokenize(wrapper));
        if (nodes.length !== 1 || nodes[0].type !== 'Assign')
            throw new PyError('مش فاهم الجزء {' + expr + '} جوه النص.', 0);
        return evalExpr(nodes[0].value, env);
    }
    try {
        const program = parse(tokenize(source));
        const global = new Env(null);
        execBlock(program, global);
        return { ok: true, output: out.join('\n'), error: '' };
    }
    catch (error) {
        if (error && !error.__return && error !== BREAK && error !== CONTINUE) {
            const message = error instanceof PyError ? error.message : String(error && error.message ? error.message : error);
            return { ok: false, output: out.join('\n'), error: message };
        }
        return { ok: false, output: out.join('\n'), error: 'الكود وقف قبل ما يخلص.' };
    }
}

__mod.python = { runPython };
})();

/* ===== javascript ===== */
(function () {
/* Runs the learner's JavaScript in the page and captures console output.
   A small static guard catches the loops that would otherwise freeze the tab. */
function show(value) {
    if (typeof value === 'string')
        return value;
    if (value === undefined)
        return 'undefined';
    if (value === null)
        return 'null';
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    if (Array.isArray(value)) {
        return '[' + value.map((item) => (typeof item === 'string' ? '"' + item + '"' : show(item))).join(', ') + ']';
    }
    try {
        return JSON.stringify(value);
    }
    catch {
        return String(value);
    }
}
function translate(message) {
    if (/is not defined/.test(message))
        return 'في اسم مستخدمش قبل كده أو مكتوب غلط: ' + message;
    if (/is not a function/.test(message))
        return 'في حاجة بتحاول تستخدمها كدالة وهي مش دالة: ' + message;
    if (/Unexpected token|Unexpected end of input|Invalid or unexpected token/.test(message))
        return 'في خطأ في الكتابة: ' + message;
    if (/Cannot read propert/.test(message))
        return 'بتحاول تقرأ حاجة من قيمة فاضية (undefined): ' + message;
    if (/Assignment to constant/.test(message))
        return 'مينفعش تغير قيمة const بعد ما عرّفتها. استخدم let.';
    if (/Maximum call stack/.test(message))
        return 'الدالة بتنده نفسها من غير ما تقف (recursion مش ليه نهاية).';
    return message;
}
function runJs(code) {
    const lines = [];
    const guard = /while\s*\(\s*(true|1)\s*\)|for\s*\(\s*;\s*;\s*\)/;
    if (guard.test(code) && !/break/.test(code)) {
        return {
            ok: false,
            output: '',
            error: 'الحلقة دي مش بتوقف: while (true) أو for (;;) من غير break. ضيف شرط يخليها تخلص، أو break جوه الحلقة.',
        };
    }
    const fakeConsole = {
        log: (...args) => {
            lines.push(args.map(show).join(' '));
        },
        error: (...args) => {
            lines.push(args.map(show).join(' '));
        },
        warn: (...args) => {
            lines.push(args.map(show).join(' '));
        },
    };
    try {
        const fn = new Function('console', 'alert', '"use strict";\n' + code + '\n');
        fn(fakeConsole, () => undefined);
        return { ok: true, output: lines.join('\n'), error: '' };
    }
    catch (error) {
        const raw = error && error.message ? String(error.message) : String(error);
        let where = '';
        const stack = error && error.stack ? String(error.stack) : '';
        const match = stack.match(/<anonymous>:(\d+):(\d+)/);
        if (match) {
            const line = Number(match[1]) - 2;
            if (line > 0)
                where = ' (السطر ' + line + ')';
        }
        return { ok: false, output: lines.join('\n'), error: translate(raw) + where };
    }
}

__mod.javascript = { runJs };
})();

/* ===== highlight ===== */
(function () {
/* Syntax highlighting shared by the File page and the standalone build. */
const arabic = /[\u0600-\u06FF]+(?:[\s\u060C\u061B\u061F\u0640]+[\u0600-\u06FF]+)*/g;
function isolate(text) {
    return text.replace(arabic, '<bdi>$&</bdi>');
}
function esc(text) {
    return isolate(text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
}
function span(cls, text) {
    return '<span class="' + cls + '">' + esc(text) + '</span>';
}
function paintAttrs(attrs) {
    let out = '';
    let last = 0;
    const re = /([a-zA-Z_:][a-zA-Z0-9_:.-]*)(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+)?/g;
    let m = re.exec(attrs);
    while (m) {
        out += esc(attrs.slice(last, m.index));
        out += span('pyapp-c-attr', m[1]);
        out += span('pyapp-c-punc', m[2]);
        if (m[3])
            out += span('pyapp-c-str', m[3]);
        last = m.index + m[0].length;
        m = re.exec(attrs);
    }
    out += esc(attrs.slice(last));
    return out;
}
function highlightHtml(code) {
    let out = '';
    let last = 0;
    const re = /(<!--[\s\S]*?-->)|(<\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>])*)>/g;
    let m = re.exec(code);
    while (m) {
        out += esc(code.slice(last, m.index));
        if (m[1]) {
            out += span('pyapp-c-com', m[1]);
        }
        else {
            out += span('pyapp-c-punc', m[2]);
            out += span('pyapp-c-tag', m[3]);
            out += paintAttrs(m[4] || '');
            out += span('pyapp-c-punc', '>');
        }
        last = m.index + m[0].length;
        m = re.exec(code);
    }
    out += esc(code.slice(last));
    return out;
}
function paintBody(body) {
    let out = '';
    let last = 0;
    const re = /([a-zA-Z-]+)(\s*:\s*)([^;]+)/g;
    let m = re.exec(body);
    while (m) {
        out += esc(body.slice(last, m.index));
        out += span('pyapp-c-attr', m[1]);
        out += span('pyapp-c-punc', m[2]);
        out += span('pyapp-c-str', m[3]);
        last = m.index + m[0].length;
        m = re.exec(body);
    }
    out += esc(body.slice(last));
    return out;
}
function highlightCss(code) {
    let out = '';
    let last = 0;
    const re = /(\/\*[\s\S]*?\*\/)|([^{}]*)(\{)([^}]*)(\})/g;
    let m = re.exec(code);
    while (m) {
        out += esc(code.slice(last, m.index));
        if (m[1]) {
            out += span('pyapp-c-com', m[1]);
        }
        else {
            out += span('pyapp-c-tag', m[2]);
            out += span('pyapp-c-punc', m[3]);
            out += paintBody(m[4]);
            out += span('pyapp-c-punc', m[5]);
        }
        last = m.index + m[0].length;
        m = re.exec(code);
    }
    out += esc(code.slice(last));
    return out;
}
function highlightPython(code) {
    const keywords = new Set([
        'if', 'elif', 'else', 'for', 'in', 'while', 'def', 'return', 'break', 'continue', 'pass',
        'and', 'or', 'not', 'True', 'False', 'None', 'import', 'from',
        'print', 'len', 'range', 'int', 'float', 'str', 'abs', 'round', 'min', 'max', 'sum',
    ]);
    let out = '';
    let last = 0;
    const re = /(#[^\n]*)|(f?"[^"]*"|f?'[^']*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_\u0600-\u06FF][A-Za-z0-9_\u0600-\u06FF]*)/g;
    let m = re.exec(code);
    while (m) {
        out += esc(code.slice(last, m.index));
        if (m[1])
            out += span('pyapp-c-com', m[1]);
        else if (m[2])
            out += span('pyapp-c-str', m[2]);
        else if (m[3])
            out += span('pyapp-c-num', m[3]);
        else if (m[4]) {
            out += keywords.has(m[4]) ? span('pyapp-c-tag', m[4]) : esc(m[4]);
        }
        last = m.index + m[0].length;
        m = re.exec(code);
    }
    out += esc(code.slice(last));
    return out;
}
function highlightJs(code) {
    const keywords = new Set([
        'let', 'const', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'of', 'in', 'new',
        'true', 'false', 'null', 'undefined', 'typeof', 'console', 'log', 'break', 'continue', 'class',
    ]);
    let out = '';
    let last = 0;
    const re = /(\/\/[^\n]*)|(`[^`]*`|"[^"]*"|'[^']*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][A-Za-z0-9_$]*)/g;
    let m = re.exec(code);
    while (m) {
        out += esc(code.slice(last, m.index));
        if (m[1])
            out += span('pyapp-c-com', m[1]);
        else if (m[2])
            out += span('pyapp-c-str', m[2]);
        else if (m[3])
            out += span('pyapp-c-num', m[3]);
        else if (m[4])
            out += keywords.has(m[4]) ? span('pyapp-c-tag', m[4]) : esc(m[4]);
        last = m.index + m[0].length;
        m = re.exec(code);
    }
    out += esc(code.slice(last));
    return out;
}
function highlight(code, lang) {
    if (lang === 'js')
        return highlightJs(code);
    if (lang === 'css')
        return highlightCss(code);
    if (lang === 'py')
        return highlightPython(code);
    return highlightHtml(code);
}

__mod.highlight = { highlight, isolate };
})();

/* ===== lessons ===== */
(function () {
const trackTitle = 'مواقع الويب بـ HTML و CSS';
const webLessons = [
    {
        kind: 'web',
        id: 'html-1',
        title: 'أول صفحة HTML',
        short: 'تكتب أول صفحة وتشوفها في المعاينة',
        goal: 'في آخر الدرس تكون عارف يعني إيه HTML، وتقدر تكتب صفحة فيها عنوان وفقرة.',
        blocks: [
            { t: 'p', text: 'أي موقع بتفتحه على الموبايل أو الكمبيوتر هو في الأصل ملف اسمه HTML. الملف ده مش برنامج، هو نص فيه علامات صغيرة اسمها وسوم (tags)، كل وسم بيقول للمتصفح: الجزء ده عنوان، ده فقرة، ده صورة.' },
            { t: 'p', text: 'الوسم ليه بداية ونهاية: بيبدأ بـ <h1> وبيقفل بـ </h1>، وأي حاجة بينهم هي المحتوى اللي بيتعرض.' },
            { t: 'code', code: '<h1>مرحبا</h1>\n<p>دي أول صفحة ليا.</p>', caption: 'وسمين بس: عنوان وفقرة' },
            { t: 'key', text: 'القاعدة اللي متتنسيش: كل وسم بيفتح لازم يقفل.' },
            { t: 'bullets', items: ['h1 هو أكبر عنوان في الصفحة', 'p هي الفقرة', 'body هو الجسم اللي جواه كل حاجة بتتعرض'] },
        ],
        example: '<!DOCTYPE html>\n<html>\n  <body>\n    <h1>مرحبا بيا</h1>\n    <p>دي أول صفحة ليا.</p>\n  </body>\n</html>',
        starter: '<h1>مرحبا بيا</h1>\n<p>دي أول صفحة ليا.</p>',
        quiz: [
            { q: 'إيه اللي بيعمله الوسم h1؟', options: ['بيكتب فقرة طويلة', 'بيعمل أكبر عنوان في الصفحة', 'بيضيف صورة'], correct: 1, explain: 'h1 هو العنوان الرئيسي، والأرقام من 1 لـ 6 بتصغّر العنوان.' },
            { q: 'إزاي بنقفل وسم الفقرة p؟', options: ['</p>', '<p>', '<p/>'], correct: 0, explain: 'القفل بيبقى نفس اسم الوسم، وقبله شرطة مائلة /.' },
        ],
        task: {
            prompt: 'اكتب صفحة فيها عنوان h1 مكتوب فيه كلمة مرحبا، وتحته فقرة p فيها سطر عن نفسك.',
            starter: '<h1></h1>\n<p></p>',
            checks: [
                { kind: 'el', tag: 'h1', text: 'مرحبا', hint: 'محتاج عنوان h1 وجواه كلمة مرحبا' },
                { kind: 'el', tag: 'p', nonEmpty: true, hint: 'محتاج فقرة p فيها كلام' },
            ],
            solution: '<h1>مرحبا</h1>\n<p>اسمي محمود، وببدأ أتعلم برمجة النهارده.</p>',
        },
    },
    {
        kind: 'web',
        id: 'html-2',
        title: 'عناوين، فقرات، وتشديد',
        short: 'ترتب صفحتك وتبرز الكلام المهم',
        goal: 'تستخدم العناوين من h1 لـ h6، وتبرز كلمة جوه الفقرة بـ strong و em.',
        blocks: [
            { t: 'p', text: 'الصفحة اللي كلها عنوان واحد وفقرة واحدة بتبقى صعبة في القراية. عشان كده فيه عناوين بدرجات: h1 أكبر واحد، وبعده h2 و h3 لحد h6.' },
            { t: 'p', text: 'جوه الفقرة نفسها ممكن تبرز كلمة: strong بتخليها عريضة، و em بتخليها مائلة. الاتنين بيقفلوا عادي.' },
            { t: 'code', code: '<h1>محمد</h1>\n<h2>طالب</h2>\n<p>بحب <strong>الرياضيات</strong> وبذاكر <em>كل يوم</em>.</p>', caption: 'عنوان رئيسي، عنوان فرعي، وفقرة فيها تشديد' },
            { t: 'callout', title: 'الترتيب مهم', text: 'خلي h1 واحد بس في الصفحة، وبعده h2 للفصول، وبعده h3 للتفاصيل. متبدأش بـ h4 من غير h2 قبله.', tone: 'note' },
        ],
        example: '<h1>محمد</h1>\n<h2>طالب</h2>\n<p>بحب <strong>الرياضيات</strong> وبذاكر <em>كل يوم</em>.</p>',
        starter: '<h1>محمد</h1>\n<h2>طالب</h2>\n<p>بحب <strong>الرياضيات</strong> وبذاكر <em>كل يوم</em>.</p>',
        quiz: [
            { q: 'إيه الفرق بين h2 و h4؟', options: ['مفيش فرق خالص', 'h2 عنوان أعلى درجة من h4', 'h4 أكبر من h2'], correct: 1, explain: 'كل ما الرقم يزيد، العنوان يبقى أصغر وأقل أهمية.' },
            { q: 'عايز كلمة تبقى عريضة جوه الفقرة. تستخدم إيه؟', options: ['strong', 'em', 'br'], correct: 0, explain: 'strong بتعمل تشديد عريض، em بتعمل مائل.' },
        ],
        task: {
            prompt: 'اعمل عنوان فرعي h2، وتحته فقرة فيها كلمة واحدة على الأقل جوه strong وكلمة جوه em.',
            starter: '<h2></h2>\n<p></p>',
            checks: [
                { kind: 'el', tag: 'h2', nonEmpty: true, hint: 'محتاج عنوان h2 فيه كلام' },
                { kind: 'el', tag: 'strong', nonEmpty: true, hint: 'محتاج كلمة جوه strong' },
                { kind: 'el', tag: 'em', nonEmpty: true, hint: 'محتاج كلمة جوه em' },
            ],
            solution: '<h2>عنيا</h2>\n<p>بحب <strong>الكورة</strong> وبذاكر <em>بليل</em>.</p>',
        },
    },
    {
        kind: 'web',
        id: 'html-3',
        title: 'قوائم وروابط',
        short: 'قوائم مرقّمة ولينكات بتودّي لمكان تاني',
        goal: 'تعمل قائمة نقط ولينك بيفتح صفحة تانية.',
        blocks: [
            { t: 'p', text: 'القوائم في HTML نوعين: ul قائمة نقط، و ol قائمة مرقّمة. جواهم بنحط عناصر li، عنصر لكل سطر.' },
            { t: 'code', code: '<ul>\n  <li>عيش</li>\n  <li>لبن</li>\n  <li>بيض</li>\n</ul>', caption: 'قائمة نقط فيها تلات عناصر' },
            { t: 'p', text: 'اللينك بيبقى وسم a، والرابط نفسه بيتحط في href. لما حد يدوس عليه المتصفح يفتح العنوان اللي في href.' },
            { t: 'code', code: '<a href="https://www.wikipedia.org">ويكيبيديا</a>', caption: 'لينك بيفتح ويكيبيديا' },
            { t: 'key', text: 'الكلام اللي بين <a> و </a> هو اللي بيتقرا، واللي في href هو اللي بيتفتح.' },
        ],
        example: '<h2>مشترياتي</h2>\n<ul>\n  <li>عيش</li>\n  <li>لبن</li>\n  <li>بيض</li>\n</ul>\n<a href="https://www.wikipedia.org">ويكيبيديا</a>',
        starter: '<h2>مشترياتي</h2>\n<ul>\n  <li>عيش</li>\n  <li>لبن</li>\n  <li>بيض</li>\n</ul>\n<a href="https://www.wikipedia.org">ويكيبيديا</a>',
        quiz: [
            { q: 'إيه الوسم اللي بيعمل عنصر جوه القائمة؟', options: ['li', 'ul', 'ol'], correct: 0, explain: 'li هو العنصر، و ul أو ol هما القائمة نفسها.' },
            { q: 'فين بنكتب عنوان اللينك؟', options: ['جوه href', 'جوه a نفسه', 'في وسم link'], correct: 0, explain: 'href بيشيل العنوان، والكلام بين الوسمين هو اللي بيتقرا.' },
        ],
        task: {
            prompt: 'اعمل قائمة ul فيها 3 عناصر على الأقل، وتحتها لينك a بيروح لأي موقع بتحبه.',
            starter: '<ul>\n  <li></li>\n</ul>\n<a href="">لينك</a>',
            checks: [
                { kind: 'el', tag: 'ul', hint: 'محتاج قائمة ul' },
                { kind: 'el', tag: 'li', minCount: 3, nonEmpty: true, hint: 'محتاج 3 عناصر li على الأقل وجواهم كلام' },
                { kind: 'el', tag: 'a', attr: { name: 'href', value: 'http' }, hint: 'محتاج لينك a فيه href فيه عنوان كامل' },
            ],
            solution: '<ul>\n  <li>أذاكر</li>\n  <li>أتمرن</li>\n  <li>أنام بدري</li>\n</ul>\n<a href="https://www.youtube.com">يوتيوب</a>',
        },
    },
    {
        kind: 'web',
        id: 'css-1',
        title: 'أول لمسة CSS',
        short: 'تغيّر الألوان وحجم الخط',
        goal: 'تعرف تكتب CSS جوه الصفحة وتغيّر لون النص ولون الخلفية وحجم الخط.',
        blocks: [
            { t: 'p', text: 'HTML بيبني الهيكل، و CSS بتعمل الشكل: الألوان، الخطوط، المسافات. بنكتبها جوه وسم style.' },
            { t: 'p', text: 'القاعدة في CSS ليها شكل ثابت: بنكتب اسم العنصر، وبعده قوسين مجعّدين، وجواهم الخاصية والقيمة وبينهم نقطتين.' },
            { t: 'code', code: '<style>\n  h1 {\n    color: red;\n    font-size: 40px;\n  }\n  body {\n    background-color: #f0f0f0;\n  }\n</style>\n<h1>مرحبا</h1>', caption: 'العنوان أحمر وخلفية الصفحة رمادي فاتح' },
            { t: 'bullets', items: ['color: لون النص', 'background-color: لون الخلفية', 'font-size: حجم الخط'] },
            { t: 'callout', title: 'الألوان', text: 'ممكن تكتب اسم اللون زي red أو blue، أو كود اللون زي #f0f0f0.', tone: 'note' },
        ],
        example: '<style>\n  h1 { color: red; font-size: 40px; }\n  body { background-color: #f0f0f0; }\n</style>\n<h1>مرحبا</h1>',
        starter: '<style>\n  h1 {\n    color: red;\n  }\n</style>\n<h1>مرحبا</h1>',
        quiz: [
            { q: 'إيه اللي بيغيّر لون الكلام؟', options: ['color', 'background-color', 'font-size'], correct: 0, explain: 'color للنص، و background-color للخلفية.' },
            { q: 'فين بنكتب كود CSS؟', options: ['جوه وسم style', 'جوه وسم script', 'جوه وسم p'], correct: 0, explain: 'style هي اللي المتصفح بيفهم منها إن ده كود تنسيق.' },
        ],
        task: {
            prompt: 'غيّر لون عنوان h1 لأي لون بتحبه، وخلّي خلفية الصفحة لون تاني.',
            starter: '<style>\n  h1 {\n    color: ;\n  }\n  body {\n    background-color: ;\n  }\n</style>\n<h1>مرحبا</h1>',
            checks: [
                { kind: 'css', props: ['color'], selector: 'h1', hint: 'محتاج color في قاعدة h1' },
                { kind: 'css', props: ['background-color', 'background'], hint: 'محتاج background-color في قاعدة body' },
            ],
            solution: '<style>\n  h1 { color: #1a73e8; }\n  body { background-color: #f6f6f6; }\n</style>\n<h1>مرحبا</h1>',
        },
    },
    {
        kind: 'web',
        id: 'css-2',
        title: 'الكلاسات: تنسيق ناس معينة',
        short: 'تنسّق عناصر مختارة من غير ما تلمس الباقي',
        goal: 'تعمل كلاس وتستخدمه على أكتر من عنصر، وتفرّق بينه وبين id.',
        blocks: [
            { t: 'p', text: 'لو كتبت p في CSS، كل الفقرات هتتأثر. عشان تنسّق فقرات معينة بس، بتعمل كلاس: بتديه اسم في HTML، وبتنادي عليه في CSS بنقطة قبله.' },
            { t: 'code', code: '<style>\n  .muted {\n    color: gray;\n    font-size: 14px;\n  }\n</style>\n<p class="muted">سطر هادي</p>\n<p>سطر عادي</p>', caption: 'الكلاس muted أثر على الفقرة الأولى بس' },
            { t: 'p', text: 'الـ id شبه الكلاس بس بيتكتب بعلامة #، والفكرة إنه لعنصر واحد بس في الصفحة. الكلاس بيتكرر، الـ id لأ.' },
            { t: 'key', text: 'كلاس = نقطة في CSS. id = علامة #. الاتنين بيتكتبوا في HTML في نفس المكان اللي هو class و id.' },
        ],
        example: '<style>\n  .muted { color: gray; font-size: 14px; }\n</style>\n<p class="muted">سطر هادي</p>\n<p>سطر عادي</p>',
        starter: '<style>\n  .muted {\n    color: gray;\n  }\n</style>\n<p class="muted">سطر هادي</p>\n<p>سطر عادي</p>',
        quiz: [
            { q: 'إزاي بنكتب الكلاس card في CSS؟', options: ['.card', '#card', 'card'], correct: 0, explain: 'الكلاس بنقطة قبله، والـ id بعلامة #.' },
            { q: 'الكلاس الواحد ينفع على كام عنصر؟', options: ['عنصر واحد بس', 'أي عدد من العناصر', 'اتنين بالظبط'], correct: 1, explain: 'الكلاس بيتكرر على أي عدد. الـ id هو اللي لعنصر واحد.' },
        ],
        task: {
            prompt: 'اعمل كلاس اسمه card وطبّقه على فقرتين، وخلّي لون النص في الكلاس ده أزرق.',
            starter: '<style>\n  .card {\n    color: ;\n  }\n</style>\n<p class="card"></p>\n<p class="card"></p>',
            checks: [
                { kind: 'el', tag: 'p', minCount: 2, attr: { name: 'class', value: 'card' }, hint: 'محتاج فقرتين عليهم class="card"' },
                { kind: 'css', props: ['color'], selector: '.card', hint: 'محتاج color في قاعدة .card' },
            ],
            solution: '<style>\n  .card { color: #1a73e8; }\n</style>\n<p class="card">أول سطر</p>\n<p class="card">تاني سطر</p>',
        },
    },
    {
        kind: 'web',
        id: 'css-3',
        title: 'الصندوق: مسافات وحدود',
        short: 'مسافات وحدود وزوايا مدوّرة',
        goal: 'تعمل صندوق شكله مرتب: مسافة جوه، مسافة بره، خط حواليه، وزوايا مدوّرة.',
        blocks: [
            { t: 'p', text: 'كل عنصر في الصفحة بيتعامل كأنه صندوق. جوه الصندوق في مسافة بين المحتوى والحدود اسمها padding، وبره الصندوق في مسافة بينه وبين اللي جنبه اسمها margin.' },
            { t: 'bullets', items: ['padding: المسافة الجوه، بين الكلام والحدود', 'margin: المسافة البره، بين الصندوق واللي حواليه', 'border: الخط اللي حوالين الصندوق', 'border-radius: تدوير الزوايا'] },
            { t: 'code', code: '<style>\n  .box {\n    background-color: #f6f6f6;\n    padding: 16px;\n    margin: 12px;\n    border: 2px solid #999;\n    border-radius: 8px;\n  }\n</style>\n<div class="box">كلام جوه الصندوق</div>', caption: 'صندوق رمادي بحدود وزوايا مدوّرة' },
            { t: 'callout', title: 'solid يعني إيه؟', text: 'في border بنكتب التلاتة مع بعض: السمك، ونوع الخط، ولونه. زي 2px solid #999.', tone: 'note' },
        ],
        example: '<style>\n  .box {\n    background-color: #f6f6f6;\n    padding: 16px;\n    border: 2px solid #999;\n    border-radius: 8px;\n  }\n</style>\n<div class="box">كلام جوه الصندوق</div>',
        starter: '<style>\n  .box {\n    background-color: #f6f6f6;\n    padding: 16px;\n    border: 2px solid #999;\n    border-radius: 8px;\n  }\n</style>\n<div class="box">كلام جوه الصندوق</div>',
        quiz: [
            { q: 'عايز مسافة بين الكلام والحدود. تستخدم إيه؟', options: ['margin', 'padding', 'border-radius'], correct: 1, explain: 'padding جوه الصندوق، و margin بره.' },
            { q: 'إيه اللي بيدوّر زوايا الصندوق؟', options: ['border-radius', 'border', 'padding'], correct: 0, explain: 'border-radius هو اللي بيعمل الزوايا المدوّرة.' },
        ],
        task: {
            prompt: 'اعمل div بكلاس box فيه padding و border و border-radius، وخلّي له خلفية بلون.',
            starter: '<style>\n  .box {\n  }\n</style>\n<div class="box">كلام جوه الصندوق</div>',
            checks: [
                { kind: 'css', props: ['padding'], selector: '.box', hint: 'محتاج padding في قاعدة .box' },
                { kind: 'css', props: ['border'], selector: '.box', hint: 'محتاج border في قاعدة .box' },
                { kind: 'css', props: ['border-radius'], selector: '.box', hint: 'محتاج border-radius في قاعدة .box' },
                { kind: 'css', props: ['background-color', 'background'], selector: '.box', hint: 'محتاج خلفية للصندوق' },
            ],
            solution: '<style>\n  .box {\n    padding: 20px;\n    border: 2px solid #333;\n    border-radius: 12px;\n    background-color: #eef6f3;\n  }\n</style>\n<div class="box">كلام جوه الصندوق</div>',
        },
        challenge: {
            prompt: 'تحدي: اعمل كارت فيه عنوان h2 وفقرة p، وحط على الكارت كلاس card، وخلّي له padding و border-radius وخلفية، وخلّي لون العنوان أزرق.',
            starter: '<style>\n  .card {\n  }\n</style>\n<div class="card">\n  <h2></h2>\n  <p></p>\n</div>',
            checks: [
                { kind: 'el', tag: 'h2', nonEmpty: true, hint: 'محتاج عنوان h2 جوه الكارت' },
                { kind: 'css', props: ['padding'], selector: '.card', hint: 'محتاج padding في .card' },
                { kind: 'css', props: ['border-radius'], selector: '.card', hint: 'محتاج border-radius في .card' },
                { kind: 'css', props: ['color'], selector: 'h2', hint: 'محتاج لون للعنوان h2' },
            ],
            solution: '<style>\n  .card {\n    padding: 16px;\n    border-radius: 12px;\n    background-color: #f6f6f6;\n  }\n  h2 {\n    color: #1a73e8;\n  }\n</style>\n<div class="card">\n  <h2>عنوان الكارت</h2>\n  <p>كلام تحت العنوان.</p>\n</div>',
        },
    },
    {
        kind: 'web',
        id: 'css-4',
        title: 'رصّ العناصر بـ Flex',
        short: 'تخلي العناصر جنب بعض في صف واحد',
        goal: 'تستخدم display: flex و gap عشان ترصّ صناديق جنب بعض.',
        blocks: [
            { t: 'p', text: 'الصناديق العادية بتقع تحت بعض. لما تحط على الأب display: flex، أولاده بيقفوا جنب بعض في صف واحد.' },
            { t: 'code', code: '<style>\n  .row {\n    display: flex;\n    gap: 12px;\n  }\n  .item {\n    padding: 12px;\n    background-color: #eef6f3;\n    border-radius: 8px;\n  }\n</style>\n<div class="row">\n  <div class="item">واحد</div>\n  <div class="item">اتنين</div>\n  <div class="item">تلاتة</div>\n</div>', caption: 'تلات صناديق في صف، وبينهم مسافة' },
            { t: 'bullets', items: ['display: flex بتحوّل الأب لصف', 'gap بتحط مسافة بين العناصر', 'justify-content بترتب الصف أفقياً', 'align-items بترتب الصف رأسياً'] },
            { t: 'key', text: 'display: flex بتتكتب على الأب، مش على العناصر نفسها.' },
        ],
        example: '<style>\n  .row { display: flex; gap: 12px; }\n  .item { padding: 12px; background-color: #eef6f3; border-radius: 8px; }\n</style>\n<div class="row">\n  <div class="item">واحد</div>\n  <div class="item">اتنين</div>\n  <div class="item">تلاتة</div>\n</div>',
        starter: '<style>\n  .row {\n    display: flex;\n    gap: 12px;\n  }\n  .item {\n    padding: 12px;\n    background-color: #eef6f3;\n  }\n</style>\n<div class="row">\n  <div class="item">واحد</div>\n  <div class="item">اتنين</div>\n  <div class="item">تلاتة</div>\n</div>',
        quiz: [
            { q: 'فين بتكتب display: flex؟', options: ['على العنصر الأب', 'على كل عنصر لوحده', 'جوه وسم body'], correct: 0, explain: 'الأب هو اللي بيرص أولاده، فبتتكتب عليه.' },
            { q: 'إيه وظيفة gap؟', options: ['مسافة بين العناصر', 'لون الخلفية', 'حجم الخط'], correct: 0, explain: 'gap بتحدد المسافة بين العناصر جوه الصف.' },
        ],
        task: {
            prompt: 'اعمل صف فيه 3 صناديق: الأب عليه display: flex و gap، وكل صندوق فيه كلام.',
            starter: '<style>\n  .row {\n  }\n  .item {\n    padding: 12px;\n    background-color: #eef6f3;\n  }\n</style>\n<div class="row">\n  <div class="item"></div>\n  <div class="item"></div>\n  <div class="item"></div>\n</div>',
            checks: [
                { kind: 'css', props: ['display'], value: 'flex', selector: '.row', hint: 'محتاج display: flex في قاعدة .row' },
                { kind: 'css', props: ['gap'], hint: 'محتاج gap بين العناصر' },
                { kind: 'el', tag: 'div', minCount: 3, attr: { name: 'class', value: 'item' }, hint: 'محتاج 3 صناديق عليهم class="item"' },
            ],
            solution: '<style>\n  .row { display: flex; gap: 12px; }\n  .item { padding: 12px; background-color: #eef6f3; border-radius: 8px; }\n</style>\n<div class="row">\n  <div class="item">واحد</div>\n  <div class="item">اتنين</div>\n  <div class="item">تلاتة</div>\n</div>',
        },
        challenge: {
            prompt: 'تحدي: خلي الصف .row في النص بـ justify-content: center، وخلّي كل صندوق .item ياخد مساحة متساوية بـ flex: 1.',
            starter: '<style>\n  .row {\n    display: flex;\n    gap: 12px;\n  }\n  .item {\n    padding: 12px;\n    background-color: #eef6f3;\n  }\n</style>\n<div class="row">\n  <div class="item">واحد</div>\n  <div class="item">اتنين</div>\n  <div class="item">تلاتة</div>\n</div>',
            checks: [
                { kind: 'css', props: ['justify-content'], value: 'center', hint: 'محتاج justify-content: center في .row' },
                { kind: 'css', props: ['flex'], selector: '.item', hint: 'محتاج flex: 1 في .item' },
            ],
            solution: '<style>\n  .row {\n    display: flex;\n    gap: 12px;\n    justify-content: center;\n  }\n  .item {\n    flex: 1;\n    padding: 12px;\n    background-color: #eef6f3;\n  }\n</style>\n<div class="row">\n  <div class="item">واحد</div>\n  <div class="item">اتنين</div>\n  <div class="item">تلاتة</div>\n</div>',
        },
    },
];
const playgroundStarter = '<h1>جرب بنفسك</h1>\n<p>غيّر الكود وشوف النتيجة على طول.</p>\n\n<style>\n  h1 {\n    color: #1a73e8;\n  }\n</style>';
const pyLessons = [
    {
        kind: 'py',
        id: 'py-1',
        title: 'أول برنامج بايثون',
        short: 'تطبع أول سطر على الشاشة',
        goal: 'تعرف تشغّل كود بايثون وتطبع كلام على الشاشة بدالة print.',
        blocks: [
            { t: 'p', text: 'بايثون لغة برمجة بتتكتب سطر سطر، والمتصفح بينفذها هنا على طول. أول حاجة هتعملها: تطبع كلام على الشاشة بدالة اسمها print.' },
            { t: 'code', code: 'print("مرحبا")', caption: 'سطر واحد بيطبع كلمة مرحبا' },
            { t: 'p', text: 'أي كلام بين علامتين تنصيص بيتعامل كنص، و print بتطبعه. لو شلت العلامات، بايثون هتفكر إنه اسم متغير.' },
            { t: 'key', text: 'الكود كله إنجليزي، بس الكلام اللي بين العلامات تكتبه بالعربي زي ما تحب.' },
            { t: 'bullets', items: ['print بتطبع سطر جديد في كل مرة', 'النص لازم يكون بين علامتين تنصيص', 'الأقواس بعد print ضرورية'] },
        ],
        example: 'print("مرحبا")\nprint("بدأت أتعلم بايثون")',
        starter: 'print("مرحبا")',
        quiz: [
            { q: 'إيه اللي بيطبعه السطر ده؟', code: 'print("مرحبا")', options: ['مرحبا', 'علامات التنصيص كمان', 'كلمة print'], correct: 0, explain: 'print بتطبع اللي جوه الأقواس بس، من غير علامات التنصيص.' },
            { q: 'لو كتبت print بدون أقواس، إيه اللي يحصل؟', options: ['هيطبع كلمة print', 'خطأ في الكود', 'مش هيحصل حاجة'], correct: 1, explain: 'print دالة، ولازم تتكتب بأقواس حواليها.' },
        ],
        task: {
            prompt: 'اطبع سطرين: الأول فيه كلمة مرحبا، والتاني فيه: بدأت أتعلم بايثون',
            starter: 'print("مرحبا")\n',
            checks: [
                { kind: 'run', output: ['مرحبا', 'بدأت أتعلم بايثون'], hint: 'لازم يطلع سطرين بالظبط: مرحبا، وبعده بدأت أتعلم بايثون' },
            ],
            solution: 'print("مرحبا")\nprint("بدأت أتعلم بايثون")',
        },
    },
    {
        kind: 'py',
        id: 'py-2',
        title: 'المتغيرات والأرقام',
        short: 'تخزن قيم وتحسب بيها',
        goal: 'تعمل متغير وتخزن فيه رقم، وتحسب بيه وتطبع الناتج.',
        blocks: [
            { t: 'p', text: 'المتغير اسم بتخزن فيه قيمة عشان تستخدمها بعدين. في بايثون بتكتب الاسم وبعده علامة = وبعدها القيمة.' },
            { t: 'code', code: 'price = 15\ncount = 3\nprint(price * count)', caption: 'بنخزن رقمين وبنضربهم' },
            { t: 'p', text: 'علامة = هنا معناها خزّن، مش يساوي في الرياضة. والعمليات الحسابية زي ما هي: + للجمع، - للطرح، * للضرب، / للقسمة.' },
            { t: 'bullets', items: ['الاسم بيتكتب من غير مسافات', 'المتغير ينفع تغير قيمته في أي وقت', 'print بتطبع قيمة المتغير لما تكتب اسمه من غير علامات تنصيص'] },
        ],
        example: 'price = 15\ncount = 3\nprint(price * count)',
        starter: 'price = 15\ncount = 3\nprint(price)',
        quiz: [
            { q: 'إيه معنى السطر ده؟', code: 'x = 5', options: ['x يساوي 5 رياضياً', 'خزّن القيمة 5 في المتغير x', 'اطبع 5'], correct: 1, explain: 'في بايثون = بتخزن قيمة في متغير.' },
            { q: 'إزاي تطبع قيمة المتغير name؟', options: ['print("name")', 'print(name)', 'name.print()'], correct: 1, explain: 'من غير علامات تنصيص، عشان تطبع القيمة مش الكلمة نفسها.' },
        ],
        task: {
            prompt: 'عرّف متغير اسمه price فيه 15، ومتغير اسمه count فيه 3، واطبع حاصل ضربهم.',
            starter: 'price = 15\ncount = 3\n',
            checks: [
                { kind: 'run', output: ['45'], code: 'price\\s*=\\s*15', hint: 'لازم تطبع 45 (15 في 3)، وتكون مستخدم متغيرات اسمها price و count' },
            ],
            solution: 'price = 15\ncount = 3\nprint(price * count)',
        },
    },
    {
        kind: 'py',
        id: 'py-3',
        title: 'النصوص و f-strings',
        short: 'تحط قيمة متغير جوه جملة',
        goal: 'تستخدم f-string عشان تحط قيمة متغير جوه نص.',
        blocks: [
            { t: 'p', text: 'لو عايز تطبع جملة فيها اسم متغير، أسهل طريقة هي f-string: تحط f قبل علامة التنصيص، وبعدها تحط اسم المتغير بين قوسين مجعدين.' },
            { t: 'code', code: 'name = "محمود"\nprint(f"أهلا {name}")', caption: 'الناتج: أهلا محمود' },
            { t: 'p', text: 'من غير الـ f، اللي بين القوسين المجعدين هيطلع زي ما هو، مش قيمته.' },
            { t: 'key', text: 'الـ f قبل التنصيص هي اللي بتخلي بايثون تستبدل {name} بقيمته.' },
        ],
        example: 'name = "محمود"\nprint(f"أهلا {name}")',
        starter: 'name = "محمود"\nprint(name)',
        quiz: [
            { q: 'إيه وظيفة الـ f قبل علامة التنصيص؟', options: ['بتخلي النص يتقري', 'بتخلي بايثون تحط قيم المتغيرات اللي بين القوسين المجعدين', 'بتعمل سطر جديد'], correct: 1, explain: 'الـ f بتخلي النص يقبل {اسم المتغير} ويتحول لقيمته.' },
            { q: 'لو شلت الـ f من قبل علامة التنصيص، إيه اللي يطلع؟', code: 'print("أهلا {name}")', options: ['أهلا محمود', 'أهلا {name}', 'خطأ'], correct: 1, explain: 'من غير f، بايثون بتطبع النص زي ما هو.' },
        ],
        task: {
            prompt: 'حط في المتغير name القيمة محمود، واطبع جملة: أهلا محمود، باستخدام f-string.',
            starter: 'name = "محمود"\nprint("أهلا ")\n',
            checks: [
                { kind: 'run', output: ['أهلا محمود'], code: 'f["\']', hint: 'لازم يطلع: أهلا محمود، وباستخدام f-string (f قبل علامة التنصيص)' },
            ],
            solution: 'name = "محمود"\nprint(f"أهلا {name}")',
        },
    },
    {
        kind: 'py',
        id: 'py-4',
        title: 'الشروط: if و else',
        short: 'تخلي الكود يقرر لوحده',
        goal: 'تكتب شرط بسيط بـ if و else، وتعرف إزاي المسافة البادئة بتحدد البلوك.',
        blocks: [
            { t: 'p', text: 'عشان الكود ياخد قرار، بنستخدم if: لو الشرط صح ينفذ اللي تحته، ولو غلط ينفذ else.' },
            { t: 'code', code: 'score = 15\nif score > 10:\n    print("نجحت")\nelse:\n    print("حاول تاني")', caption: 'الناتج: نجحت' },
            { t: 'p', text: 'السطور اللي جوه if لازم تكون مزحزحة لليمين بمسافة بادئة، والسطور اللي جوه else نفس الكلام. بايثون بتعرف البلوك من المسافة دي.' },
            { t: 'callout', title: 'المسافة البادئة مش زينة', text: 'لو السطور مش متساوية في المسافة البادئة، بايثون هتطلعلك خطأ. استخدم زرار Tab.', tone: 'note' },
        ],
        example: 'score = 15\nif score > 10:\n    print("نجحت")\nelse:\n    print("حاول تاني")',
        starter: 'score = 15\nif score > 10:\n    print("نجحت")\nelse:\n    print("حاول تاني")',
        quiz: [
            { q: 'إمتى ينفذ الكود اللي جوه else؟', options: ['لما الشرط يبقى صح', 'لما الشرط يبقى غلط', 'دايماً'], correct: 1, explain: 'else بتتنفذ لما شرط if ميتحققش.' },
            { q: 'إيه اللي بيحدد الكود اللي جوه if؟', options: ['المسافة البادئة', 'الأقواس', 'علامات التنصيص'], correct: 0, explain: 'بايثون بتعتمد على المسافة البادئة في تحديد البلوك.' },
        ],
        task: {
            prompt: 'حط في المتغير x القيمة 7، واطبع كبير لو x أكبر من 5، واطبع صغير لو مش كده.',
            starter: 'x = 7\n',
            checks: [
                { kind: 'run', output: ['كبير'], code: 'if\\s+x\\s*>\\s*5', hint: 'لازم يطلع: كبير، ومستخدم if x > 5' },
            ],
            solution: 'x = 7\nif x > 5:\n    print("كبير")\nelse:\n    print("صغير")',
        },
    },
    {
        kind: 'py',
        id: 'py-5',
        title: 'الحلقات: for و range',
        short: 'تكرر الكود من غير ما تكرره بنفسك',
        goal: 'تستخدم for و range عشان تكرر سطر عدد مرات.',
        blocks: [
            { t: 'p', text: 'لو عايز تطبع الأرقام من 1 لـ 5، مش هتكتب print خمس مرات. بتكتب حلقة for مرة واحدة وبتلف لوحدها.' },
            { t: 'code', code: 'for i in range(1, 6):\n    print(i)', caption: 'بيطبع 1 2 3 4 5 كل واحد في سطر' },
            { t: 'p', text: 'range(1, 6) بتولد الأرقام من 1 لحد 6 من غير ما تدخل 6 نفسها. والمتغير i بياخد رقم جديد في كل لفة.' },
            { t: 'bullets', items: ['الرقم الأخير في range مش داخل', 'range(3) بتدي 0 و 1 و 2', 'جوه الحلقة المسافة البادئة زي if بالظبط'] },
        ],
        example: 'for i in range(1, 6):\n    print(i)',
        starter: 'for i in range(1, 6):\n    print(i)',
        quiz: [
            { q: 'إيه الأرقام اللي بتديها range دي؟', code: 'range(1, 4)', options: ['1 2 3 4', '1 2 3', '0 1 2 3'], correct: 1, explain: 'الرقم الأخير مش داخل، فبتدي 1 و 2 و 3.' },
            { q: 'إيه اللي بيحصل في كل لفة من for؟', options: ['المتغير i بياخد الرقم اللي بعده', 'الكود بيقف', 'بيتطبع الرقم الأول بس'], correct: 0, explain: 'كل لفة المتغير بياخد قيمة جديدة من range.' },
        ],
        task: {
            prompt: 'اطبع الأرقام من 1 لـ 5، كل رقم في سطر لوحده، باستخدام for و range.',
            starter: 'for i in range(1, 4):\n    print(i)\n',
            checks: [
                { kind: 'run', output: ['1', '2', '3', '4', '5'], code: 'for\\s+\\w+\\s+in\\s+range', hint: 'لازم يطلع الأرقام 1 لـ 5 كل واحد في سطر، باستخدام for و range' },
            ],
            solution: 'for i in range(1, 6):\n    print(i)',
        },
        challenge: {
            prompt: 'تحدي: احسب مجموع الأرقام من 1 لـ 10 باستخدام for ومتغير total، واطبع الناتج في الآخر.',
            starter: 'total = 0\nfor i in range(1, 11):\n    \nprint(total)',
            checks: [{ kind: 'run', output: ['55'], code: 'total\\s*\\+=', hint: 'المجموع الصح 55، ولازم تجمع على total جوه الحلقة' }],
            solution: 'total = 0\nfor i in range(1, 11):\n    total += i\nprint(total)',
        },
    },
    {
        kind: 'py',
        id: 'py-6',
        title: 'الدوال: def و return',
        short: 'تكتب كود مرة وتستخدمه كتير',
        goal: 'تعمل دالة بتاخد مدخلات وبترجع نتيجة، وتستخدمها أكتر من مرة.',
        blocks: [
            { t: 'p', text: 'الدالة قطعة كود ليها اسم، بتاخد مدخلات وترجع نتيجة. بتكتبها مرة، وتستخدمها زي ما تستخدم print.' },
            { t: 'code', code: 'def square(n):\n    return n * n\n\nprint(square(4))\nprint(square(5))', caption: 'الناتج: 16 وبعده 25' },
            { t: 'p', text: 'def بتعرّف الدالة، والاسم اللي بعدها هو اسمها، واللي بين الأقواس هما المدخلات. return بترجع النتيجة اللي بره.' },
            { t: 'key', text: 'من غير return، الدالة بتنفذ وترجع None، ومش هتقدر تستخدم نتيجتها.' },
        ],
        example: 'def square(n):\n    return n * n\n\nprint(square(4))',
        starter: 'def square(n):\n    return n * n\n\nprint(square(4))',
        quiz: [
            { q: 'إيه وظيفة return؟', options: ['بتطبع النتيجة', 'بترجع النتيجة من الدالة', 'بتوقف البرنامج كله'], correct: 1, explain: 'return بترجع القيمة للمكان اللي نادى الدالة.' },
            { q: 'في السطر ده، إيه هو n؟', code: 'def square(n)', options: ['اسم الدالة', 'المدخل اللي الدالة بتاخده', 'النتيجة'], correct: 1, explain: 'n هو المدخل، وبياخد القيمة اللي بتديها للدالة وقت الاستخدام.' },
        ],
        task: {
            prompt: 'اكتب دالة اسمها add بتاخد رقمين وترجع مجموعهم، واطبع add(3, 4).',
            starter: 'def add(a, b):\n    \n\nprint(add(3, 4))',
            checks: [
                { kind: 'run', output: ['7'], code: 'def\\s+add', hint: 'لازم يطلع 7، ومستخدم دالة اسمها add فيها return' },
            ],
            solution: 'def add(a, b):\n    return a + b\n\nprint(add(3, 4))',
        },
        challenge: {
            prompt: 'تحدي: اكتب دالة اسمها bigger بتاخد رقمين وترجع الأكبر فيهم، واطبع bigger(4, 9).',
            starter: 'def bigger(a, b):\n    \n\nprint(bigger(4, 9))',
            checks: [{ kind: 'run', output: ['9'], code: 'def\\s+bigger', hint: 'لازم يطلع 9، من دالة اسمها bigger بترجع القيمة' }],
            solution: 'def bigger(a, b):\n    if a > b:\n        return a\n    return b\n\nprint(bigger(4, 9))',
        },
    },
];
const jsLessons = [
    {
        kind: 'js',
        id: 'js-1',
        title: 'أول كود جافا سكريبت',
        short: 'تطبع أول سطر بجافا سكريبت',
        goal: 'تعرف تشغّل كود جافا سكريبت وتطبع كلام بـ console.log.',
        blocks: [
            { t: 'p', text: 'جافا سكريبت هي اللغة اللي بتشغّل التفاعل في أي موقع: الزراير، القوائم، والحاجات اللي بتتغير وانت واقف. وهنا هتكتبها وتشوف نتيجتها على طول.' },
            { t: 'code', code: 'console.log("مرحبا");', caption: 'سطر واحد بيطبع كلمة مرحبا' },
            { t: 'p', text: 'console.log هي أداة الطباعة في جافا سكريبت، والنص بين علامتين تنصيص. آخر السطر في نقطة فاصلة، مش شرط لكنها عادة كل المبرمجين.' },
            { t: 'key', text: 'console.log بتطبع سطر جديد كل مرة، زي print في بايثون.' },
        ],
        example: 'console.log("مرحبا");\nconsole.log("بدأت أتعلم جافا سكريبت");',
        starter: 'console.log("مرحبا");',
        quiz: [
            { q: 'إيه اللي بيطبعه السطر ده؟', code: 'console.log("مرحبا");', options: ['مرحبا', 'console.log', 'علامات التنصيص كمان'], correct: 0, explain: 'console.log بتطبع اللي جوه الأقواس بس.' },
            { q: 'إيه اللي بيقفل سطر جافا سكريبت؟', options: ['النقطة الفاصلة ;', 'القوس {', 'علامة التنصيص'], correct: 0, explain: 'النقطة الفاصلة بتقفل السطر، ومش شرط لكنها أفضل عادة.' },
        ],
        task: {
            prompt: 'اطبع سطرين: الأول فيه مرحبا، والتاني فيه: بدأت أتعلم جافا سكريبت',
            starter: 'console.log("مرحبا");\n',
            checks: [{ kind: 'run', output: ['مرحبا', 'بدأت أتعلم جافا سكريبت'], hint: 'لازم يطلع سطرين بالظبط: مرحبا، وبعده بدأت أتعلم جافا سكريبت' }],
            solution: 'console.log("مرحبا");\nconsole.log("بدأت أتعلم جافا سكريبت");',
        },
    },
    {
        kind: 'js',
        id: 'js-2',
        title: 'المتغيرات: let و const',
        short: 'تخزن قيم وتحسب بيها',
        goal: 'تعرّف متغيرات بـ let و const، وتحسب بيهم وتطبع الناتج.',
        blocks: [
            { t: 'p', text: 'المتغير اسم بتخزن فيه قيمة. في جافا سكريبت بتكتب let أو const وبعدها اسم المتغير وبعده = والقيمة.' },
            { t: 'code', code: 'let price = 15;\nconst count = 3;\nconsole.log(price * count);', caption: 'الناتج: 45' },
            { t: 'p', text: 'let بتخليك تغير القيمة بعدين، و const بتقفلها: أول ما تحط قيمة مينفعش تغيرها. استخدم const لكل حاجة مش هتتغير، و let للباقي.' },
            { t: 'bullets', items: ['العمليات: + - * / والباقي %', 'const مش بتتغير بعد التعريف', 'من غير let ولا const المتغير بيلخبط، فمتستخدمهاش'] },
        ],
        example: 'let price = 15;\nconst count = 3;\nconsole.log(price * count);',
        starter: 'let price = 15;\nconst count = 3;\nconsole.log(price);',
        quiz: [
            { q: 'إيه الفرق بين let و const؟', options: ['مفيش فرق', 'let ينفع تغير قيمتها، و const لأ', 'const بتطبع القيمة'], correct: 1, explain: 'const ثابتة بعد التعريف، و let قابلة للتغيير.' },
            { q: 'إيه اللي بيحصل لو حاولت تغير قيمة const؟', options: ['بتتغير عادي', 'خطأ في الكود', 'بترجع undefined'], correct: 1, explain: 'جافا سكريبت بترمي خطأ لو حاولت تعدي على const.' },
        ],
        task: {
            prompt: 'عرّف متغير price فيه 15، ومتغير count فيه 3، واطبع حاصل ضربهم.',
            starter: 'let price = 15;\nlet count = 3;\n',
            checks: [{ kind: 'run', output: ['45'], code: 'price\\s*=\\s*15', hint: 'لازم تطبع 45، وتكون مستخدم متغيرات اسمها price و count' }],
            solution: 'let price = 15;\nlet count = 3;\nconsole.log(price * count);',
        },
    },
    {
        kind: 'js',
        id: 'js-3',
        title: 'النصوص و template literals',
        short: 'تحط قيمة متغير جوه جملة',
        goal: 'تستخدم علامة ` و ${} عشان تحط قيمة متغير جوه نص.',
        blocks: [
            { t: 'p', text: 'عشان تحط قيمة متغير جوه جملة، جافا سكريبت فيها template literal: النص بين علامتين ` (المائلة اللي فوق زرار Tab) والمتغير بين ${}.' },
            { t: 'code', code: 'const name = "محمود";\nconsole.log(`أهلا ${name}`);', caption: 'الناتج: أهلا محمود' },
            { t: 'p', text: 'لو استخدمت علامة تنصيص عادية " بدل `، الـ ${name} هيطلع زي ما هو مش قيمته.' },
            { t: 'callout', title: 'علامة ` مش علامة تنصيص', text: 'تلاقيها فوق زرار Tab على الكيبورد، أو في الكيبورد على الموبايل تحت زرار الأرقام.', tone: 'note' },
        ],
        example: 'const name = "محمود";\nconsole.log(`أهلا ${name}`);',
        starter: 'const name = "محمود";\nconsole.log(name);',
        quiz: [
            { q: 'إيه اللي بيدخل قيمة المتغير جوه النص؟', options: ['${name} بين علامتين `', '"name" بين علامتين تنصيص', 'name بس'], correct: 0, explain: 'الـ template literal محتاج علامة ` و ${}.' },
            { q: 'لو كتبت console.log("أهلا ${name}")، إيه اللي يطلع؟', options: ['أهلا محمود', 'أهلا ${name}', 'خطأ'], correct: 1, explain: 'بعلامة تنصيص عادية، النص بيطلع زي ما هو.' },
        ],
        task: {
            prompt: 'حط في المتغير name القيمة محمود، واطبع جملة: أهلا محمود، باستخدام template literal.',
            starter: 'const name = "محمود";\nconsole.log("أهلا ");\n',
            checks: [{ kind: 'run', output: ['أهلا محمود'], code: '`', hint: 'لازم يطلع: أهلا محمود، وباستخدام ` و ${}' }],
            solution: 'const name = "محمود";\nconsole.log(`أهلا ${name}`);',
        },
    },
    {
        kind: 'js',
        id: 'js-4',
        title: 'الشروط: if و else',
        short: 'تخلي الكود يقرر لوحده',
        goal: 'تكتب شرط بـ if و else، وتفرق بين = و ===.',
        blocks: [
            { t: 'p', text: 'الشروط في جافا سكريبت شبه بايثون، بس البلوك بين قوسين مجعدين { } مش بالمسافة البادئة.' },
            { t: 'code', code: 'const score = 15;\nif (score > 10) {\n  console.log("نجحت");\n} else {\n  console.log("حاول تاني");\n}', caption: 'الناتج: نجحت' },
            { t: 'p', text: 'خد بالك من الفرق: علامة = بتخزن قيمة، و === بتقارن. لو كتبت if (x = 5) ده مش مقارنة.' },
            { t: 'key', text: 'للمقارنة استخدم === (تلات علامات)، مش =.' },
        ],
        example: 'const score = 15;\nif (score > 10) {\n  console.log("نجحت");\n} else {\n  console.log("حاول تاني");\n}',
        starter: 'const score = 15;\nif (score > 10) {\n  console.log("نجحت");\n} else {\n  console.log("حاول تاني");\n}',
        quiz: [
            { q: 'إيه الفرق بين = و ===؟', options: ['مفيش فرق', '= بتخزن قيمة و === بتقارن', '= بتقارن و === بتخزن'], correct: 1, explain: '= تعريف، و === مقارنة.' },
            { q: 'إيه اللي بيحدد الكود اللي جوه if؟', options: ['القوسين المجعدين { }', 'المسافة البادئة', 'النقطة الفاصلة'], correct: 0, explain: 'في جافا سكريبت البلوك بين { }.' },
        ],
        task: {
            prompt: 'حط في المتغير x القيمة 7، واطبع كبير لو x أكبر من 5، واطبع صغير لو مش كده.',
            starter: 'const x = 7;\n',
            checks: [{ kind: 'run', output: ['كبير'], code: 'if\\s*\\(', hint: 'لازم يطلع: كبير، ومستخدم if (x > 5)' }],
            solution: 'const x = 7;\nif (x > 5) {\n  console.log("كبير");\n} else {\n  console.log("صغير");\n}',
        },
    },
    {
        kind: 'js',
        id: 'js-5',
        title: 'الحلقات: for',
        short: 'تكرر الكود من غير ما تكرره بنفسك',
        goal: 'تستخدم for عشان تكرر سطر عدد مرات.',
        blocks: [
            { t: 'p', text: 'حلقة for في جافا سكريبت ليها تلات أجزاء بين قوسين: من فين تبدأ، وإمتى توقف، وإزاي تتقدم.' },
            { t: 'code', code: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}', caption: 'بيطبع 1 2 3 4 5' },
            { t: 'bullets', items: ['let i = 1 هي البداية', 'i <= 5 هو الشرط اللي بيفضل يشتغل طول ما صح', 'i++ بتزود واحد كل لفة'] },
            { t: 'key', text: 'لو الشرط فضل صح على طول، الحلقة مش هتوقف. لازم حاجة جوه الحلقة تغيّر الشرط.' },
        ],
        example: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
        starter: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
        quiz: [
            { q: 'إيه وظيفة i++؟', options: ['بتزود i واحد كل لفة', 'بتوقف الحلقة', 'بتطبع i'], correct: 0, explain: 'i++ معناها زوّد واحد، وهي اللي بتقرب الحلقة من نهايتها.' },
            { q: 'إمتى الحلقة بتوقف؟', options: ['لما الشرط يبقى غلط', 'بعد لفة واحدة', 'لما تطبع'], correct: 0, explain: 'طول ما الشرط صح بتفضل تلف، وأول ما يبقى غلط بتوقف.' },
        ],
        task: {
            prompt: 'اطبع الأرقام من 1 لـ 5، كل رقم في سطر لوحده، باستخدام for.',
            starter: 'for (let i = 1; i <= 5; i++) {\n  \n}',
            checks: [{ kind: 'run', output: ['1', '2', '3', '4', '5'], code: 'for\\s*\\(', hint: 'لازم يطلع الأرقام 1 لـ 5 كل واحد في سطر، باستخدام for' }],
            solution: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
        },
        challenge: {
            prompt: 'تحدي: احسب مجموع الأرقام من 1 لـ 10 باستخدام for ومتغير total، واطبع الناتج في الآخر.',
            starter: 'let total = 0;\nfor (let i = 1; i <= 10; i++) {\n  \n}\nconsole.log(total);',
            checks: [{ kind: 'run', output: ['55'], code: 'total\\s*\\+=', hint: 'المجموع الصح 55، ولازم تجمع على total جوه الحلقة' }],
            solution: 'let total = 0;\nfor (let i = 1; i <= 10; i++) {\n  total += i;\n}\nconsole.log(total);',
        },
    },
    {
        kind: 'js',
        id: 'js-6',
        title: 'الدوال',
        short: 'تكتب كود مرة وتستخدمه كتير',
        goal: 'تعمل دالة بتاخد مدخلات وبترجع نتيجة بـ return.',
        blocks: [
            { t: 'p', text: 'الدالة قطعة كود ليها اسم، بتاخد مدخلات وبترجع نتيجة. بتكتبها مرة وتستخدمها زي ما تستخدم console.log.' },
            { t: 'code', code: 'function square(n) {\n  return n * n;\n}\n\nconsole.log(square(4));\nconsole.log(square(5));', caption: 'الناتج: 16 وبعده 25' },
            { t: 'p', text: 'function بتعرّف الدالة، والاسم بعدها، والمدخلات بين الأقواس. return بترجع النتيجة للمكان اللي نادى الدالة.' },
            { t: 'callout', title: 'من غير return', text: 'لو نسيت return، الدالة بترجع undefined، والطباعة بتطلع undefined بدل الناتج.', tone: 'note' },
        ],
        example: 'function square(n) {\n  return n * n;\n}\n\nconsole.log(square(4));',
        starter: 'function square(n) {\n  return n * n;\n}\n\nconsole.log(square(4));',
        quiz: [
            { q: 'إيه وظيفة return؟', options: ['بتطبع النتيجة', 'بترجع النتيجة من الدالة', 'بتقفل الدالة للأبد'], correct: 1, explain: 'return بترجع القيمة للمكان اللي نادى الدالة.' },
            { q: 'إيه اللي بترجعه الدالة لو مفيهاش return؟', options: ['undefined', 'صفر', 'خطأ'], correct: 0, explain: 'الدالة من غير return بترجع undefined.' },
        ],
        task: {
            prompt: 'اكتب دالة اسمها add بتاخد رقمين وترجع مجموعهم، واطبع add(3, 4).',
            starter: 'function add(a, b) {\n  \n}\n\nconsole.log(add(3, 4));',
            checks: [{ kind: 'run', output: ['7'], code: 'function\\s+add', hint: 'لازم يطلع 7، ومستخدم دالة اسمها add فيها return' }],
            solution: 'function add(a, b) {\n  return a + b;\n}\n\nconsole.log(add(3, 4));',
        },
        challenge: {
            prompt: 'تحدي: اكتب دالة اسمها isBig بتاخد رقم وترجع true لو أكبر من 10 وغير كده false، واطبع isBig(12) و isBig(3).',
            starter: 'function isBig(n) {\n  \n}\n\nconsole.log(isBig(12));\nconsole.log(isBig(3));',
            checks: [
                { kind: 'run', output: ['true', 'false'], code: 'function\\s+isBig', hint: 'لازم يطلع true وبعده false، من دالة اسمها isBig بترجع قيمة' },
            ],
            solution: 'function isBig(n) {\n  return n > 10;\n}\n\nconsole.log(isBig(12));\nconsole.log(isBig(3));',
        },
    },
    {
        kind: 'js',
        id: 'js-7',
        title: 'المصفوفات',
        short: 'تحفظ قائمة قيم وتلف عليها',
        goal: 'تعمل مصفوفة، تضيف عليها بـ push، وتلف عليها بـ for of.',
        blocks: [
            { t: 'p', text: 'المصفوفة قائمة قيم في متغير واحد، بين قوسين مربعين وبينهم فاصلة. كل قيمة ليها مكان بيبدأ من صفر.' },
            { t: 'code', code: 'const fruits = ["تفاح", "موز", "عنب"];\nfruits.push("مانجا");\nconsole.log(fruits.length);\nconsole.log(fruits[0]);', caption: 'الناتج: 4 وبعده تفاح' },
            { t: 'p', text: 'push بتضيف في الآخر، و length عدد العناصر، و [0] أول عنصر. وعشان تلف على كل عنصر استخدم for of.' },
            { t: 'code', code: 'for (const fruit of fruits) {\n  console.log(fruit);\n}', caption: 'بيطبع كل فاكهة في سطر' },
        ],
        example: 'const nums = [10, 20, 30];\nfor (const n of nums) {\n  console.log(n);\n}',
        starter: 'const nums = [10, 20, 30];\nfor (const n of nums) {\n  console.log(n);\n}',
        quiz: [
            { q: 'إزاي تضيف عنصر في آخر مصفوفة؟', options: ['fruits.push("مانجا")', 'fruits.add("مانجا")', 'fruits + "مانجا"'], correct: 0, explain: 'push بتضيف في آخر المصفوفة.' },
            { q: 'إيه رقم أول عنصر في المصفوفة؟', options: ['0', '1', 'حسب المصفوفة'], correct: 0, explain: 'العد في المصفوفات بيبدأ من صفر.' },
        ],
        task: {
            prompt: 'اعمل مصفوفة اسمها nums فيها 10 و 20 و 30، واطبع كل رقم في سطر باستخدام for of.',
            starter: 'const nums = [10, 20, 30];\n',
            checks: [
                { kind: 'run', output: ['10', '20', '30'], code: 'for\\s*\\(', hint: 'لازم يطلع 10 و 20 و 30 كل واحد في سطر، باستخدام for of' },
            ],
            solution: 'const nums = [10, 20, 30];\nfor (const n of nums) {\n  console.log(n);\n}',
        },
        challenge: {
            prompt: 'تحدي: اطبع مجموع الأرقام في المصفوفة nums باستخدام for of ومتغير total.',
            starter: 'const nums = [4, 6, 10];\nlet total = 0;\n',
            checks: [{ kind: 'run', output: ['20'], code: 'total\\s*\\+=', hint: 'المجموع الصح 20، ولازم تجمع على total جوه الحلقة' }],
            solution: 'const nums = [4, 6, 10];\nlet total = 0;\nfor (const n of nums) {\n  total += n;\n}\nconsole.log(total);',
        },
    },
];
const tracks = [
    {
        id: 'web',
        title: 'مواقع الويب بـ HTML و CSS',
        blurb: 'تبني صفحة من الأول: هيكل، ألوان، وترتيب.',
        ready: true,
        lessons: webLessons,
    },
    {
        id: 'python',
        title: 'بايثون',
        blurb: 'أول لغة برمجة حقيقية: طباعة، متغيرات، شروط، حلقات، ودوال.',
        ready: true,
        lessons: pyLessons,
    },
    {
        id: 'js',
        title: 'جافا سكريبت',
        blurb: 'لغة التفاعل في المواقع: متغيرات، شروط، حلقات، دوال، ومصفوفات.',
        ready: true,
        lessons: jsLessons,
    },
];
const allLessons = tracks.reduce((all, track) => all.concat(track.lessons), []);
webLessons.push({
    kind: 'web',
    id: 'web-final',
    title: 'مشروعك الأول: صفحة شخصية',
    short: 'تجمع كل حاجة اتعلمتها في صفحة كاملة',
    goal: 'تبني صفحة شخصية كاملة من الأول: عنوان، كلام عنك، قائمة، لينك، وألوان ومسافات.',
    blocks: [
        { t: 'p', text: 'ده مشروع مش درس. هتستخدم كل حاجة اتعلمتها: h1 و p و ul و a، و CSS للألوان والمسافات والزوايا.' },
        { t: 'p', text: 'المطلوب صفحة فيها كارت فيه اسمك، وفقرة عنك، وقائمة بـ 3 حاجات بتحبها، ولينك لموقع بتحبه. والكارت له خلفية و padding وزوايا مدورة.' },
        { t: 'bullets', items: ['العنوان h1 جوه الكارت', 'فقرة p فيها كلام عنك', 'قائمة ul فيها 3 عناصر li', 'لينك a بيروح لموقع', 'كلاس card على الكارت فيه background-color و padding و border-radius'] },
        { t: 'callout', title: 'متستعجلش', text: 'اكتب الهيكل الأول من غير CSS، اتأكد إنه ظاهر في المعاينة، وبعدين ضيف الألوان والمسافات.', tone: 'note' },
    ],
    example: '<div class="card">\n  <h1>محمود</h1>\n  <p>بتعلم برمجة من الصفر.</p>\n</div>',
    starter: '<style>\n  .card {\n    padding: 20px;\n    border-radius: 12px;\n    background-color: #f6f6f6;\n  }\n</style>\n<div class="card">\n  <h1></h1>\n  <p></p>\n  <ul>\n    <li></li>\n    <li></li>\n    <li></li>\n  </ul>\n  <a href="">لينك</a>\n</div>',
    quiz: [
        { q: 'إيه أول حاجة تعملها في أي صفحة؟', options: ['تحط الألوان', 'تبني الهيكل بـ HTML', 'تضيف لينك'], correct: 1, explain: 'الهيكل الأول، وبعده التنسيق. كده بتشوف المحتوى قبل ما تشتغل على الشكل.' },
        { q: 'إزاي تنسّق الكارت من غير ما تأثر على باقي الصفحة؟', options: ['بكلاس على الكارت', 'بـ body', 'بـ h1'], correct: 0, explain: 'الكلاس بيخص العنصر اللي انت عايزه بس.' },
    ],
    task: {
        prompt: 'اعمل صفحة فيها كارت فيه عنوان h1 وفقرة p وقائمة ul فيها 3 عناصر ولينك a، والكارت عليه كلاس card فيه خلفية و padding وزوايا مدورة.',
        starter: '<style>\n  .card {\n  }\n</style>\n<div class="card">\n  <h1></h1>\n  <p></p>\n  <ul>\n    <li></li>\n  </ul>\n  <a href="">لينك</a>\n</div>',
        checks: [
            { kind: 'el', tag: 'h1', nonEmpty: true, hint: 'محتاج عنوان h1 فيه كلام' },
            { kind: 'el', tag: 'p', nonEmpty: true, hint: 'محتاج فقرة p فيها كلام عنك' },
            { kind: 'el', tag: 'li', minCount: 3, nonEmpty: true, hint: 'محتاج قائمة فيها 3 عناصر على الأقل' },
            { kind: 'el', tag: 'a', attr: { name: 'href', value: 'http' }, hint: 'محتاج لينك a فيه عنوان كامل' },
            { kind: 'css', props: ['background-color', 'background'], selector: '.card', hint: 'محتاج خلفية للكارت' },
            { kind: 'css', props: ['padding'], selector: '.card', hint: 'محتاج padding في .card' },
            { kind: 'css', props: ['border-radius'], selector: '.card', hint: 'محتاج border-radius في .card' },
        ],
        solution: '<style>\n  .card {\n    padding: 20px;\n    border-radius: 12px;\n    background-color: #f6f6f6;\n  }\n  h1 {\n    color: #1a73e8;\n  }\n</style>\n<div class="card">\n  <h1>محمود</h1>\n  <p>بتعلم برمجة من الصفر، وببدأ بصفحات الويب.</p>\n  <ul>\n    <li>الكورة</li>\n    <li>القراية</li>\n    <li>التصوير</li>\n  </ul>\n  <a href="https://www.wikipedia.org">ويكيبيديا</a>\n</div>',
    },
});
pyLessons.push({
    kind: 'py',
    id: 'py-final',
    title: 'مشروعك الأول: حاسبة درجات',
    short: 'تجمع المتغيرات والحلقات والدوال في برنامج واحد',
    goal: 'تكتب برنامج بيحسب مجموع درجات ومتوسطها من قائمة، ويطبع النتيجة.',
    blocks: [
        { t: 'p', text: 'في المشروع ده هتجمع كل حاجة: قائمة فيها درجات، حلقة for تعدي عليها، متغير بيجمع، وبعدين تطبع المجموع والمتوسط.' },
        { t: 'code', code: 'scores = [80, 90, 70]\ntotal = 0\nfor score in scores:\n    total += score\nprint(f"المجموع {total}")', caption: 'الناتج: المجموع 240' },
        { t: 'p', text: 'المتوسط هو المجموع مقسوم على عدد الدرجات. عدد العناصر في القائمة بتجيبه بـ len.' },
        { t: 'code', code: 'print(f"المتوسط {total / len(scores)}")', caption: 'الناتج: المتوسط 80' },
        { t: 'key', text: 'البرنامج بيقرا البيانات من مكان واحد (القائمة)، وبيحسب بنفسه. لو غيرت الدرجات، النتيجة بتتغير لوحدها.' },
    ],
    example: 'scores = [80, 90, 70]\ntotal = 0\nfor score in scores:\n    total += score\nprint(f"المجموع {total}")\nprint(f"المتوسط {total / len(scores)}")',
    starter: 'scores = [80, 90, 70]\ntotal = 0\nfor score in scores:\n    total += score\n\nprint(f"المجموع {total}")\n',
    quiz: [
        { q: 'إيه وظيفة total = 0 قبل الحلقة؟', options: ['بتصفّر المتغير قبل ما نبدأ نجمع', 'بتطبع صفر', 'بتوقف الحلقة'], correct: 0, explain: 'لازم تبدأ من صفر، وإلا الجمع هيبدأ من قيمة قديمة.' },
        { q: 'إزاي تجيب عدد الدرجات؟', options: ['len(scores)', 'scores.count', 'range(scores)'], correct: 0, explain: 'len بترجع عدد العناصر في القائمة.' },
    ],
    task: {
        prompt: 'عندك قائمة scores فيها 80 و 90 و 70. احسب المجموع بـ for، واطبع سطرين: المجموع 240، والمتوسط 80.',
        starter: 'scores = [80, 90, 70]\ntotal = 0\n',
        checks: [
            { kind: 'run', output: ['المجموع 240', 'المتوسط 80'], code: 'for\\s+\\w+\\s+in\\s+scores', hint: 'لازم يطلع سطرين: المجموع 240، والمتوسط 80، والمجموع محسوب بحلقة for على scores' },
        ],
        solution: 'scores = [80, 90, 70]\ntotal = 0\nfor score in scores:\n    total += score\nprint(f"المجموع {total}")\nprint(f"المتوسط {total / len(scores)}")',
    },
});
jsLessons.push({
    kind: 'js',
    id: 'js-final',
    title: 'مشروعك الأول: قائمة مهام',
    short: 'تجمع المصفوفات والحلقات في برنامج واحد',
    goal: 'تكتب برنامج بيطبع قائمة مهام مرقّمة، وبيقول عدد المهام.',
    blocks: [
        { t: 'p', text: 'المشروع ده بيجمع كل حاجة: مصفوفة فيها مهام، حلقة for of بتعدي عليها، وطباعة مرقّمة، وفي الآخر العدد.' },
        { t: 'code', code: 'const tasks = ["مذاكرة", "تمرين", "نوم"];\nfor (let i = 0; i < tasks.length; i++) {\n  console.log(`${i + 1}. ${tasks[i]}`);\n}', caption: 'بيطبع 1. مذاكرة، 2. تمرين، 3. نوم' },
        { t: 'p', text: 'الترقيم بيبدأ من 1 عند الناس، بس المصفوفة بتبدأ من 0. عشان كده بنطبع i + 1 وبنقرا tasks[i].' },
        { t: 'key', text: 'لو ضفت مهمة جديدة في المصفوفة، البرنامج هيلف عليها لوحده من غير ما تغير أي سطر تاني.' },
    ],
    example: 'const tasks = ["مذاكرة", "تمرين", "نوم"];\nfor (let i = 0; i < tasks.length; i++) {\n  console.log(`${i + 1}. ${tasks[i]}`);\n}',
    starter: 'const tasks = ["مذاكرة", "تمرين", "نوم"];\n',
    quiz: [
        { q: 'ليه بنكتب i + 1 في الطباعة؟', options: ['عشان الترقيم يبدأ من 1', 'عشان نزود مهمة', 'عشان نوقف الحلقة'], correct: 0, explain: 'المصفوفة بتبدأ من 0، والناس بترقم من 1.' },
        { q: 'إيه اللي بيحدد عدد لفات الحلقة؟', options: ['tasks.length', 'i + 1', 'console.log'], correct: 0, explain: 'الحلقة بتلف بعدد عناصر المصفوفة.' },
    ],
    task: {
        prompt: 'اطبع المهام الثلاثة مرقّمة: 1. مذاكرة، 2. تمرين، 3. نوم، وبعدهم سطر: عدد المهام 3',
        starter: 'const tasks = ["مذاكرة", "تمرين", "نوم"];\n',
        checks: [
            {
                kind: 'run',
                output: ['1. مذاكرة', '2. تمرين', '3. نوم', 'عدد المهام 3'],
                code: 'for\\s*\\(',
                hint: 'لازم يطلع 3 أسطر مرقّمين وبعدهم عدد المهام 3، باستخدام حلقة',
            },
        ],
        solution: 'const tasks = ["مذاكرة", "تمرين", "نوم"];\nfor (let i = 0; i < tasks.length; i++) {\n  console.log(`${i + 1}. ${tasks[i]}`);\n}\nconsole.log(`عدد المهام ${tasks.length}`);',
    },
});

__mod.lessons = { tracks };
})();

/* ===== checks ===== */
(function () {
const { runPython } = __mod.python;
const { runJs } = __mod.javascript;


function escapeRe(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function collectCss(code) {
    const parts = [];
    const re = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let m = re.exec(code);
    while (m) {
        parts.push(m[1]);
        m = re.exec(code);
    }
    return parts.join('\n');
}
function parseRules(css) {
    const rules = [];
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, ' ');
    const re = /([^{}]+)\{([^{}]*)\}/g;
    let m = re.exec(clean);
    while (m) {
        rules.push({ selector: m[1].trim(), body: m[2] });
        m = re.exec(clean);
    }
    return rules;
}
function declValue(body, prop) {
    const re = new RegExp('(?:^|;)\\s*' + escapeRe(prop) + '\\s*:\\s*([^;]*)', 'i');
    const m = body.match(re);
    return m ? m[1] : null;
}
function selectorMatches(selector, target) {
    return selector
        .split(',')
        .some((part) => part.trim().toLowerCase().includes(target.toLowerCase()));
}
function runChecks(code, checks) {
    let doc = null;
    try {
        doc = new DOMParser().parseFromString(code, 'text/html');
    }
    catch {
        doc = null;
    }
    const rules = parseRules(collectCss(code));
    return checks.map((check) => {
        try {
            if (check.kind === 'el') {
                let nodes = doc ? Array.from(doc.querySelectorAll(check.tag)) : [];
                if (check.attr) {
                    const name = check.attr.name;
                    const want = check.attr.value;
                    nodes = nodes.filter((node) => {
                        const raw = node.getAttribute(name);
                        if (raw == null)
                            return false;
                        return want == null || want === '' || raw.toLowerCase().includes(want.toLowerCase());
                    });
                }
                if (check.text)
                    nodes = nodes.filter((node) => (node.textContent || '').includes(check.text));
                if (check.nonEmpty)
                    nodes = nodes.filter((node) => (node.textContent || '').trim().length > 0);
                return { ok: nodes.length >= (check.minCount ?? 1), hint: check.hint };
            }
            if (check.kind === 'css') {
                const found = rules.some((rule) => {
                    if (check.selector && !selectorMatches(rule.selector, check.selector))
                        return false;
                    return check.props.some((prop) => {
                        const value = declValue(rule.body, prop);
                        if (value == null || value.trim().length === 0)
                            return false;
                        if (check.value && !value.toLowerCase().includes(check.value.toLowerCase()))
                            return false;
                        return true;
                    });
                });
                return { ok: found, hint: check.hint };
            }
            if (check.kind === 'regex')
                return { ok: new RegExp(check.pattern, 'i').test(code), hint: check.hint };
            return { ok: false, hint: check.hint };
        }
        catch {
            return { ok: false, hint: check.hint };
        }
    });
}
const baseline = [
    '.pyapp-page{background:#fff;color:#111;font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
    'padding:16px;min-height:120px;direction:ltr;text-align:left;border-radius:4px}',
    '.pyapp-page *{box-sizing:border-box}',
    '.pyapp-page img{max-width:100%}',
].join('');
function buildPreview(code) {
    let html = code
        .replace(/<!DOCTYPE[^>]*>/gi, '')
        .replace(/<\/?(?:html|head|body)[^>]*>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '')
        .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/javascript:/gi, '');
    html = html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (_all, open, body, close) => {
        const fixed = body
            .replace(/(^|[\s,{}>])html\b/gi, '$1.pyapp-page')
            .replace(/(^|[\s,{}>])body\b/gi, '$1.pyapp-page');
        return open + fixed + close;
    });
    return '<style>' + baseline + '</style><div class="pyapp-page">' + html + '</div>';
}
function normalizeOutput(text) {
    const lines = text.replace(/\r/g, '').split('\n').map((line) => line.trim());
    while (lines.length > 0 && lines[lines.length - 1] === '')
        lines.pop();
    return lines.join('\n');
}
function runCodeChecks(code, checks, lang = 'py') {
    const run = lang === 'js' ? runJs(code) : runPython(code);
    const actual = normalizeOutput(run.output);
    const results = checks.map((check) => {
        if (check.kind !== 'run')
            return { ok: false, hint: check.hint };
        let ok = run.ok;
        if (ok && check.output)
            ok = actual === normalizeOutput(check.output.join('\n'));
        if (ok && check.code) {
            try {
                ok = new RegExp(check.code).test(code);
            }
            catch {
                ok = false;
            }
        }
        return { ok, hint: check.hint };
    });
    return { results, output: run.output, error: run.error, ok: run.ok };
}

__mod.checks = { runChecks, runCodeChecks, buildPreview };
})();

/* ===== app ===== */
(function () {
const { tracks } = __mod.lessons;
const { buildPreview, runChecks, runCodeChecks } = __mod.checks;
const { highlight } = __mod.highlight;
/* تعلّم البرمجة من الصفر — واجهة التطبيق (JavaScript عادي، بدون أي مكتبات) */

/* ================= إعدادات التطبيق =================
   كل اللي بيتغير من مكان واحد.
   - supportLink: لينك الدعم المادي (فودافون كاش / إنستاباي / أي حاجة). سيبها فاضية وهتختفي خالص.
   - contactEmail: إيميل للاقتراحات. سيبها فاضية وهيختفي.
   - repoUrl: لينك المشروع. بيستخدم في "من نحن" وفي زرار "ابعت ملاحظاتك".
*/
const APP_INFO = {
    name: 'تعلّم البرمجة من الصفر',
    version: '2.0',
    supportLink: '',
    contactEmail: '',
    repoUrl: 'https://github.com/mbas22943-del/learn-programming',
    author: '',
};

const STORE_KEY = 'learn-programming.v1';

const pythonStarter = 'name = "محمود"\nfor i in range(1, 4):\n    print(f"{name} {i}")';
const jsStarter = 'const name = "محمود";\nfor (let i = 1; i <= 3; i++) {\n  console.log(`${name} ${i}`);\n}';
const webStarter = '<h1>جرب بنفسك</h1>\n<p>غيّر الكود وشوف النتيجة على طول.</p>\n\n<style>\n  h1 {\n    color: #1a73e8;\n  }\n</style>';

const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

const totalLessons = tracks.reduce((sum, track) => sum + track.lessons.length, 0);

const lessonIndex = [];
tracks.forEach((track, trackIndex) => {
    track.lessons.forEach((lesson, index) => {
        lessonIndex.push({ lesson, track, trackIndex, index });
    });
});

function findLesson(id) {
    return lessonIndex.find((item) => item.lesson.id === id) || null;
}

function findTrack(id) {
    return tracks.find((track) => track.id === id) || null;
}

let progress = { done: [], quiz: {}, code: {}, theme: 'system', name: '', onboarded: false };

/* ---------------- storage ---------------- */

function load() {
    try {
        const raw = localStorage.getItem(STORE_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);
        progress = {
            done: Array.isArray(saved.done) ? saved.done : [],
            quiz: saved.quiz && typeof saved.quiz === 'object' ? saved.quiz : {},
            code: saved.code && typeof saved.code === 'object' ? saved.code : {},
            theme: saved.theme === 'dark' || saved.theme === 'light' || saved.theme === 'system' ? saved.theme : 'system',
            name: typeof saved.name === 'string' ? saved.name : '',
            onboarded: saved.onboarded === true,
        };
    } catch (error) {
        /* التخزين مش متاح: التطبيق بيكمل في الذاكرة */
    }
}

let saveTimer = null;
function save() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(progress));
        } catch (error) {
            /* التخزين مش متاح */
        }
    }, 200);
}

function isDone(id) {
    return progress.done.includes(id);
}

function markDone(id) {
    if (isDone(id)) return false;
    progress.done.push(id);
    save();
    return true;
}

function doneLessons() {
    return progress.done.filter((id) => !id.includes(':')).length;
}

/* ---------------- theme ---------------- */

function isDark() {
    return progress.theme === 'dark' || (progress.theme === 'system' && Boolean(mq && mq.matches));
}

function applyTheme() {
    const dark = isDark();
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#141213' : '#4d3533');
}

if (mq) {
    const onChange = () => {
        if (progress.theme === 'system') applyTheme();
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
}

/* ---------------- tiny DOM helper ---------------- */

function el(tag, attrs = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
        if (value == null || value === false) continue;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value;
        else if (key === 'html') node.innerHTML = value;
        else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
        else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
        else node.setAttribute(key, value === true ? '' : String(value));
    }
    for (const kid of kids.flat()) {
        if (kid == null || kid === false) continue;
        node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return node;
}

function section(label, heading, ...kids) {
    return el('section', {}, el('p', { class: 'label', text: label }), el('h2', { class: 'heading', text: heading }), ...kids);
}

function progressBar(done, total) {
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    return el(
        'div',
        { class: 'progress' },
        el('div', { class: 'progress-track' }, el('div', { class: 'progress-fill', style: { width: percent + '%' } })),
        el('span', { class: 'progress-text', text: done + ' من ' + total }),
    );
}

/* ---------------- toast ---------------- */

let toastTimer = null;
function toast(message) {
    let node = document.querySelector('.toast');
    if (!node) {
        node = el('div', { class: 'toast', role: 'status' });
        document.body.append(node);
    }
    node.textContent = message;
    node.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 2600);
}

/* ---------------- share ---------------- */

function appUrl() {
    return location.origin + location.pathname;
}

async function shareApp() {
    const url = appUrl();
    const data = { title: APP_INFO.name, text: 'دروس عربية مجانية لتعلم البرمجة من الصفر.', url };
    if (navigator.share) {
        try {
            await navigator.share(data);
            return;
        } catch (error) {
            if (error && error.name === 'AbortError') return;
        }
    }
    try {
        await navigator.clipboard.writeText(url);
        toast('اتنسخ لينك التطبيق');
    } catch (error) {
        toast(url);
    }
}

/* ---------------- editor ---------------- */

function makeEditor({ value, lang, rows = 9, label }) {
    const mirror = el('pre');
    const mirrorCode = el('code');
    mirror.append(mirrorCode);
    const area = el('textarea', {
        spellcheck: 'false',
        autocapitalize: 'off',
        autocorrect: 'off',
        autocomplete: 'off',
        dir: 'ltr',
        wrap: 'off',
        'aria-label': label,
    });
    const box = el('div', { class: 'editor-box', style: { minHeight: rows * 22 + 26 + 'px' } }, mirror, area);

    let current = value;
    const listeners = [];
    const emit = () => listeners.forEach((fn) => fn(current));
    const paint = () => {
        mirrorCode.innerHTML = highlight(current, lang) + '\n';
    };
    const sync = () => {
        mirror.scrollTop = area.scrollTop;
        mirror.scrollLeft = area.scrollLeft;
    };

    area.value = current;
    paint();

    const set = (next) => {
        current = next;
        if (area.value !== next) area.value = next;
        paint();
        sync();
    };

    area.addEventListener('input', () => {
        current = area.value;
        paint();
        sync();
        emit();
    });
    area.addEventListener('scroll', sync);

    area.addEventListener('keydown', (event) => {
        if (event.key === 'Tab') {
            event.preventDefault();
            const start = area.selectionStart;
            const end = area.selectionEnd;
            area.value = area.value.slice(0, start) + '    ' + area.value.slice(end);
            area.selectionStart = area.selectionEnd = start + 4;
            current = area.value;
            paint();
            emit();
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            const start = area.selectionStart;
            const before = area.value.slice(0, start);
            const line = before.slice(before.lastIndexOf('\n') + 1);
            const indent = (line.match(/^[ \t]*/) || [''])[0];
            const extra = /[>:]\s*$/.test(line) ? '  ' : '';
            const insert = '\n' + indent + extra;
            area.value = area.value.slice(0, start) + insert + area.value.slice(area.selectionEnd);
            area.selectionStart = area.selectionEnd = start + insert.length;
            current = area.value;
            paint();
            emit();
        }
    });

    const node = el(
        'div',
        { class: 'editor' },
        el('div', { class: 'editor-bar' }, el('span', { class: 'editor-label', text: label }), el('span', { class: 'editor-hint', text: 'مسافة بادئة: زرار Tab' })),
        box,
    );

    return {
        node,
        set,
        get: () => current,
        onChange: (fn) => {
            listeners.push(fn);
        },
    };
}

/* ---------------- preview ---------------- */

function makePreview(label) {
    const host = el('div', { class: 'preview-host' });
    const node = el('figure', { class: 'preview' }, el('figcaption', { class: 'preview-label', text: label }), host);
    let root = null;
    try {
        root = host.attachShadow({ mode: 'open' });
    } catch (error) {
        root = null;
    }
    const set = (code) => {
        if (!root) return;
        root.innerHTML = buildPreview(code);
    };
    return { node, set };
}

/* ---------------- output ---------------- */

function makeOutput() {
    const body = el('pre', { class: 'output-body', dir: 'auto' });
    const node = el('div', { class: 'output', hidden: true }, el('div', { class: 'output-bar', text: 'المخرجات' }), body);
    const set = (output, error) => {
        node.hidden = false;
        body.classList.toggle('error', Boolean(error));
        body.textContent = error || (output.length ? output : 'مفيش مخرجات. لو الكود مش بيطبع حاجة، استخدم أمر الطباعة.');
    };
    return { node, set };
}

/* ---------------- check results ---------------- */

function renderResults(results) {
    return el(
        'ul',
        { class: 'checks' },
        results.map((result) =>
            el(
                'li',
                { class: result.ok ? 'ok' : 'no' },
                el('span', { class: 'mark', text: result.ok ? 'تم' : 'ناقص' }),
                el('span', { text: result.hint }),
            ),
        ),
    );
}

/* ---------------- task section ---------------- */

function buildTask({ task, lesson, label, heading, title, storeKey, onVerified }) {
    const lang = lesson.kind === 'web' ? 'html' : lesson.kind;
    const isWeb = lesson.kind === 'web';
    const runner = lesson.kind === 'js' ? 'js' : 'py';

    const editor = makeEditor({ value: progress.code[storeKey] ?? task.starter, lang, label: title, rows: isWeb ? 10 : 8 });
    editor.onChange((next) => {
        progress.code[storeKey] = next;
        save();
    });

    const preview = isWeb ? makePreview('معاينة شغلك') : null;
    const output = isWeb ? null : makeOutput();
    const resultsBox = el('div');
    const passedBox = el('div');
    const solutionBox = el('div', { hidden: true }, el('pre', { class: 'code' }, el('code', { html: highlight(task.solution, lang) })), el('p', { class: 'caption', text: 'حل ممكن، مش الحل الوحيد.' }));

    if (preview) preview.set(editor.get());

    const run = () => {
        if (isWeb) {
            const outcome = runChecks(editor.get(), task.checks);
            resultsBox.replaceChildren(renderResults(outcome));
            const ok = outcome.every((item) => item.ok);
            passedBox.replaceChildren(
                ...(ok ? [el('div', { class: 'callout' }, el('span', { class: 'callout-title', text: 'تمام' }), 'الحل صح. تقدر تعدّل براحتك أو تكمّل اللي بعده.')] : []),
            );
            onVerified(ok);
            return;
        }
        const outcome = runCodeChecks(editor.get(), task.checks, runner);
        output.set(outcome.output, outcome.error);
        resultsBox.replaceChildren(renderResults(outcome.results));
        const ok = outcome.results.every((item) => item.ok);
        passedBox.replaceChildren(
            ...(ok ? [el('div', { class: 'callout' }, el('span', { class: 'callout-title', text: 'تمام' }), 'الحل صح. تقدر تعدّل براحتك أو تكمّل اللي بعده.')] : []),
        );
        onVerified(ok);
    };

    if (isWeb) {
        editor.onChange((next) => preview.set(next));
    }

    const runButton = el('button', { class: 'btn primary small', type: 'button', onclick: run, text: isWeb ? 'تحقق من الحل' : 'شغّل وتحقّق' });
    const solutionButton = el('button', {
        class: 'btn small',
        type: 'button',
        onclick: () => {
            solutionBox.hidden = !solutionBox.hidden;
            solutionButton.textContent = solutionBox.hidden ? 'شوف الحل' : 'اخفي الحل';
        },
        text: 'شوف الحل',
    });

    const node = section(
        label,
        heading,
        el('p', { text: task.prompt }),
        editor.node,
        ...(preview ? [preview.node] : []),
        el('div', { class: 'actions' }, runButton, solutionButton),
        ...(output ? [output.node] : []),
        resultsBox,
        passedBox,
        solutionBox,
    );

    return { node, run };
}

/* ---------------- lesson screen ---------------- */

function renderLesson(lessonId) {
    const meta = findLesson(lessonId);
    if (!meta) {
        renderMissing();
        return;
    }
    const { lesson, track, trackIndex, index } = meta;
    const lang = lesson.kind === 'web' ? 'html' : lesson.kind;
    const isWeb = lesson.kind === 'web';
    const runner = lesson.kind === 'js' ? 'js' : 'py';

    const card = el('div', { class: 'card' });
    screen.append(card);

    card.append(el('p', { class: 'crumb', text: track.title + ' • الدرس ' + (index + 1) + ' من ' + track.lessons.length }));

    /* الشرح */
    const tryEditor = makeEditor({ value: lesson.starter, lang, label: 'جرّب تعدّل الكود', rows: isWeb ? 8 : 6 });
    const tryPreview = isWeb ? makePreview('المعاينة') : null;
    const tryOutput = isWeb ? null : makeOutput();
    if (tryPreview) tryPreview.set(lesson.starter);

    const tryNodes = [];
    if (tryPreview) {
        tryEditor.onChange((next) => tryPreview.set(next));
        tryNodes.push(tryPreview.node);
    } else {
        const runTry = () => {
            const outcome = runCodeChecks(tryEditor.get(), [], runner);
            tryOutput.set(outcome.output, outcome.error);
        };
        tryNodes.push(el('div', { class: 'actions' }, el('button', { class: 'btn primary small', type: 'button', onclick: runTry, text: 'شغّل الكود' })));
        tryNodes.push(tryOutput.node);
    }

    const blockNodes = lesson.blocks.map((block) => {
        if (block.t === 'p') return el('p', { text: block.text });
        if (block.t === 'bullets') return el('ul', { class: 'bullets' }, block.items.map((item) => el('li', { text: item })));
        if (block.t === 'key') return el('p', { class: 'key', text: block.text });
        if (block.t === 'callout')
            return el('div', { class: 'callout' }, el('span', { class: 'callout-title', text: block.title }), block.text);
        return el(
            'div',
            { class: 'example' },
            el('pre', { class: 'code' }, el('code', { html: highlight(block.code, lang) })),
            ...(block.caption ? [el('p', { class: 'caption', text: block.caption })] : []),
        );
    });

    card.append(section('الشرح', lesson.title, el('p', { text: lesson.goal }), ...blockNodes, tryEditor.node, ...tryNodes));

    /* الأسئلة النظرية */
    const answers = {};
    lesson.quiz.forEach((question, qi) => {
        const key = lesson.id + ':' + qi;
        if (progress.quiz[key] != null) answers[qi] = progress.quiz[key];
    });

    const statusBox = el('div');
    const quizNode = el('div', { class: 'quiz' });

    const refreshStatus = () => {
        const quizAnswered = lesson.quiz.every((question, qi) => answers[qi] != null);
        const taskOk = Boolean(taskState.passed);
        const nodes = [];
        if (taskOk && !quizAnswered) {
            nodes.push(el('div', { class: 'callout warn' }, el('span', { class: 'callout-title', text: 'فاضل خطوة' }), 'الكود صح، بس لسه مجاوبتش على السؤالين النظريين فوق. جاوب عليهم والدرس هيتقفل.'));
        }
        if (taskOk && quizAnswered && isDone(lesson.id)) {
            nodes.push(el('div', { class: 'callout' }, el('span', { class: 'callout-title', text: 'الدرس خلص' }), 'عدّيت الشرح والأسئلة والمهمة. تقدر تكمّل للدرس اللي بعده، أو تجرب التحدي تحت.'));
        }
        statusBox.replaceChildren(...nodes);
    };

    lesson.quiz.forEach((question, qi) => {
        const feedback = el('p', { class: 'feedback', hidden: true });
        const optionButtons = question.options.map((option, oi) =>
            el('button', {
                class: 'option',
                type: 'button',
                dir: 'auto',
                text: option,
                onclick: () => {
                    answers[qi] = oi;
                    progress.quiz[lesson.id + ':' + qi] = oi;
                    save();
                    optionButtons.forEach((button, index) => {
                        button.classList.toggle('right', index === question.correct && index === oi);
                        button.classList.toggle('wrong', index === oi && index !== question.correct);
                    });
                    feedback.hidden = false;
                    feedback.textContent =
                        (oi === question.correct ? 'صح. ' : 'لأ، الصح: ' + question.options[question.correct] + '. ') + question.explain;
                    const allAnswered = lesson.quiz.every((q, index) => answers[index] != null);
                    if (allAnswered && taskState.passed) markDone(lesson.id);
                    refreshStatus();
                },
            }),
        );

        quizNode.append(
            el(
                'div',
                {},
                el('p', { class: 'q-text', text: question.q }),
                ...(question.code ? [el('div', { class: 'example' }, el('pre', { class: 'code' }, el('code', { html: highlight(question.code, lang) })))] : []),
                el('div', { class: 'options' }, optionButtons),
                feedback,
            ),
        );
    });

    card.append(
        section('أسئلة نظرية', 'اختبر فهمك', el('p', { text: 'جاوب على السؤالين. الإجابة الغلط مش مشكلة، اقرا التفسير وكمّل.' }), quizNode),
    );

    /* التطبيق العملي */
    const taskState = { passed: false };
    const task = buildTask({
        task: lesson.task,
        lesson,
        label: 'التطبيق العملي',
        heading: 'اكتب الكود بنفسك',
        title: 'محرر المهمة',
        storeKey: lesson.id,
        onVerified: (passed) => {
            taskState.passed = passed;
            if (passed) {
                const quizAnswered = lesson.quiz.every((question, qi) => answers[qi] != null);
                if (quizAnswered) markDone(lesson.id);
            }
            refreshStatus();
        },
    });
    card.append(task.node, statusBox);

    /* التحدي */
    if (lesson.challenge) {
        const challenge = buildTask({
            task: lesson.challenge,
            lesson,
            label: 'تحدي إضافي',
            heading: 'أصعب شوية',
            title: 'محرر التحدي',
            storeKey: lesson.id + ':challenge',
            onVerified: (passed) => {
                if (passed) markDone(lesson.id + ':challenge');
            },
        });
        card.append(challenge.node);
    }

    /* التنقل بين الدروس */
    const prev = index > 0 ? track.lessons[index - 1] : null;
    const next = index < track.lessons.length - 1 ? track.lessons[index + 1] : null;
    card.append(
        el(
            'div',
            { class: 'actions' },
            prev ? el('button', { class: 'btn small', type: 'button', onclick: () => go('lesson/' + prev.id), text: 'الدرس السابق' }) : null,
            next
                ? el('button', { class: 'btn primary small', type: 'button', onclick: () => go('lesson/' + next.id), text: 'الدرس اللي بعده' })
                : el('button', { class: 'btn primary small', type: 'button', onclick: () => go('track/' + track.id), text: 'خلصت المسار' }),
        ),
    );

    refreshStatus();
}

/* ---------------- welcome ---------------- */

function renderWelcome() {
    const card = el('div', { class: 'card welcome' });
    screen.append(card);

    const input = el('input', {
        class: 'field-input',
        type: 'text',
        id: 'name-input',
        placeholder: 'اسمك (اختياري)',
        maxlength: '30',
        dir: 'auto',
        autocomplete: 'off',
        value: progress.name || '',
    });

    /* شاشة الدخول: ترحيب أول مرة، من غير أي حساب ولا سيرفر.
       لو حبيت بعدين تسجيل حساب حقيقي، ده المكان الوحيد اللي بيتغير —
       باقي التطبيق بيقرا الاسم والتقدم من progress ومش بيفترض وجود حساب. */
    const start = () => {
        progress.name = input.value.trim().slice(0, 30);
        progress.onboarded = true;
        save();
        go('home', { replace: true });
    };

    input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            start();
        }
    });

    card.append(
        el('div', { class: 'logo', dir: 'ltr', text: '>_' }),
        el('h1', { class: 'welcome-title', text: APP_INFO.name }),
        el('p', { class: 'welcome-pitch', text: 'دروس قصيرة بالعربي، والكود بالإنجليزي. تتعلم بإيدك: تكتب كود، تشوف النتيجة على طول، وتتصحح.' }),
        el(
            'ul',
            { class: 'welcome-points' },
            el('li', { text: '23 درس في 3 مسارات: مواقع، بايثون، جافا سكريبت' }),
            el('li', { text: 'محرر شغال جوه التطبيق — بايثون وجافا سكريبت بيتنفذوا فعلاً' }),
            el('li', { text: 'تقدمك محفوظ على جهازك، وشغال أوفلاين' }),
        ),
        el('label', { class: 'field' }, el('span', { class: 'field-label', text: 'تحب نناديك إيه؟' }), input),
        el('div', { class: 'actions' }, el('button', { class: 'btn primary', type: 'button', onclick: start, text: 'يلا نبدأ' })),
        el('p', { class: 'muted small', text: 'مفيش حساب ولا إيميل. كل حاجة على الجهاز ده.' }),
    );
}

/* ---------------- home ---------------- */

function renderHome() {
    const card = el('div', { class: 'card' });
    screen.append(card);

    const finished = doneLessons();
    const first = lessonIndex.find((item) => !isDone(item.lesson.id)) || null;
    const nextTitle = first ? first.lesson.title : 'خلصت كل الدروس';

    card.append(
        el(
            'div',
            { class: 'hero' },
            el('p', { class: 'label', text: progress.name ? 'أهلاً يا ' + progress.name : 'أهلاً بيك' }),
            el('h1', { class: 'title', text: finished === 0 ? 'نبدأ من الأول؟' : 'كمّل من حيث ما وقفت' }),
            el('p', { class: 'fact', text: finished === 0 ? 'أول درس بياخد ٥ دقايق. متستعجلش.' : nextTitle }),
        ),
    );

    card.append(
        el(
            'div',
            { class: 'panel' },
            progressBar(finished, totalLessons),
            el(
                'div',
                { class: 'actions' },
                first
                    ? el('button', { class: 'btn primary', type: 'button', onclick: () => go('lesson/' + first.lesson.id), text: finished === 0 ? 'ابدأ أول درس' : 'كمّل الدرس' })
                    : el('button', { class: 'btn primary', type: 'button', onclick: () => go('lessons'), text: 'شوف كل الدروس' }),
            ),
        ),
    );

    const trackCards = tracks.map((track, index) => {
        const done = track.lessons.filter((lesson) => isDone(lesson.id)).length;
        const total = track.lessons.length;
        const nextLesson = track.lessons.find((lesson) => !isDone(lesson.id));
        const percent = total === 0 ? 0 : Math.round((done / total) * 100);
        return el(
            'button',
            { class: 'track-card', type: 'button', onclick: () => go('track/' + track.id) },
            el('span', { class: 'track-top' }, el('span', { class: 'track-name', text: track.title }), el('span', { class: 'track-count', text: done + '/' + total })),
            el('span', { class: 'track-blurb', text: track.blurb }),
            el('span', { class: 'track-bar' }, el('span', { class: 'track-bar-fill', style: { width: percent + '%' } })),
            el('span', { class: 'track-next', text: nextLesson ? 'التالي: ' + nextLesson.title : 'خلصت المسار' }),
        );
    });

    card.append(section('المسارات', 'اختار مسارك', el('div', { class: 'tracks' }, trackCards)));

    card.append(
        section(
            'على السريع',
            'عايز تجرب؟',
            el(
                'div',
                { class: 'quick' },
                el('button', { class: 'quick-btn', type: 'button', onclick: () => go('editor') }, el('span', { class: 'quick-title', text: 'المحرر الحر' }), el('span', { class: 'quick-sub', text: 'اكتب أي كود وشوف النتيجة' })),
                el('button', { class: 'quick-btn', type: 'button', onclick: () => go('lessons') }, el('span', { class: 'quick-title', text: 'كل الدروس' }), el('span', { class: 'quick-sub', text: '23 درس مرتبين بالمسارات' })),
            ),
        ),
    );
}

/* ---------------- lessons catalog ---------------- */

function lessonRow(meta) {
    const { lesson, index } = meta;
    const finishedLesson = isDone(lesson.id);
    const isNext = !finishedLesson && lessonIndex.filter((item) => !isDone(item.lesson.id))[0] === meta;
    return el(
        'li',
        {},
        el(
            'button',
            { class: 'lesson', type: 'button', onclick: () => go('lesson/' + lesson.id) },
            el('span', { class: 'num', text: String(index + 1) }),
            el('span', { class: 'lesson-text' }, el('span', { class: 'lesson-title', text: lesson.title }), el('span', { class: 'lesson-sub', text: lesson.short })),
            el('span', { class: 'badge' + (finishedLesson ? ' done' : isNext ? ' next' : ''), text: finishedLesson ? 'خلصت' : isNext ? 'التالي' : 'ابدأ' }),
        ),
    );
}

function renderLessons() {
    const card = el('div', { class: 'card' });
    screen.append(card);

    card.append(
        el('div', { class: 'hero' }, el('p', { class: 'label', text: 'المنهج' }), el('h1', { class: 'title', text: 'كل الدروس' }), el('p', { class: 'fact', text: '23 درس. الترتيب مقصود: مواقع الأول، وبعدها بايثون، وبعدها جافا سكريبت.' })),
        progressBar(doneLessons(), totalLessons),
    );

    tracks.forEach((track, index) => {
        const items = lessonIndex.filter((meta) => meta.track.id === track.id).map(lessonRow);
        const done = track.lessons.filter((lesson) => isDone(lesson.id)).length;
        card.append(
            section(
                'المسار ' + (index + 1) + ' • ' + done + ' من ' + track.lessons.length,
                track.title,
                el('p', { text: track.blurb }),
                el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', onclick: () => go('track/' + track.id), text: 'افتح المسار' })),
                el('ul', { class: 'lessons' }, items),
            ),
        );
    });
}

/* ---------------- track screen ---------------- */

function renderTrack(trackId) {
    const track = findTrack(trackId);
    if (!track) {
        renderMissing();
        return;
    }
    const card = el('div', { class: 'card' });
    screen.append(card);

    const done = track.lessons.filter((lesson) => isDone(lesson.id)).length;
    const nextLesson = track.lessons.find((lesson) => !isDone(lesson.id));

    card.append(
        el('div', { class: 'hero' }, el('p', { class: 'label', text: 'المسار' }), el('h1', { class: 'title', text: track.title }), el('p', { class: 'fact', text: track.blurb })),
        progressBar(done, track.lessons.length),
        el(
            'div',
            { class: 'actions' },
            nextLesson
                ? el('button', { class: 'btn primary', type: 'button', onclick: () => go('lesson/' + nextLesson.id), text: done === 0 ? 'ابدأ من الأول' : 'كمّل من حيث ما وقفت' })
                : el('button', { class: 'btn primary', type: 'button', onclick: () => go('lessons'), text: 'شوف المسار اللي بعده' }),
        ),
        el('ul', { class: 'lessons' }, lessonIndex.filter((meta) => meta.track.id === track.id).map(lessonRow)),
    );
}

/* ---------------- playground ---------------- */

function renderEditorScreen() {
    const card = el('div', { class: 'card' });
    screen.append(card);

    const modes = [
        { id: 'html', label: 'HTML و CSS', starter: webStarter },
        { id: 'py', label: 'بايثون', starter: pythonStarter },
        { id: 'js', label: 'جافا سكريبت', starter: jsStarter },
    ];
    let mode = 'html';
    const saved = progress.code['playground'] || {};

    card.append(
        el('div', { class: 'hero' }, el('p', { class: 'label', text: 'محرر حر' }), el('h1', { class: 'title', text: 'اكتب واتفرج' }), el('p', { class: 'fact', text: 'من غير دروس ولا أسئلة. الكود بيتحفظ لوحده.' })),
    );

    const body = el('div');
    const modeButtons = modes.map((item) =>
        el('button', {
            class: 'btn small',
            type: 'button',
            text: item.label,
            'aria-pressed': String(item.id === mode),
            onclick: () => {
                mode = item.id;
                modeButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(modes[index].id === mode)));
                draw();
            },
        }),
    );

    const draw = () => {
        const config = modes.find((item) => item.id === mode);
        const editor = makeEditor({ value: saved[mode] ?? config.starter, lang: mode === 'html' ? 'html' : mode, label: config.label, rows: mode === 'html' ? 12 : 10 });
        editor.onChange((next) => {
            saved[mode] = next;
            progress.code['playground'] = saved;
            save();
            if (mode === 'html') preview.set(next);
        });

        const preview = mode === 'html' ? makePreview('المعاينة') : null;
        const output = mode === 'html' ? null : makeOutput();
        if (preview) preview.set(editor.get());

        const actions = el('div', { class: 'actions' });
        if (output) {
            actions.append(
                el('button', {
                    class: 'btn primary small',
                    type: 'button',
                    text: 'شغّل الكود',
                    onclick: () => {
                        const outcome = runCodeChecks(editor.get(), [], mode === 'js' ? 'js' : 'py');
                        output.set(outcome.output, outcome.error);
                    },
                }),
            );
        }
        actions.append(
            el('button', {
                class: 'btn small',
                type: 'button',
                text: 'رجّع المثال',
                onclick: () => {
                    editor.set(config.starter);
                    saved[mode] = config.starter;
                    progress.code['playground'] = saved;
                    save();
                    if (preview) preview.set(config.starter);
                },
            }),
        );

        body.replaceChildren(editor.node, ...(preview ? [preview.node] : []), actions, ...(output ? [output.node] : []));
    };

    card.append(el('div', { class: 'actions' }, modeButtons), body);
    draw();
}

/* ---------------- more ---------------- */

function moreRow({ label, sub, onClick, href, action }) {
    const inner = [
        el('span', { class: 'row-text' }, el('span', { class: 'row-title', text: label }), sub ? el('span', { class: 'row-sub', text: sub }) : null),
        el('span', { class: 'row-arrow', dir: 'ltr', text: '‹' }),
    ];
    if (href) return el('a', { class: 'row', href, target: '_blank', rel: 'noopener' }, inner);
    return el('button', { class: 'row', type: 'button', onclick: onClick }, inner);
}

function renderMore() {
    const card = el('div', { class: 'card' });
    screen.append(card);

    card.append(
        el('div', { class: 'hero' }, el('p', { class: 'label', text: 'المزيد' }), el('h1', { class: 'title', text: 'كل حاجة في مكانها' })),
        el(
            'div',
            { class: 'rows' },
            moreRow({ label: 'الإعدادات', sub: 'الوضع الليلي، اسمك، تصفير التقدم', onClick: () => go('settings') }),
            moreRow({ label: 'من نحن', sub: 'التطبيق ده إيه، وبيشتغل إزاي', onClick: () => go('about') }),
            moreRow({ label: 'ادعمنا', sub: 'طرق بسيطة تساعد بيها', onClick: () => go('support') }),
            moreRow({ label: 'شارك التطبيق', sub: 'ابعت اللينك لصاحبك', onClick: shareApp }),
            APP_INFO.repoUrl ? moreRow({ label: 'الكود على GitHub', sub: 'المشروع مفتوح', href: APP_INFO.repoUrl }) : null,
        ),
        el('p', { class: 'muted small', text: 'النسخة ' + APP_INFO.version }),
    );
}

/* ---------------- about ---------------- */

function renderAbout() {
    const card = el('div', { class: 'card' });
    screen.append(card);

    card.append(
        el('div', { class: 'hero' }, el('p', { class: 'label', text: 'من نحن' }), el('h1', { class: 'title', text: APP_INFO.name })),
        el(
            'div',
            { class: 'prose' },
            el('p', { text: 'تطبيق عربي لتعليم البرمجة من الصفر. الفكرة بسيطة: بدل ما تتفرج على فيديو ساعة، تقرا شرح قصير، وتكتب كود بإيدك، وتتصحح على طول.' }),
            el('p', { text: 'الترتيب مقصود: تبدأ بمواقع الويب (HTML و CSS) لأن نتيجتها بتبان على الشاشة فوراً، وبعدها بايثون لأنها أسهل لغة للحقيقة، وبعدها جافا سكريبت عشان تكمّل على اللي بنيته في المواقع.' }),
            el('p', { text: 'التطبيق مجاني، مفيش إعلانات، مفيش اشتراك، ومفيش حسابات. مفيش أي بيانات بتطلع من جهازك: تقدمك وكودك متسجلين في المتصفح بس.' }),
            el('h2', { class: 'heading', text: 'اتبنى إزاي' }),
            el('p', { text: 'HTML و CSS و JavaScript عادي، من غير أي مكتبات ولا خطوات بناء. بايثون نفسها شغالة جوه المتصفح بمفسّر صغير مكتوب من الصفر، وجافا سكريبت بتتنفذ في sandbox معزول.' }),
            el('h2', { class: 'heading', text: 'اللي جواه' }),
            el(
                'ul',
                { class: 'bullets' },
                el('li', { text: '23 درس في 3 مسارات، وفي آخر كل مسار مشروع كامل' }),
                el('li', { text: 'سؤالين نظريين بعد كل درس، بمهمة عملية بتتصحح على الكود نفسه' }),
                el('li', { text: 'تحدي إضافي في كل درس' }),
                el('li', { text: 'وضع ليلي، ومحرر حر للتجربة' }),
            ),
            APP_INFO.author ? el('p', { text: 'اتعمل على إيد ' + APP_INFO.author + '.' }) : null,
            APP_INFO.repoUrl ? el('p', {}, 'الكود مفتوح على GitHub: ', el('a', { class: 'link', href: APP_INFO.repoUrl, target: '_blank', rel: 'noopener', text: APP_INFO.repoUrl.replace('https://github.com/', '') })) : null,
            el('p', { class: 'muted small', text: 'النسخة ' + APP_INFO.version }),
        ),
    );
}

/* ---------------- support ---------------- */

function renderSupport() {
    const card = el('div', { class: 'card' });
    screen.append(card);

    card.append(
        el('div', { class: 'hero' }, el('p', { class: 'label', text: 'ادعمنا' }), el('h1', { class: 'title', text: 'التطبيق مجاني، وهيفضل مجاني' })),
        el('p', { text: 'مفيش إعلانات ولا اشتراك ولا بيانات بتتباع. لو التطبيق فادك، دي أسهل تلات حاجات تقدر تعملها.' }),
        el(
            'div',
            { class: 'support-list' },
            el(
                'div',
                { class: 'support-item' },
                el('span', { class: 'support-num', text: '1' }),
                el('div', {}, el('p', { class: 'support-title', text: 'شاركه مع حد' }), el('p', { class: 'muted small', text: 'أقوى دعم: صاحبك يبدأ يتعلم بسببه.' })),
                el('button', { class: 'btn small', type: 'button', onclick: shareApp, text: 'شارك' }),
            ),
            el(
                'div',
                { class: 'support-item' },
                el('span', { class: 'support-num', text: '2' }),
                el('div', {}, el('p', { class: 'support-title', text: 'ابعت ملاحظاتك' }), el('p', { class: 'muted small', text: 'حاجة ناقصة، درس مش واضح، أو فكرة أحسن — كل ده بيفرق.' })),
                APP_INFO.contactEmail
                    ? el('a', { class: 'btn small', href: 'mailto:' + APP_INFO.contactEmail, text: 'ابعت إيميل' })
                    : APP_INFO.repoUrl
                    ? el('a', { class: 'btn small', href: APP_INFO.repoUrl + '/issues/new', target: '_blank', rel: 'noopener', text: 'اكتب ملاحظة' })
                    : null,
            ),
            APP_INFO.supportLink
                ? el(
                      'div',
                      { class: 'support-item' },
                      el('span', { class: 'support-num', text: '3' }),
                      el('div', {}, el('p', { class: 'support-title', text: 'دعم مادي' }), el('p', { class: 'muted small', text: 'اختياري خالص، ولو مش قادر متقلقش.' })),
                      el('a', { class: 'btn small primary', href: APP_INFO.supportLink, target: '_blank', rel: 'noopener', text: 'ادعم' }),
                  )
                : null,
        ),
        el('p', { class: 'muted small', text: 'ولو مش قادر تدعم بأي حاجة، متقلقش — استخدم التطبيق وخلّص دروسك، ده يكفّي.' }),
    );
}

/* ---------------- settings ---------------- */

function renderSettings() {
    const card = el('div', { class: 'card' });
    screen.append(card);

    const themeButtons = [
        { id: 'system', label: 'تلقائي' },
        { id: 'light', label: 'نهاري' },
        { id: 'dark', label: 'ليلي' },
    ].map((item) =>
        el('button', {
            class: 'seg-btn',
            type: 'button',
            text: item.label,
            'aria-pressed': String(progress.theme === item.id),
            onclick: () => {
                progress.theme = item.id;
                save();
                applyTheme();
                themeButtons.forEach((button, index) => {
                    const ids = ['system', 'light', 'dark'];
                    button.setAttribute('aria-pressed', String(progress.theme === ids[index]));
                });
            },
        }),
    );

    const nameInput = el('input', { class: 'field-input', type: 'text', maxlength: '30', dir: 'auto', value: progress.name || '', placeholder: 'اسمك', autocomplete: 'off' });
    const saveName = () => {
        progress.name = nameInput.value.trim().slice(0, 30);
        save();
        toast('اتحفظ');
    };

    const resetButton = el('button', {
        class: 'btn small danger',
        type: 'button',
        text: 'تصفير التقدم',
        onclick: () => {
            if (resetButton.dataset.confirm !== '1') {
                resetButton.dataset.confirm = '1';
                resetButton.textContent = 'متأكد؟ دوس تاني';
                return;
            }
            const theme = progress.theme;
            const name = progress.name;
            progress = { done: [], quiz: {}, code: {}, theme, name, onboarded: true };
            save();
            toast('اتصفّر التقدم');
            render();
        },
    });

    card.append(
        el('div', { class: 'hero' }, el('p', { class: 'label', text: 'الإعدادات' }), el('h1', { class: 'title', text: 'ظبّط التطبيق على مزاجك' })),
        el(
            'div',
            { class: 'setting' },
            el('p', { class: 'setting-title', text: 'الوضع' }),
            el('p', { class: 'muted small', text: 'تلقائي يعني بيمشي على إعداد تليفونك.' }),
            el('div', { class: 'seg' }, themeButtons),
        ),
        el(
            'div',
            { class: 'setting' },
            el('p', { class: 'setting-title', text: 'اسمك' }),
            el('div', { class: 'field-row' }, nameInput, el('button', { class: 'btn small', type: 'button', onclick: saveName, text: 'حفظ' })),
        ),
        el(
            'div',
            { class: 'setting' },
            el('p', { class: 'setting-title', text: 'التقدم' }),
            el('p', { class: 'muted small', text: 'خلصت ' + doneLessons() + ' من ' + totalLessons + ' درس. التصفير بيمسح الدروس وإجاباتك والكود المحفوظ، ومش بيرجّعهم تاني.' }),
            resetButton,
        ),
        el(
            'div',
            { class: 'setting' },
            el('p', { class: 'setting-title', text: 'عن التطبيق' }),
            el('p', { class: 'muted small', text: APP_INFO.name + ' • النسخة ' + APP_INFO.version }),
            el('div', { class: 'actions' }, el('button', { class: 'btn small', type: 'button', onclick: () => go('about'), text: 'من نحن' }), el('button', { class: 'btn small', type: 'button', onclick: () => go('support'), text: 'ادعمنا' })),
        ),
    );
}

/* ---------------- missing ---------------- */

function renderMissing() {
    const card = el('div', { class: 'card' });
    screen.append(card);
    card.append(
        el('div', { class: 'hero' }, el('h1', { class: 'title', text: 'الصفحة مش موجودة' })),
        el('p', { text: 'يمكن اللينك قديم أو الدرس اتغيّر.' }),
        el('div', { class: 'actions' }, el('button', { class: 'btn primary', type: 'button', onclick: () => go('home'), text: 'الرئيسية' })),
    );
}

/* ---------------- shell + router ---------------- */

const shell = el('div', { class: 'app-shell' });
const barTitle = el('span', { class: 'bar-title' });
let backAction = () => history.back();
const barBack = el('button', { class: 'bar-btn', type: 'button', 'aria-label': 'رجوع', text: '›', onclick: () => backAction() });
const barTheme = el('button', {
    class: 'bar-btn',
    type: 'button',
    'aria-label': 'تغيير الوضع',
    onclick: () => {
        progress.theme = isDark() ? 'light' : 'dark';
        save();
        applyTheme();
        barTheme.textContent = isDark() ? 'نهاري' : 'ليلي';
        if (route.k === 'settings') render();
    },
    text: 'ليلي',
});
const appBar = el('header', { class: 'app-bar' }, barBack, barTitle, barTheme);
const screen = el('main', { class: 'app', id: 'screen' });

const TABS = [
    { id: 'home', label: 'الرئيسية', group: 'home' },
    { id: 'lessons', label: 'الدروس', group: 'lessons' },
    { id: 'editor', label: 'المحرر', group: 'editor' },
    { id: 'more', label: 'المزيد', group: 'more' },
];

const tabButtons = TABS.map((tab) =>
    el('button', { class: 'tab', type: 'button', 'data-tab': tab.id, onclick: () => go(tab.id) }, el('span', { class: 'tab-label', text: tab.label })),
);
const tabbar = el('nav', { class: 'tabbar', 'aria-label': 'التنقل' }, tabButtons);

shell.append(appBar, screen, tabbar);
document.getElementById('app').replaceChildren(shell);

const TITLES = { home: 'تعلّم البرمجة', welcome: 'أهلاً', lessons: 'الدروس', track: 'المسار', lesson: 'الدرس', editor: 'المحرر', more: 'المزيد', about: 'من نحن', support: 'ادعمنا', settings: 'الإعدادات' };
const BACK = { track: 'lessons', lesson: 'back', about: 'more', support: 'more', settings: 'more' };

let route = { k: 'home' };

function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const [head, arg] = raw.split('/');
    if (!head) return { k: progress.onboarded ? 'home' : 'welcome' };
    switch (head) {
        case 'welcome':
            return { k: 'welcome' };
        case 'lessons':
            return { k: 'lessons' };
        case 'track':
            return { k: 'track', id: arg || '' };
        case 'lesson':
            return { k: 'lesson', id: arg || '' };
        case 'editor':
            return { k: 'editor' };
        case 'more':
            return { k: 'more' };
        case 'about':
            return { k: 'about' };
        case 'support':
            return { k: 'support' };
        case 'settings':
            return { k: 'settings' };
        default:
            return { k: 'home' };
    }
}

function go(path, options = {}) {
    const target = '#/' + String(path).replace(/^#?\/?/, '');
    if (location.hash === target) {
        render();
        return;
    }
    if (options.replace) location.replace(target);
    else location.hash = target;
}

function updateChrome() {
    const immersive = route.k === 'welcome';
    shell.classList.toggle('immersive', immersive);

    let title = TITLES[route.k] || TITLES.home;
    if (route.k === 'track') {
        const track = findTrack(route.id);
        if (track) title = track.title;
    }
    if (route.k === 'lesson') {
        const meta = findLesson(route.id);
        if (meta) title = meta.track.title;
    }
    barTitle.textContent = title;
    barTheme.textContent = isDark() ? 'نهاري' : 'ليلي';

    const backTarget = BACK[route.k];
    barBack.hidden = !backTarget;
    if (backTarget === 'back') backAction = () => history.back();
    else if (backTarget) backAction = () => go(backTarget);

    const active = route.k === 'lessons' || route.k === 'track' || route.k === 'lesson' ? 'lessons' : route.k === 'editor' ? 'editor' : route.k === 'home' ? 'home' : 'more';
    tabButtons.forEach((button) => {
        const on = button.dataset.tab === active;
        button.classList.toggle('active', on);
        button.setAttribute('aria-current', on ? 'page' : 'false');
    });
}

function render() {
    route = parseHash();
    updateChrome();
    screen.replaceChildren();
    if (route.k === 'welcome') renderWelcome();
    else if (route.k === 'lessons') renderLessons();
    else if (route.k === 'track') renderTrack(route.id);
    else if (route.k === 'lesson') renderLesson(route.id);
    else if (route.k === 'editor') renderEditorScreen();
    else if (route.k === 'more') renderMore();
    else if (route.k === 'about') renderAbout();
    else if (route.k === 'support') renderSupport();
    else if (route.k === 'settings') renderSettings();
    else renderHome();
    window.scrollTo(0, 0);
}

load();
applyTheme();

if (!progress.onboarded && !location.hash) {
    location.replace('#/welcome');
}

window.addEventListener('hashchange', render);
render();

})();
})();
