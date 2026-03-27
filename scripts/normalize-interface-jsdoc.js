const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const rootDir = path.resolve(__dirname, "..");
const srcDir = path.join(rootDir, "src");

const nounDictionary = new Map([
    ["flasset", "资源"],
    ["uimodule", "界面模块"],
    ["UICtrl", "界面控制器"],
    ["UI", "界面"],
    ["Entity", "实体"],
    ["Entities", "实体列表"],
    ["NetChannel", "网络频道"],
    ["Network", "网络"],
    ["ObjectPool", "对象池"],
    ["Asset", "资源"],
    ["Assets", "资源列表"],
    ["Bundle", "资源包"],
    ["Prefab", "预制体"],
    ["Localization", "本地化"],
    ["Language", "语言"],
    ["Helper", "辅助器"],
    ["Storage", "存储器"],
    ["Source", "数据源"],
    ["Group", "分组"],
    ["Groups", "分组列表"],
    ["Module", "模块"],
    ["Socket", "套接字"],
    ["Message", "消息"],
    ["Messages", "消息列表"],
    ["Header", "消息头"],
    ["Body", "消息体"],
    ["Heartbeat", "心跳"],
    ["HeartBeat", "心跳"],
    ["Protocol", "协议"],
    ["Protocols", "协议列表"],
    ["Callback", "回调"],
    ["Callbacks", "回调集合"],
    ["Handler", "处理器"],
    ["Handlers", "处理器列表"],
    ["Event", "事件"],
    ["Count", "数量"],
    ["Time", "时间"],
    ["Duration", "时长"],
    ["Priority", "优先级"],
    ["Interval", "间隔"],
    ["Timeout", "超时时间"],
    ["Address", "地址"],
    ["Data", "数据"],
    ["Value", "值"],
    ["Values", "值列表"],
    ["base64", "Base64 数据"],
    ["string", "字符串数据"],
    ["text", "文本数据"],
    ["binarystring", "二进制字符串数据"],
    ["array", "数组数据"],
    ["uint8array", "Uint8Array 数据"],
    ["arraybuffer", "ArrayBuffer 数据"],
    ["blob", "Blob 数据"],
    ["stream", "流数据"],
    ["nodebuffer", "NodeBuffer 数据"],
    ["max", "最大"],
    ["Connection", "连接"],
    ["Per", "每个"],
    ["Server", "服务端"],
    ["Resolver", "解析器"],
    ["Builder", "构建器"],
    ["Fetcher", "请求器"],
    ["Transform", "转换器"],
    ["RequestInit", "请求初始化参数"],
    ["transform", "转换函数"],
    ["requestInit", "请求初始化参数"],
    ["fetcher", "请求器"],
    ["id", "编号"],
    ["msg", "消息"],
    ["data", "数据"],
    ["compressed", "压缩状态"],
    ["Compressed", "压缩状态"],
    ["callback", "回调函数"],
    ["is", "是否"],
    ["has", "存在"],
    ["can", "可否"],
    ["shallow", "浅层模式"],
    ["batch", "批量"],
    ["Updates", "更新"],
    ["observe", "监听"],
    ["Array", "数组"],
    ["Elements", "元素"],
    ["optimize", "优化"],
    ["Property", "属性"],
    ["Tracking", "跟踪"],
    ["enable", "启用"],
    ["Intelli", "智能"],
    ["Sense", "提示"],
    ["pick", "挑选"],
    ["Properties", "属性列表"],
    ["filter", "过滤"],
    ["debug", "调试"],
    ["Mode", "模式"],
    ["Depth", "深度"],
    ["tracked", "跟踪"],
    ["Model", "模型"],
    ["target", "目标对象"],
    ["func", "处理函数"],
    ["socket", "套接字"],
    ["address", "地址"],
    ["Family", "族"],
    ["cmd", "协议编号"],
    ["error", "错误"],
    ["Code", "错误码"],
    ["buffer", "缓冲区"],
    ["rsp", "响应"],
    ["Userdata", "用户数据"],
    ["prefab", "预制体"],
    ["Path", "路径"],
    ["List", "列表"],
    ["Map", "映射表"],
    ["Type", "类型"],
    ["Name", "名称"],
    ["Id", "编号"],
    ["ID", "编号"],
    ["Args", "参数"],
    ["Async", "异步"],
    ["Send", "发送"],
    ["Receive", "接收"],
    ["Response", "响应"],
    ["Request", "请求"],
    ["Child", "子级"],
    ["Parent", "父级"],
    ["Current", "当前"],
    ["Fallback", "兜底"],
    ["System", "系统"],
    ["Remote", "远程"],
    ["Json", "JSON"],
    ["Browser", "浏览器"],
    ["Connected", "已连接状态"],
    ["Active", "激活状态"],
    ["Valid", "有效状态"],
    ["Loaded", "已加载项"],
    ["Loading", "加载中项"]
]);

