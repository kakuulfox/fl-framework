#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

const RECOGNIZED_BASE_TYPES = new Set([
    "int",
    "integer",
    "long",
    "float",
    "double",
    "number",
    "bool",
    "boolean",
    "string",
    "str",
    "text",
    "json"
]);

function toPascalCase(raw) {
    return raw
        .replace(/[^a-zA-Z0-9]+/g, " ")
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join("");
}

/**
 * 解析 CSV / TSV 文本为二维字符串矩阵（完整支持双引号转义与单元格内逗号）。
 * @param {string} text 原始文本。
 * @param {string} delimiter 分隔符（`,` 或 `\t`）。
 * @returns {string[][]}
 */
function parseDelimitedGrid(text, delimiter) {
    const clean = text.replace(/^\uFEFF/, "");
    const rows = [];
    let currentRow = [];
    let currentCell = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        if (inQuotes) {
            if (ch === "\"") {
                if (clean[i + 1] === "\"") {
                    currentCell += "\"";
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                currentCell += ch;
            }
            continue;
        }

        if (ch === "\"") {
            inQuotes = true;
        } else if (ch === delimiter) {
            currentRow.push(currentCell.trim());
            currentCell = "";
        } else if (ch === "\r" || ch === "\n") {
            if (ch === "\r" && clean[i + 1] === "\n") {
                i++;
            }
            currentRow.push(currentCell.trim());
            currentCell = "";
            if (currentRow.some((c) => c.length > 0) && !currentRow[0].startsWith("#")) {
                rows.push(currentRow);
            }
            currentRow = [];
        } else {
            currentCell += ch;
        }
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c.length > 0) && !currentRow[0].startsWith("#")) {
            rows.push(currentRow);
        }
    }

    return rows;
}

function parseTypeSpec(rawSpec) {
    const trimmed = String(rawSpec || "").trim();
    if (!trimmed) {
        return null;
    }

    let rest = trimmed;
    let fkTarget = null;
    const fkMatch = /^(.*?)->([A-Za-z0-9_]+)(.*)$/.exec(rest);
    if (fkMatch) {
        rest = `${fkMatch[1]}${fkMatch[3] || ""}`;
        fkTarget = fkMatch[2];
    }

    const tokens = rest.split(/[:|@]/).map((t) => t.trim()).filter(Boolean);
    if (tokens.length === 0) {
        return null;
    }

    let rawType = tokens[0].toLowerCase();
    let isArray = false;
    if (rawType.endsWith("[]")) {
        isArray = true;
        rawType = rawType.slice(0, -2);
    }

    if (!RECOGNIZED_BASE_TYPES.has(rawType)) {
        return null;
    }

    const modifiers = new Set(tokens.slice(1).map((m) => m.toLowerCase()));
    let tsBaseType = "string";
    let scalarKind = "string";
    if (rawType === "int" || rawType === "integer" || rawType === "long") {
        tsBaseType = "number";
        scalarKind = "int";
    } else if (rawType === "float" || rawType === "double" || rawType === "number") {
        tsBaseType = "number";
        scalarKind = "float";
    } else if (rawType === "bool" || rawType === "boolean") {
        tsBaseType = "boolean";
        scalarKind = "bool";
    } else if (rawType === "json") {
        tsBaseType = "Record<string, unknown>";
        scalarKind = "json";
    }

    return {
        scalarKind,
        isArray,
        tsType: isArray ? `readonly ${tsBaseType}[]` : tsBaseType,
        isPrimaryKey: modifiers.has("pk") || modifiers.has("primary"),
        isUniqueIndex: modifiers.has("unique"),
        isGroupIndex: modifiers.has("group") || modifiers.has("index"),
        foreignKeyTarget: fkTarget
    };
}

function isLikelyTypeHeaderRow(row) {
    if (!row || row.length === 0) {
        return false;
    }
    let matched = 0;
    let nonEmpty = 0;
    for (const cell of row) {
        if (!cell) {
            continue;
        }
        nonEmpty++;
        if (parseTypeSpec(cell)) {
            matched++;
        }
    }
    return nonEmpty > 0 && matched === nonEmpty;
}

