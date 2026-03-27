const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const rootDir = path.resolve(__dirname, "..");
const srcDir = path.join(rootDir, "src");

/**
 * @param {string} text
 * @returns {string}
 */
function upperFirst(text) {
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/**
 * @param {string} name
 * @returns {string}
 */
function humanizeName(name) {
    return name
        .replace(/^I(?=[A-Z])/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

/**
 * @param {ts.Node} node
 * @returns {boolean}
 */
function hasJSDoc(node) {
    const docs = node.jsDoc || [];
    return docs.length > 0;
}

/**
 * @param {ts.SourceFile} sourceFile
 * @param {ts.Node} node
 * @returns {string}
 */
function getMemberName(sourceFile, node) {
    if (!node.name) {
        return "member";
    }

    if (ts.isIdentifier(node.name) || ts.isPrivateIdentifier(node.name)) {
        return node.name.text;
    }

    return node.name.getText(sourceFile).replace(/['"`]/g, "");
}

/**
 * @param {string} interfaceName
 * @returns {string}
 */
function buildInterfaceDoc(interfaceName) {
    return [
        "/**",
        ` * ${interfaceName} 接口。`,
        " */"
    ].join("\n");
}

/**
 * @param {string} memberName
 * @param {string[]} paramNames
 * @param {boolean} isMethod
 * @returns {string}
 */
function buildMemberDoc(memberName, paramNames, isMethod) {
    const readable = humanizeName(memberName);
    const lines = ["/**"];

    if (isMethod) {
        lines.push(` * 执行 ${readable || memberName}。`);
        for (const paramName of paramNames) {
            lines.push(` * @param ${paramName} ${paramName} 参数。`);
        }
    } else {
        lines.push(` * ${upperFirst(readable || memberName)}。`);
    }

    lines.push(" */");
    return lines.join("\n");
}

/**
 * @param {ts.Node} node
 * @returns {string[]}
 */
function getParameterNames(node) {
    if (!ts.isMethodSignature(node)) {
        return [];
    }

    return node.parameters.map(parameter => parameter.name.getText());
}

/**
 * @param {string} filePath
 * @returns {boolean}
 */
function shouldProcessFile(filePath) {
    return filePath.endsWith(".ts") && !filePath.endsWith(".d.ts");
}

/**
 * @param {string} dir
 * @param {string[]} files
 */
function collectFiles(dir, files) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectFiles(fullPath, files);
            continue;
        }

        if (shouldProcessFile(fullPath)) {
            files.push(fullPath);
        }
    }
}

/**
 * @param {string} text
 * @param {number} pos
 * @returns {string}
 */
function getIndent(text, pos) {
    const lineStart = text.lastIndexOf("\n", pos - 1) + 1;
    const match = /^[ \t]*/.exec(text.slice(lineStart, pos));
    return match ? match[0] : "";
}

/**
 * @param {string} text
 * @param {Array<{pos: number, content: string}>} insertions
 * @returns {string}
 */
function applyInsertions(text, insertions) {
    const sorted = insertions.sort((a, b) => b.pos - a.pos);
    let output = text;
    for (const insertion of sorted) {
        output = output.slice(0, insertion.pos) + insertion.content + output.slice(insertion.pos);
    }
    return output;
}

/**
 * @param {string} filePath
 * @returns {boolean}
 */
function processFile(filePath) {
    const original = fs.readFileSync(filePath, "utf8");
    const sourceFile = ts.createSourceFile(filePath, original, ts.ScriptTarget.Latest, true);
    /** @type {Array<{pos: number, content: string}>} */
    const insertions = [];

    /**
     * @param {ts.Node} node
     */
    function visit(node) {
        if (ts.isInterfaceDeclaration(node)) {
            if (!hasJSDoc(node)) {
                const indent = getIndent(original, node.getStart(sourceFile));
                insertions.push({
                    pos: node.getStart(sourceFile),
                    content: `${indent}${buildInterfaceDoc(node.name.text)}\n${indent}`
                });
            }

            for (const member of node.members) {
                if (hasJSDoc(member)) {
                    continue;
                }

                const memberName = getMemberName(sourceFile, member);
                const paramNames = getParameterNames(member);
                const isMethod = ts.isMethodSignature(member);
                const indent = getIndent(original, member.getStart(sourceFile));
                insertions.push({
                    pos: member.getStart(sourceFile),
                    content: `${indent}${buildMemberDoc(memberName, paramNames, isMethod)}\n${indent}`
                });
            }
        }

        ts.forEachChild(node, visit);
    }

    visit(sourceFile);

    if (insertions.length === 0) {
        return false;
    }

    const updated = applyInsertions(original, insertions);
    fs.writeFileSync(filePath, updated, "utf8");
    return true;
}

function main() {
    const files = [];
    collectFiles(srcDir, files);

    let changedCount = 0;
    for (const filePath of files) {
        if (processFile(filePath)) {
            changedCount++;
            console.log(`Updated ${path.relative(rootDir, filePath)}`);
        }
    }

    console.log(`Interface JSDoc generation completed. Updated files: ${changedCount}`);
}

main();
