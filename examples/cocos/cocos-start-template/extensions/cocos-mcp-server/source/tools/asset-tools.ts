import { ToolDefinition, ToolExecutor, ToolResponse } from '../types';

export class AssetTools implements ToolExecutor {
    getTools(): ToolDefinition[] {
        return [
            {
                name: 'manage',
                description: 'Asset management compatibility - import/delete/refresh assets, save metadata, generate URLs',
                inputSchema: {
                    type: 'object',
                    properties: {
                        action: {
                            type: 'string',
                            enum: ['import', 'delete', 'refresh', 'saveMeta', 'generateUrl'],
                            description: 'Operation type'
                        },
                        sourcePath: {
                            type: 'string',
                            description: 'Source file path for import'
                        },
                        targetPath: {
                            type: 'string',
                            description: 'Target asset URL for import'
                        },
                        assetUuid: {
                            type: 'string',
                            description: 'Asset UUID'
                        },
                        assetPath: {
                            type: 'string',
                            description: 'Asset URL/path'
                        }
                    },
                    required: ['action']
                }
            }
        ];
    }

    async execute(toolName: string, args: any): Promise<ToolResponse> {
        if (toolName !== 'manage') {
            throw new Error(`Unknown tool: ${toolName}`);
        }

        switch (args.action) {
            case 'import':
                return await this.importAsset(args.sourcePath, args.targetPath);
            case 'delete':
                return await this.deleteAsset(args.assetUuid || args.assetPath);
            case 'refresh':
                return await this.refreshAsset(args.assetUuid || args.assetPath);
            case 'saveMeta':
                return await this.saveMeta(args.assetUuid || args.assetPath, args.content);
            case 'generateUrl':
                return await this.generateUrl(args.assetUuid || args.assetPath);
            default:
                return { success: false, error: `Unknown action: ${args.action}` };
        }
    }

    private async importAsset(sourcePath?: string, targetPath?: string): Promise<ToolResponse> {
        if (!sourcePath || !targetPath) {
            return { success: false, error: 'sourcePath and targetPath are required' };
        }

        const result = await Editor.Message.request('asset-db', 'import-asset', sourcePath, targetPath);
        return {
            success: this.isSuccessfulEditorResult(result),
            data: result,
            message: 'Asset imported'
        };
    }

    private async deleteAsset(identifier?: string): Promise<ToolResponse> {
        if (!identifier) {
            return { success: false, error: 'assetUuid or assetPath is required' };
        }

        const result = await Editor.Message.request('asset-db', 'delete-asset', identifier);
        return {
            success: this.isSuccessfulEditorResult(result),
            data: result,
            message: 'Asset deleted'
        };
    }

    private async refreshAsset(identifier?: string): Promise<ToolResponse> {
        const assetInfo = await this.queryAssetInfo(identifier);
        const identifiers = this.getAssetIdentifiers(assetInfo, identifier);
        const attempts: Array<{ action: string; args: any[] }> = [];

        for (const assetIdentifier of identifiers) {
            attempts.push({ action: 'refresh-asset', args: [assetIdentifier] });
        }

        for (const assetIdentifier of identifiers) {
            attempts.push({ action: 'reimport-asset', args: [assetIdentifier] });
        }

        attempts.push({ action: 'refresh', args: [] });

        const failures: string[] = [];
        for (const attempt of attempts) {
            try {
                const result = await Editor.Message.request('asset-db', attempt.action, ...attempt.args);
                if (this.isSuccessfulEditorResult(result)) {
                    return {
                        success: true,
                        data: {
                            requestedIdentifier: identifier,
                            resolvedUuid: assetInfo?.uuid,
                            resolvedUrl: assetInfo?.url || assetInfo?.source,
                            messageName: attempt.action,
                            result
                        },
                        message: attempt.action === 'refresh' ? 'Asset database refreshed' : 'Asset refreshed'
                    };
                }
                failures.push(`${attempt.action}(${attempt.args.join(', ')}) -> ${String(result)}`);
            } catch (error: any) {
                failures.push(`${attempt.action}(${attempt.args.join(', ')}) -> ${error?.message || error}`);
            }
        }

        return {
            success: false,
            error: `Asset refresh failed: ${failures.join('; ')}`
        };
    }

    private async saveMeta(identifier?: string, content?: string): Promise<ToolResponse> {
        if (!identifier) {
            return { success: false, error: 'assetUuid or assetPath is required' };
        }

        const result = content === undefined
            ? await (Editor.Message.request as any)('asset-db', 'save-asset-meta', identifier)
            : await Editor.Message.request('asset-db', 'save-asset-meta', identifier, content);
        return {
            success: this.isSuccessfulEditorResult(result),
            data: result,
            message: 'Asset meta saved'
        };
    }

    private async generateUrl(identifier?: string): Promise<ToolResponse> {
        if (!identifier) {
            return { success: false, error: 'assetUuid or assetPath is required' };
        }

        const result = await Editor.Message.request('asset-db', 'generate-available-url', identifier);
        return {
            success: true,
            data: {
                assetUuid: identifier,
                url: result
            }
        };
    }

    private async queryAssetInfo(identifier?: string): Promise<any | null> {
        if (!identifier) {
            return null;
        }

        try {
            return await Editor.Message.request('asset-db', 'query-asset-info', identifier);
        } catch {
            return null;
        }
    }

    private getAssetIdentifiers(assetInfo: any | null, fallbackIdentifier?: string): string[] {
        const identifiers: string[] = [];
        const push = (value?: string) => {
            if (value && !identifiers.includes(value)) {
                identifiers.push(value);
            }
        };

        if (assetInfo) {
            push(assetInfo.uuid);
            push(assetInfo.url);
            push(assetInfo.source);
            push(assetInfo.path);
        }
        push(fallbackIdentifier);
        return identifiers;
    }

    private isSuccessfulEditorResult(result: any): boolean {
        return result !== false && result !== null;
    }
}