function inferFieldSpecFromSamples(fieldName, sampleValues) {
    const nonEmpty = sampleValues.filter((v) => v !== "" && v !== null && v !== undefined);
    if (nonEmpty.length === 0) {
        return {
            scalarKind: fieldName === "id" ? "int" : "string",
            isArray: false,
            tsType: fieldName === "id" ? "number" : "string",
            isPrimaryKey: fieldName === "id",
            isUniqueIndex: false,
            isGroupIndex: false,
            foreignKeyTarget: null
        };
    }

    const allNumbers = nonEmpty.every((v) => /^-?\d+(\.\d+)?$/.test(String(v)));
    if (allNumbers) {
        const hasDecimal = nonEmpty.some((v) => String(v).includes("."));
        return {
            scalarKind: hasDecimal ? "float" : "int",
            isArray: false,
            tsType: "number",
            isPrimaryKey: fieldName === "id",
            isUniqueIndex: false,
            isGroupIndex: false,
            foreignKeyTarget: null
        };
    }

    const allBools = nonEmpty.every((v) => /^(true|false)$/i.test(String(v)));
    if (allBools) {
        return {
            scalarKind: "bool",
            isArray: false,
            tsType: "boolean",
            isPrimaryKey: false,
            isUniqueIndex: false,
            isGroupIndex: false,
            foreignKeyTarget: null
        };
    }

    return {
        scalarKind: "string",
        isArray: false,
        tsType: "string",
        isPrimaryKey: fieldName === "id",
        isUniqueIndex: false,
        isGroupIndex: false,
        foreignKeyTarget: null
    };
}

function convertScalarCell(rawCell, scalarKind, locationLabel) {
    const trimmed = String(rawCell ?? "").trim();
    if (scalarKind === "int") {
        if (trimmed === "") {
            return 0;
        }
        const n = Number(trimmed);
        if (!Number.isInteger(n)) {
            throw new Error(`[gen-table] Invalid integer "${trimmed}" at ${locationLabel}.`);
        }
        return n;
    }
    if (scalarKind === "float") {
        if (trimmed === "") {
            return 0;
        }
        const n = Number(trimmed);
        if (!Number.isFinite(n)) {
            throw new Error(`[gen-table] Invalid number "${trimmed}" at ${locationLabel}.`);
        }
        return n;
    }
    if (scalarKind === "bool") {
        if (trimmed === "" || trimmed === "0" || /^false$/i.test(trimmed)) {
            return false;
        }
        if (trimmed === "1" || /^true$/i.test(trimmed)) {
            return true;
        }
        throw new Error(`[gen-table] Invalid boolean "${trimmed}" at ${locationLabel}.`);
    }
    if (scalarKind === "json") {
        if (!trimmed) {
            return {};
        }
        try {
            return JSON.parse(trimmed);
        } catch (err) {
            throw new Error(`[gen-table] Invalid JSON cell at ${locationLabel}: ${err.message}`);
        }
    }
    return trimmed;
}

function convertCellValue(rawCell, spec, locationLabel) {
    if (!spec.isArray) {
        return convertScalarCell(rawCell, spec.scalarKind, locationLabel);
    }
    const trimmed = String(rawCell ?? "").trim();
    if (!trimmed) {
        return [];
    }
    if (trimmed.startsWith("[")) {
        let parsed;
        try {
            parsed = JSON.parse(trimmed);
        } catch (err) {
            throw new Error(`[gen-table] Invalid JSON array "${trimmed}" at ${locationLabel}: ${err.message}`);
        }
        if (!Array.isArray(parsed)) {
            throw new Error(`[gen-table] Expected JSON array at ${locationLabel}.`);
        }
        return parsed.map((item, idx) => convertScalarCell(item, spec.scalarKind, `${locationLabel}[${idx}]`));
    }
    const parts = trimmed.split(/[|;]/).map((s) => s.trim()).filter((s) => s.length > 0);
    return parts.map((item, idx) => convertScalarCell(item, spec.scalarKind, `${locationLabel}[${idx}]`));
}

