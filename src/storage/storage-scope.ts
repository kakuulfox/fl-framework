/**
 * 存储层级类型。
 */
export enum StorageScopeType {
    /** 全局级，适合设备设置、画质、音量等不绑定账号的数据。 */
    Global = "global",

    /** 账号级，适合登录令牌、账号偏好、服务器列表等数据。 */
    Account = "account",

    /** 角色级，适合角色设置、存档快照、玩法进度等数据。 */
    Character = "character",

    /** 会话级，适合一次运行或一次登录周期内的临时数据。 */
    Session = "session",

    /** 自定义级，适合项目侧扩展分区。 */
    Custom = "custom"
}

/**
 * 存储层级上下文。
 */
export interface StorageScopeContext {
    /** 存储层级。未传时使用全局级。 */
    scope?: StorageScopeType | string;

    /** 命名空间。未传时使用模块默认命名空间。 */
    namespace?: string;

    /** 账号编号。账号级和角色级常用。 */
    accountId?: string | number;

    /** 角色编号。角色级常用。 */
    characterId?: string | number;

    /** 兼容网游常用命名的角色编号别名。 */
    roleId?: string | number;

    /** 会话编号。会话级常用。 */
    sessionId?: string | number;

    /** 自定义层级分段。会追加到框架生成的层级路径之后。 */
    segments?: Array<string | number>;
}

/**
 * 存储层级输入，可以是完整上下文、层级枚举或自定义层级字符串。
 */
export type StorageScopeInput = StorageScopeContext | StorageScopeType | string;

/**
 * 存储层级便捷工厂参数。
 */
export type StorageScopeOptions = Omit<StorageScopeContext, "scope">;

/**
 * 存储层级便捷工厂。
 */
export const StorageScopes = Object.freeze({
    /**
     * 创建全局级上下文。
     *
     * @param options 附加层级参数。
     * @returns 全局级上下文。
     */
    global(options: StorageScopeOptions = {}): StorageScopeContext {
        return { ...options, scope: StorageScopeType.Global };
    },

    /**
     * 创建账号级上下文。
     *
     * @param accountId 账号编号。
     * @param options 附加层级参数。
     * @returns 账号级上下文。
     */
    account(accountId: string | number, options: Omit<StorageScopeOptions, "accountId"> = {}): StorageScopeContext {
        return { ...options, scope: StorageScopeType.Account, accountId };
    },

    /**
     * 创建角色级上下文。
     *
     * @param accountId 账号编号。
     * @param characterId 角色编号。
     * @param options 附加层级参数。
     * @returns 角色级上下文。
     */
    character(accountId: string | number, characterId: string | number, options: Omit<StorageScopeOptions, "accountId" | "characterId" | "roleId"> = {}): StorageScopeContext {
        return { ...options, scope: StorageScopeType.Character, accountId, characterId };
    },

    /**
     * 创建角色级上下文，使用 roleId 命名。
     *
     * @param accountId 账号编号。
     * @param roleId 角色编号。
     * @param options 附加层级参数。
     * @returns 角色级上下文。
     */
    role(accountId: string | number, roleId: string | number, options: Omit<StorageScopeOptions, "accountId" | "characterId" | "roleId"> = {}): StorageScopeContext {
        return { ...options, scope: StorageScopeType.Character, accountId, roleId };
    },

    /**
     * 创建会话级上下文。
     *
     * @param sessionId 会话编号。
     * @param options 附加层级参数。
     * @returns 会话级上下文。
     */
    session(sessionId: string | number, options: Omit<StorageScopeOptions, "sessionId"> = {}): StorageScopeContext {
        return { ...options, scope: StorageScopeType.Session, sessionId };
    },

    /**
     * 创建自定义层级上下文。
     *
     * @param segments 自定义层级分段。
     * @param options 附加层级参数。
     * @returns 自定义层级上下文。
     */
    custom(segments: Array<string | number> = [], options: Omit<StorageScopeOptions, "segments"> = {}): StorageScopeContext {
        return { ...options, scope: StorageScopeType.Custom, segments };
    },

    /**
     * 创建命名层级上下文。
     *
     * @param scope 自定义层级名称。
     * @param options 附加层级参数。
     * @returns 命名层级上下文。
     */
    named(scope: string, options: StorageScopeOptions = {}): StorageScopeContext {
        return { ...options, scope };
    }
});

/**
 * 已解析的存储键。
 */
export interface ResolvedStorageKey {
    /** 完整后端键。 */
    fullKey: string;

    /** 当前命名空间。 */
    namespace: string;

    /** 层级路径前缀。 */
    scopePrefix: string;

    /** 业务原始键。 */
    sourceKey: string;

    /** 解析后的层级分段。 */
    scopeParts: string[];
}
