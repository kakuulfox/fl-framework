const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const rootDir = path.resolve(__dirname, "..");
const sourceDirs = [
    path.join(rootDir, "src"),
    path.join(rootDir, "adapter")
];
const allowExtensions = new Set([".ts", ".tsx"]);
const ignoredSuffixes = [".d.ts"];

/**
 * Returns true when a node has a leading JSDoc block.
 * @param {ts.Node} node
 * @returns {boolean}
 */
function hasJSDoc(node) {
    const jsDocs = ts.getJSDocCommentsAndTags(node);
    return jsDocs.some(doc => doc.kind === ts.SyntaxKind.JSDoc);
}

/**
 * Returns the JSDoc blocks attached to a node.
 * @param {ts.Node} node
 * @returns {ts.JSDoc[]}
 */
function getJSDocBlocks(node) {
    return node.jsDoc || [];
}

/**
 * Extracts the plain summary text from a node's JSDoc.
 * @param {ts.Node} node
 * @returns {string}
 */
function getSummaryText(node) {
    return getJSDocBlocks(node)
        .map(doc => doc.comment || "")
        .filter(Boolean)
        .join("\n")
        .trim();
}

/**
 * Extracts JSDoc tags from a node.
 * @param {ts.Node} node
 * @returns {ts.JSDocTag[]}
 */
function getJSDocTags(node) {
    return getJSDocBlocks(node).flatMap(doc => Array.from(doc.tags || []));
}

/**
 * Returns the documented param names for a node.
 * @param {ts.Node} node
 * @param {ts.SourceFile} sourceFile
 * @returns {string[]}
 */
function getDocumentedParamNames(node, sourceFile) {
    return getJSDocTags(node)
        .filter(tag => tag.tagName && tag.tagName.text === "param")
        .map(tag => tag.name ? tag.name.getText(sourceFile) : "")
        .filter(Boolean);
}

/**
 * Returns true when the JSDoc contains an @returns tag.
 * @param {ts.Node} node
 * @returns {boolean}
 */
function hasReturnsTag(node) {
    return getJSDocTags(node).some(tag => {
        const tagName = tag.tagName && tag.tagName.text;
        return tagName === "returns" || tagName === "return";
    });
}

/**
 * Returns true when the summary contains Chinese text.
 * @param {string} text
 * @returns {boolean}
 */
function containsChinese(text) {
    return /[\u3400-\u9fff]/.test(text);
}

/**
 * Returns true when the node needs an @returns tag.
 * @param {ts.Node} node
 * @param {ts.SourceFile} sourceFile
 * @returns {boolean}
 */
function needsReturnsTag(node, sourceFile) {
    if (ts.isMethodSignature(node) || node.kind === ts.SyntaxKind.GetAccessor) {
        const returnType = node.type ? node.type.getText(sourceFile).trim() : "";
        return Boolean(returnType) && returnType !== "void" && returnType !== "never" && returnType !== "Promise<void>";
    }

    return false;
}

/**
 * Walks a directory recursively and collects source files.
 * @param {string} dir
 * @param {string[]} files
 */
function collectSourceFiles(dir, files) {
    if (!fs.existsSync(dir)) {
        return;
    }

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            collectSourceFiles(fullPath, files);
            continue;
        }

        if (!allowExtensions.has(path.extname(entry.name))) {
            continue;
        }

        if (ignoredSuffixes.some(suffix => entry.name.endsWith(suffix))) {
            continue;
        }

        files.push(fullPath);
    }
}

/**
 * Builds a file/line based issue object.
 * @param {ts.SourceFile} sourceFile
 * @param {ts.Node} node
 * @param {string} message
 * @returns {{file: string, line: number, message: string}}
 */
function createIssue(sourceFile, node, message) {
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    return {
        file: path.relative(rootDir, sourceFile.fileName).replace(/\\/g, "/"),
        line: line + 1,
        message
    };
}

/**
 * Formats the member name for diagnostics output.
 * @param {ts.TypeElement} member
 * @param {ts.SourceFile} sourceFile
 * @returns {string}
 */
function getMemberName(member, sourceFile) {
    if (ts.isIndexSignatureDeclaration(member)) {
        return "[indexSignature]";
    }

    if (member.name && ts.isIdentifier(member.name)) {
        return member.name.text;
    }

    return member.name ? member.name.getText(sourceFile) : "<unknown>";
}

/**
 * Validates interface-level and member-level JSDoc.
 * @param {ts.SourceFile} sourceFile
 * @returns {Array<{file: string, line: number, message: string}>}
 */
function validateSourceFile(sourceFile) {
    /** @type {Array<{file: string, line: number, message: string}>} */
    const issues = [];

    /**
     * @param {ts.Node} node
     */
    function visit(node) {
        if (ts.isInterfaceDeclaration(node)) {
            const interfaceName = node.name.text;
            if (!hasJSDoc(node)) {
                issues.push(createIssue(sourceFile, node, `Interface "${interfaceName}" is missing JSDoc.`));
            }

            for (const member of node.members) {
                const memberName = getMemberName(member, sourceFile);

                if (!hasJSDoc(member)) {
                    issues.push(createIssue(sourceFile, member, `Interface member "${interfaceName}.${memberName}" is missing JSDoc.`));
                    continue;
                }

                const summaryText = getSummaryText(member);
                if (!summaryText) {
                    issues.push(createIssue(sourceFile, member, `Interface member "${interfaceName}.${memberName}" is missing a summary line.`));
                } else if (!containsChinese(summaryText)) {
                    issues.push(createIssue(sourceFile, member, `Interface member "${interfaceName}.${memberName}" summary must contain Chinese text.`));
                }

                if (ts.isMethodSignature(member)) {
                    const documentedParams = new Set(getDocumentedParamNames(member, sourceFile));
                    for (const parameter of member.parameters) {
                        const paramName = parameter.name.getText(sourceFile);
                        if (!documentedParams.has(paramName)) {
                            issues.push(createIssue(sourceFile, member, `Interface method "${interfaceName}.${memberName}" is missing @param for "${paramName}".`));
                        }
                    }
                }

                if (needsReturnsTag(member, sourceFile) && !hasReturnsTag(member)) {
                    issues.push(createIssue(sourceFile, member, `Interface member "${interfaceName}.${memberName}" is missing @returns.`));
                }
            }

            const interfaceSummary = getSummaryText(node);
            if (!interfaceSummary) {
                issues.push(createIssue(sourceFile, node, `Interface "${interfaceName}" is missing a summary line.`));
            } else if (!containsChinese(interfaceSummary)) {
                issues.push(createIssue(sourceFile, node, `Interface "${interfaceName}" summary must contain Chinese text.`));
            }
        }

        ts.forEachChild(node, visit);
    }

    visit(sourceFile);
    return issues;
}

function main() {
    const files = [];
    for (const sourceDir of sourceDirs) {
        collectSourceFiles(sourceDir, files);
    }

    const issues = [];
    for (const filePath of files) {
        const content = fs.readFileSync(filePath, "utf8");
        const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true);
        issues.push(...validateSourceFile(sourceFile));
    }

    if (issues.length === 0) {
        console.log("Interface JSDoc check passed.");
        return;
    }

    for (const issue of issues) {
        console.error(`${issue.file}:${issue.line} ${issue.message}`);
    }

    process.exitCode = 1;
}

main();