function parseDelimitedTableFile(tableName, filePath, delimiter) {
    const grid = parseDelimitedGrid(fs.readFileSync(filePath, "utf8"), delimiter);
    if (grid.length < 1) {
        throw new Error(`[gen-table] Empty table file: ${filePath}`);
    }

    const fieldNames = grid[0];
    const hasExplicitTypeRow = grid.length >= 2 && isLikelyTypeHeaderRow(grid[1]);
    let commentsRow = null;
    let dataStartIdx = 1;

    if (hasExplicitTypeRow) {
        // 若第 3 行首列无法按主键类型解析（如中文说明“主键ID”），则识别为注释行；若第 3 行本身就是合法数据则从第 3 行开始读数据
        const firstColSpec = parseTypeSpec(grid[1][0]);
        if (grid.length >= 3 && firstColSpec && (firstColSpec.scalarKind === "int" || firstColSpec.scalarKind === "float")) {
            const probe = Number(grid[2][0]);
            if (Number.isNaN(probe)) {
                commentsRow = grid[2];
                dataStartIdx = 3;
            } else {
                dataStartIdx = 2;
            }
        } else if (grid.length >= 3) {
            commentsRow = grid[2];
            dataStartIdx = 3;
        } else {
            dataStartIdx = 2;
        }
    }

    const fields = fieldNames.map((name, colIdx) => {
        if (!name) {
            return null;
        }
        const spec = hasExplicitTypeRow
            ? parseTypeSpec(grid[1][colIdx])
            : inferFieldSpecFromSamples(
                name,
                grid.slice(dataStartIdx).map((r) => r[colIdx] ?? "")
            );
        if (!spec) {
            throw new Error(`[gen-table] Invalid type definition for "${tableName}.${name}" in ${filePath}.`);
        }
        return {
            name,
            colIdx,
            comment: commentsRow?.[colIdx] || `${name} 字段`,
            ...spec
        };
    }).filter(Boolean);

    let pkField = fields.find((f) => f.isPrimaryKey) || fields.find((f) => f.name === "id") || fields[0];
    pkField = { ...pkField, isPrimaryKey: true };

    const rows = [];
    const seenPrimaryKeys = new Set();
    const seenUniqueMap = new Map();

    for (let r = dataStartIdx; r < grid.length; r++) {
        const rawRow = grid[r];
        const obj = {};
        for (const field of fields) {
            const cell = rawRow[field.colIdx] ?? "";
            obj[field.name] = convertCellValue(cell, field, `${tableName} row=${r + 1} col=${field.name}`);
        }

        const pkVal = obj[pkField.name];
        if (pkVal === "" || pkVal === null || pkVal === undefined) {
            throw new Error(`[gen-table] Empty primary key "${pkField.name}" at ${tableName} row=${r + 1}.`);
        }
        if (seenPrimaryKeys.has(pkVal)) {
            throw new Error(`[gen-table] Duplicate primary key "${pkVal}" in table "${tableName}" at row=${r + 1}.`);
        }
        seenPrimaryKeys.add(pkVal);

        for (const field of fields) {
            if (!field.isUniqueIndex) {
                continue;
            }
            let setForIdx = seenUniqueMap.get(field.name);
            if (!setForIdx) {
                setForIdx = new Set();
                seenUniqueMap.set(field.name, setForIdx);
            }
            const uVal = obj[field.name];
            if (uVal !== "" && uVal !== null && uVal !== undefined) {
                if (setForIdx.has(uVal)) {
                    throw new Error(
                        `[gen-table] Duplicate unique index "${field.name}" value "${uVal}" in "${tableName}" at row=${r + 1}.`
                    );
                }
                setForIdx.add(uVal);
            }
        }

        rows.push(obj);
    }

    return {
        tableName,
        pkField,
        fields,
        rows,
        primaryKeySet: seenPrimaryKeys
    };
}