const paramDictionary = new Map([
    ["assetName", "资源名称。"],
    ["entityAssetName", "实体资源名称。"],
    ["uiAssetName", "界面资源名称。"],
    ["bundleName", "资源包名称。"],
    ["assetType", "资源类型构造函数。"],
    ["loadAssetCallback", "资源加载完成回调。"],
    ["callback", "回调函数。"],
    ["ext", "扩展参数。"],
    ["url", "资源地址。"],
    ["helper", "辅助器实例。"],
    ["storage", "存储器实例。"],
    ["source", "数据源实例。"],
    ["language", "语言类型。"],
    ["defaultLanguage", "默认语言。"],
    ["texts", "文本映射表。"],
    ["replace", "是否替换已有文本。"],
    ["key", "文本键。"],
    ["value", "文本值。"],
    ["args", "格式化参数。"],
    ["objectPoolManager", "对象池模块实例。"],
    ["assetManager", "资源模块实例。"],
    ["entityHelper", "实体辅助器实例。"],
    ["entityGroupHelper", "实体分组辅助器实例。"],
    ["uiCtrlHelper", "界面控制器辅助器实例。"],
    ["uiGroupHelper", "界面分组辅助器实例。"],
    ["uiGroupName", "界面分组名称。"],
    ["entityGroupName", "实体分组名称。"],
    ["outList", "输出列表，传入后会复用该列表。"],
    ["instanceAutoReleaseInterval", "实例自动释放间隔秒数。"],
    ["instanceCapacity", "实例池容量。"],
    ["instanceExpireTime", "实例过期秒数。"],
    ["instancePriority", "实例优先级。"],
    ["entityId", "实体编号。"],
    ["serialId", "序列编号。"],
    ["UIID", "界面编号。"],
    ["userData", "用户自定义数据。"],
    ["priority", "优先级。"],
    ["parentEntity", "父实体或父实体编号。"],
    ["childEntity", "子实体或子实体编号。"],
    ["entity", "实体实例。"],
    ["uiCtrl", "界面控制器实例。"],
    ["uiCtrlInstance", "界面实例对象。"],
    ["locked", "是否锁定。"],
    ["condition", "筛选条件。"],
    ["isSort", "是否按优先级排序。"],
    ["objectType", "对象类型构造函数。"],
    ["name", "名称。"],
    ["autoReleaseInterval", "自动释放间隔秒数。"],
    ["capacity", "容量。"],
    ["expiredTime", "过期秒数。"],
    ["fsmManager", "状态机模块实例。"],
    ["procedureType", "流程类型。"],
    ["type", "类型。"],
    ["owner", "所属对象。"],
    ["state", "状态类型。"],
    ["states", "状态集合。"],
    ["elapseSeconds", "逻辑流逝秒数。"],
    ["realElapseSeconds", "真实流逝秒数。"],
    ["address", "连接地址。"],
    ["protocols", "连接子协议列表。"],
    ["messageObject", "消息对象。"],
    ["rpcTimeout", "RPC 超时时间。"],
    ["channelId", "频道编号。"],
    ["networkChannelHelper", "网络频道辅助器。"],
    ["handler", "处理器实例。"],
    ["sendStream", "发送流。"],
    ["request", "请求对象。"],
    ["response", "响应对象。"],
    ["msg", "消息数据。"],
    ["data", "数据对象。"],
    ["target", "目标对象。"],
    ["cmd", "协议编号。"],
    ["rspCmd", "响应协议编号。"],
    ["rspObject", "响应回调对象。"],
    ["rspUserdata", "响应附带的自定义数据。"],
    ["fetcher", "请求函数实现。"],
    ["requestInit", "请求初始化参数。"],
    ["transform", "响应转换函数。"],
    ["urlBuilder", "URL 构建函数。"],
    ["languageKeyResolver", "语言键解析函数。"]
]);