function parseJsonTableFile(tableName, filePath) {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
    const rawRows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.rows) ? parsed.rows : null);
    if (!rawRows) {
        throw new Error(`[gen-table] JSON table "${filePath}" must be an array or { rows: [...] }.`);
    }

    const fieldSet = new Set();
    for (const row of rawRows) {
        if (row && typeof row === "object") {
            for (const k of Object.keys(row)) {
                fieldSet.add(k);
            }
        }
    }

    const fields = Array.from(fieldSet).map((name, colIdx) => {
        const sampleVals = rawRows.map((r) => r?.[name]).filter((v) => v !== undefined && v !== null);
        const firstVal = sampleVals[0];
        let tsType = "unknown";
        let scalarKind = "string";
        let isArray = false;

        if (Array.isArray(firstVal)) {
            isArray = true;
            const elem = firstVal[0];
            if (typeof elem === "number") {
                tsType = "readonly number[]";
                scalarKind = "float";
            } else if (typeof elem === "boolean") {
                tsType = "readonly boolean[]";
                scalarKind = "bool";
            } else {
                tsType = "readonly string[]";
                scalarKind = "string";
            }
        } else if (typeof firstVal === "number") {
            tsType = "number";
            scalarKind = "float";
        } else if (typeof firstVal === "boolean") {
            tsType = "boolean";
            scalarKind = "bool";
        } else if (typeof firstVal === "string" || firstVal === undefined) {
            tsType = "string";
            scalarKind = "string";
        } else {
            tsType = "Record<string, unknown>";
            scalarKind = "json";
        }

        return {
            name,
            colIdx,
            comment: `${name} 字段`,
            scalarKind,
            isArray,
            tsType,
            isPrimaryKey: name === "id",
            isUniqueIndex: false,
            isGroupIndex: false,
            foreignKeyTarget: null
        };
    });

    const pkField = fields.find((f) => f.isPrimaryKey) || fields[0] || {
        name: "id",
        tsType: "number",
        isPrimaryKey: true
    };

    const primaryKeySet = new Set();
    for (let i = 0; i < rawRows.length; i++) {
        const pk = rawRows[i]?.[pkField.name];
        if (primaryKeySet.has(pk)) {
            throw new Error(`[gen-table] Duplicate primary key "${pk}" in JSON table "${tableName}".`);
        }
        primaryKeySet.add(pk);
    }

    return {
        tableName,
        pkField,
        fields,
        rows: rawRows,
        primaryKeySet
    };
}

function validateOfflineForeignKeys(tablesByName) {
    for (const table of tablesByName.values()) {
        for (const field of table.fields) {
            if (!field.foreignKeyTarget) {
                continue;
            }
            const targetTable = tablesByName.get(field.foreignKeyTarget);
            if (!targetTable) {
                throw new Error(
                    `[gen-table] Foreign key "${table.tableName}.${field.name} -> ${field.foreignKeyTarget}" references missing table "${field.foreignKeyTarget}".`
                );
            }
            for (const row of table.rows) {
                const pk = row[table.pkField.name];
                const rawRef = row[field.name];
                const refs = Array.isArray(rawRef) ? rawRef : [rawRef];
                for (const refVal of refs) {
                    if (refVal === 0 || refVal === "" || refVal === null || refVal === undefined) {
                        continue;
                    }
                    if (!targetTable.primaryKeySet.has(refVal)) {
                        throw new Error(
                            `[gen-table] Broken foreign key in "${table.tableName}#${pk}.${field.name}": target "${field.foreignKeyTarget}" has no key "${refVal}".`
                        );
                    }
                }
            }
        }
    }
}

function renderTypeScriptDeclarations(tables, datatableImportPath) {
    const lines = [
        "/* eslint-disable */",
        "// Auto-generated by `fl-framework gen-table`. DO NOT EDIT MANUALLY.",
        `import type { DataTablePayload, DataTableSchema, IDataTable, IDataTableModule } from "${datatableImportPath}";`,
        ""
    ];

    for (const table of tables) {
        const rowInterfaceName = `${table.tableName}Row`;
        const schemaConstName = `${table.tableName}Schema`;
        const pkTsType = table.pkField.tsType === "number" ? "number" : "string";

        lines.push(`/**`);
        lines.push(` * \`${table.tableName}\` 配置表行数据结构。`);
        lines.push(` */`);
        lines.push(`export interface ${rowInterfaceName} {`);
        for (const field of table.fields) {
            lines.push(`    /** ${field.comment} */`);
            lines.push(`    readonly ${field.name}: ${field.tsType};`);
        }
        lines.push(`}`);
        lines.push("");

        const uniqueFields = table.fields.filter((f) => f.isUniqueIndex);
        const groupFields = table.fields.filter((f) => f.isGroupIndex);
        const fkFields = table.fields.filter((f) => Boolean(f.foreignKeyTarget));

        lines.push(`/**`);
        lines.push(` * \`${table.tableName}\` 配置表结构与索引定义。`);
        lines.push(` */`);
        lines.push(`export const ${schemaConstName}: DataTableSchema<${rowInterfaceName}, ${pkTsType}> = {`);
        lines.push(`    name: ${JSON.stringify(table.tableName)},`);
        lines.push(`    primaryKey: ${JSON.stringify(table.pkField.name)},`);

        if (uniqueFields.length > 0) {
            lines.push(`    uniqueIndexes: {`);
            for (const f of uniqueFields) {
                lines.push(`        by${toPascalCase(f.name)}: (row) => row.${f.name},`);
            }
            lines.push(`    },`);
        }

        if (groupFields.length > 0) {
            lines.push(`    groupIndexes: {`);
            for (const f of groupFields) {
                lines.push(`        by${toPascalCase(f.name)}: (row) => row.${f.name},`);
            }
            lines.push(`    },`);
        }

        if (fkFields.length > 0) {
            lines.push(`    foreignKeys: [`);
            for (const f of fkFields) {
                lines.push(
                    `        { name: ${JSON.stringify(f.name)}, targetTable: ${JSON.stringify(f.foreignKeyTarget)}, selector: (row) => row.${f.name} },`
                );
            }
            lines.push(`    ],`);
        }

        lines.push(`};`);
        lines.push("");
    }

    lines.push(`/**`);
    lines.push(` * 已生成配置表类型映射。`);
    lines.push(` */`);
    lines.push(`export interface GeneratedDataTableMap {`);
    for (const table of tables) {
        const pkTsType = table.pkField.tsType === "number" ? "number" : "string";
        lines.push(`    /** \`${table.tableName}\` 配置表实例。 */`);
        lines.push(`    readonly ${table.tableName}: IDataTable<${table.tableName}Row, ${pkTsType}>;`);
    }
    lines.push(`}`);
    lines.push("");

    lines.push(`/**`);
    lines.push(` * 批量向 \`DataTableModule\` 注册全部生成配置表的懒加载器。`);
    lines.push(` * @param module 配置表模块实例。`);
    lines.push(` * @param loadPayload 按表名读取 JSON 文本或对象的加载函数。`);
    lines.push(` */`);
    lines.push(`export function registerGeneratedDataTables(`);
    lines.push(`    module: IDataTableModule,`);
    lines.push(`    loadPayload: (tableName: keyof GeneratedDataTableMap) => DataTablePayload<Record<string, unknown>> | Promise<DataTablePayload<Record<string, unknown>>>`);
    lines.push(`): void {`);
    for (const table of tables) {
        lines.push(
            `    module.registerLoader(${table.tableName}Schema, () => loadPayload(${JSON.stringify(table.tableName)}) as DataTablePayload<${table.tableName}Row> | Promise<DataTablePayload<${table.tableName}Row>>);`
        );
    }
    lines.push(`}`);
    lines.push("");

    return lines.join("\n");
}

/**
 * 批量扫描配置表源目录（`.csv` / `.tsv` / `.json`），执行离线主键/唯一索引/外键预检，并产出运行时 JSON 数据包与强类型 `.ts` Schema 代码。
 * @param {object} options
 * @param {string} options.srcDir 源表目录。
 * @param {string} [options.outJsonDir] 输出编译后 `.json` 数据的目录。
 * @param {string} [options.outTsFile] 输出生成 TypeScript 类型与 Schema 的文件路径。
 * @param {string} [options.version="1.0.0"] 写入输出数据包的版本号。
 * @param {string} [options.datatableImportPath="fl-framework/datatable"] 生成 TS 文件使用的导入路径。
 */