function collectFiles(dir, files) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectFiles(fullPath, files);
            continue;
        }
        if (entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts")) {
            files.push(fullPath);
        }
    }
}

function splitName(name) {
    return name
        .replace(/^I(?=[A-Z])/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
}

function translateToken(token) {
    return nounDictionary.get(token) || token.toLowerCase();
}

function translateName(name) {
    const direct = nounDictionary.get(name);
    if (direct) {
        return direct;
    }
    return splitName(name).map(translateToken).join("");
}

function buildInterfaceSummary(name) {
    return `${translateName(name)}接口。`;
}

function isPromiseVoid(typeText) {
    return /^Promise<\s*void\s*>$/.test(typeText.trim());
}

function isVoidLike(typeText) {
    const text = typeText.trim();
    return text === "void" || text === "never" || isPromiseVoid(text);
}

function buildReturnDescription(typeText, summary) {
    const text = typeText.trim();
    if (!text) {
        return "";
    }

    if (text === "boolean") {
        if (summary.startsWith("检查")) {
            return "检查结果。";
        }
        return "布尔结果。";
    }

    if (text === "number") {
        return "数值结果。";
    }

    if (text === "string") {
        return "字符串结果。";
    }

    if (text.startsWith("Promise<")) {
        return "异步结果。";
    }

    if (text.endsWith("[]")) {
        return "结果列表。";
    }

    return "结果对象。";
}

function buildPropertySummary(memberName) {
    if (/Event$/i.test(memberName)) {
        return `${translateName(memberName)}。`;
    }
    if (/Count$/i.test(memberName)) {
        return `${translateName(memberName)}。`;
    }
    if (/^is[A-Z]/.test(memberName) || /^has[A-Z]/.test(memberName) || /^can[A-Z]/.test(memberName)) {
        return `${translateName(memberName)}。`;
    }
    return `${translateName(memberName)}。`;
}

function buildMethodSummary(memberName, kind) {
    const async = /Async$/.test(memberName);
    const baseName = async ? memberName.replace(/Async$/, "") : memberName;
    const target = translateName(baseName.replace(/^(get|set|has|is|can|add|remove|clear|create|destroy|load|open|close|show|hide|attach|detach|register|subscribe|unsubscribe|fireNow|fire|use|restore|persist|reload|format|connect|send|start|stop|update|initialize|active)/, ""));

    const prefixMap = [
        [/^get/, "获取"],
        [/^set/, "设置"],
        [/^has/, "检查是否存在"],
        [/^is/, "检查是否为"],
        [/^can/, "检查是否可以"],
        [/^add/, "添加"],
        [/^remove/, "移除"],
        [/^clear/, "清空"],
        [/^create/, "创建"],
        [/^destroy/, "销毁"],
        [/^load/, async ? "异步加载" : "加载"],
        [/^open/, async ? "异步打开" : "打开"],
        [/^close/, "关闭"],
        [/^show/, "显示"],
        [/^hide/, "隐藏"],
        [/^attach/, "挂接"],
        [/^detach/, "分离"],
        [/^register/, "注册"],
        [/^subscribe/, "订阅"],
        [/^unsubscribe/, "取消订阅"],
        [/^fireNow/, "立即触发"],
        [/^fire/, "触发"],
        [/^use/, "使用"],
        [/^restore/, "恢复"],
        [/^persist/, "持久化"],
        [/^reload/, "重新加载"],
        [/^format/, "格式化"],
        [/^connect/, "连接"],
        [/^send/, async ? "异步发送" : "发送"],
        [/^start/, "启动"],
        [/^stop/, "停止"],
        [/^update/, "更新"],
        [/^initialize/, "初始化"],
        [/^active/, "激活"]
    ];

    for (const [pattern, verb] of prefixMap) {
        if (pattern.test(memberName)) {
            return `${verb}${target || "操作"}。`;
        }
    }

    if (kind === "getAccessor") {
        return `获取${translateName(memberName)}。`;
    }

    if (kind === "setAccessor") {
        return `设置${translateName(memberName)}。`;
    }

    return `执行${translateName(memberName)}。`;
}

function buildParamDescription(paramName) {
    return paramDictionary.get(paramName) || `${translateName(paramName)}。`;
}

function buildDocBlock(summary, params = [], returnsText = "") {
    const lines = ["/**", ` * ${summary}`];
    for (const paramName of params) {
        lines.push(` * @param ${paramName} ${buildParamDescription(paramName)}`);
    }
    if (returnsText) {
        lines.push(` * @returns ${returnsText}`);
    }
    lines.push(" */");
    return lines.join("\n");
}

function getIndent(sourceText, pos) {
    const lineStart = sourceText.lastIndexOf("\n", pos - 1) + 1;
    const match = /^[ \t]*/.exec(sourceText.slice(lineStart, pos));
    return match ? match[0] : "";
}

function getDocRange(sourceText, node) {
    const ranges = ts.getLeadingCommentRanges(sourceText, node.pos) || [];
    const jsDocRange = ranges.filter(range => sourceText.slice(range.pos, range.end).startsWith("/**")).pop();
    if (!jsDocRange) {
        return null;
    }
    return {
        start: jsDocRange.pos,
        end: node.getStart()
    };
}

function buildMemberDoc(sourceFile, member) {
    const memberName = member.name ? member.name.getText(sourceFile).replace(/['"`]/g, "") : "member";
    if (ts.isPropertySignature(member)) {
        return buildDocBlock(buildPropertySummary(memberName));
    }
    if (ts.isGetAccessorDeclaration?.(member) || member.kind === ts.SyntaxKind.GetAccessor) {
        const returnType = member.type ? member.type.getText(sourceFile) : "";
        return buildDocBlock(buildMethodSummary(memberName, "getAccessor"), [], buildReturnDescription(returnType, buildMethodSummary(memberName, "getAccessor")));
    }
    if (ts.isSetAccessorDeclaration?.(member) || member.kind === ts.SyntaxKind.SetAccessor) {
        const params = member.parameters.map(param => param.name.getText(sourceFile));
        return buildDocBlock(buildMethodSummary(memberName, "setAccessor"), params);
    }
    if (ts.isMethodSignature(member)) {
        const params = member.parameters.map(param => param.name.getText(sourceFile));
        const returnType = member.type ? member.type.getText(sourceFile) : "";
        const summary = buildMethodSummary(memberName, "method");
        return buildDocBlock(summary, params, isVoidLike(returnType) ? "" : buildReturnDescription(returnType, summary));
    }
    if (ts.isIndexSignatureDeclaration(member)) {
        const params = member.parameters.map(param => param.name.getText(sourceFile));
        const returnType = member.type ? member.type.getText(sourceFile) : "";
        return buildDocBlock("访问索引成员。", params, isVoidLike(returnType) ? "" : buildReturnDescription(returnType, "访问索引成员。"));
    }
    return buildDocBlock(`${translateName(memberName)}。`);
}

function processFile(filePath) {
    const sourceText = fs.readFileSync(filePath, "utf8");
    const sourceFile = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true);
    const edits = [];

    function pushReplace(targetNode, docText) {
        const indent = getIndent(sourceText, targetNode.getStart(sourceFile));
        const content = docText.split("\n").map(line => `${indent}${line}`).join("\n") + `\n${indent}`;
        const range = getDocRange(sourceText, targetNode);
        if (range) {
            edits.push({ start: range.start, end: range.end, content });
            return;
        }
        edits.push({ start: targetNode.getStart(sourceFile), end: targetNode.getStart(sourceFile), content });
    }

    function visit(node) {
        if (ts.isInterfaceDeclaration(node)) {
            pushReplace(node, buildDocBlock(buildInterfaceSummary(node.name.text)));
            for (const member of node.members) {
                pushReplace(member, buildMemberDoc(sourceFile, member));
            }
        }
        ts.forEachChild(node, visit);
    }

    visit(sourceFile);

    if (edits.length === 0) {
        return false;
    }

    edits.sort((a, b) => b.start - a.start);
    let output = sourceText;
    for (const edit of edits) {
        output = output.slice(0, edit.start) + edit.content + output.slice(edit.end);
    }
    fs.writeFileSync(filePath, output, "utf8");
    return true;
}

function main() {
    const files = [];
    collectFiles(srcDir, files);
    let changed = 0;
    for (const file of files) {
        if (processFile(file)) {
            changed++;
            console.log(`Normalized ${path.relative(rootDir, file)}`);
        }
    }
    console.log(`Normalized interface JSDoc files: ${changed}`);
}

main();