function generateDataTablesFromDir(options) {
    if (!options?.srcDir) {
        throw new Error("Missing --src <tables-source-dir>.");
    }
    const srcDir = path.resolve(options.srcDir);
    if (!fs.existsSync(srcDir) || !fs.statSync(srcDir).isDirectory()) {
        throw new Error(`Tables source directory does not exist: ${srcDir}`);
    }

    const version = (options.version || "1.0.0").trim();
    const importPath = (options.datatableImportPath || "fl-framework/datatable").trim();

    const entries = fs.readdirSync(srcDir, { withFileTypes: true })
        .filter((e) => e.isFile() && /\.(csv|tsv|json)$/i.test(e.name))
        .sort((a, b) => a.name.localeCompare(b.name));

    if (entries.length === 0) {
        throw new Error(`No .csv, .tsv, or .json table files found in: ${srcDir}`);
    }

    const tablesByName = new Map();
    const orderedTables = [];

    for (const entry of entries) {
        const ext = path.extname(entry.name).toLowerCase();
        const baseName = path.basename(entry.name, ext);
        const tableName = toPascalCase(baseName);
        const fullPath = path.join(srcDir, entry.name);

        const parsed = ext === ".json"
            ? parseJsonTableFile(tableName, fullPath)
            : parseDelimitedTableFile(tableName, fullPath, ext === ".tsv" ? "\t" : ",");

        tablesByName.set(tableName, parsed);
        orderedTables.push(parsed);
    }

    validateOfflineForeignKeys(tablesByName);

    const writtenJsonFiles = [];
    if (options.outJsonDir) {
        const outJsonDir = path.resolve(options.outJsonDir);
        fs.mkdirSync(outJsonDir, { recursive: true });
        for (const table of orderedTables) {
            const outFile = path.join(outJsonDir, `${table.tableName}.json`);
            const envelope = {
                version,
                rows: table.rows
            };
            fs.writeFileSync(outFile, `${JSON.stringify(envelope, null, 2)}\n`, "utf8");
            writtenJsonFiles.push(outFile);
        }
    }

    let generatedTsCode = "";
    if (options.outTsFile) {
        const outTsFile = path.resolve(options.outTsFile);
        fs.mkdirSync(path.dirname(outTsFile), { recursive: true });
        generatedTsCode = renderTypeScriptDeclarations(orderedTables, importPath);
        fs.writeFileSync(outTsFile, generatedTsCode, "utf8");
    } else {
        generatedTsCode = renderTypeScriptDeclarations(orderedTables, importPath);
    }

    return {
        tableCount: orderedTables.length,
        tables: orderedTables.map((t) => ({ name: t.tableName, rows: t.rows.length })),
        writtenJsonFiles,
        generatedTsCode
    };
}

function parseGenTableArgs(argv) {
    const out = {
        srcDir: "",
        outJsonDir: "",
        outTsFile: "",
        version: "1.0.0",
        datatableImportPath: "fl-framework/datatable",
        help: false
    };

    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === "--help" || arg === "-h") {
            out.help = true;
        } else if (arg === "--src" || arg === "-s") {
            out.srcDir = argv[++i] || "";
        } else if (arg === "--out-json" || arg === "-j") {
            out.outJsonDir = argv[++i] || "";
        } else if (arg === "--out-ts" || arg === "-t") {
            out.outTsFile = argv[++i] || "";
        } else if (arg === "--version" || arg === "-v") {
            out.version = argv[++i] || "1.0.0";
        } else if (arg === "--import-path") {
            out.datatableImportPath = argv[++i] || "fl-framework/datatable";
        }
    }
    return out;
}

function printGenTableHelp() {
    console.log("Usage:");
    console.log("  fl-framework gen-table --src <csv-tsv-json-dir> [--out-json <json-out-dir>] [--out-ts <generated-tables.ts>] [--version 1.0.0]");
}

function runGenTableCli(argv) {
    const args = parseGenTableArgs(argv);
    if (args.help || !args.srcDir || (!args.outJsonDir && !args.outTsFile)) {
        printGenTableHelp();
        if (!args.help) {
            process.exitCode = 1;
        }
        return;
    }

    const result = generateDataTablesFromDir(args);
    const summary = result.tables.map((t) => `${t.name}(${t.rows})`).join(", ");
    console.log(`[fl-framework] Compiled ${result.tableCount} data table(s) [${summary}]`);
}

if (require.main === module) {
    try {
        runGenTableCli(process.argv.slice(2));
    } catch (error) {
        console.error(`[fl-framework] ${error.message}`);
        process.exitCode = 1;
    }
}

module.exports = {
    generateDataTablesFromDir,
    runGenTableCli
};
