import { FLEventHandlerType } from "../base/data-struct/type";
import { LocalizationLanguageChangedEventArgs } from "./event-args/localization-language-changed-event-args";
import { ILocalizationHelper } from "./i-localization-helper";
import { ILocalizationSource } from "./i-localization-source";
import { ILocalizationStorage } from "./i-localization-storage";
import { LanguageType } from "./language-type";

/** 本地化文本映射表。 */
export type LocalizationTextMap = Record<string, string>;

/** 本地化格式化参数。 */
export type LocalizationFormatArgs = Array<string | number | boolean | null | undefined> | Record<string, unknown>;

/**
 * 本地化模块接口。
 * 负责语言切换、文本查询、文本加载、文本持久化以及格式化输出。
 */
export interface ILocalizationModule {
    /** 语言切换事件。 */
    languageChangedEvent: FLEventHandlerType<LocalizationLanguageChangedEventArgs>;

    /**
     * 当前生效的语言类型。
     * @returns 当前正在使用的语言类型枚举值。
     */
    get language(): LanguageType;

    /**
     * 当前配置的兜底语言类型。
     * @returns 当前兜底语言对应的语言类型枚举值。
     */
    get fallbackLanguage(): LanguageType;

    /**
     * 设置本地化辅助器。
     * @param helper 用于提供系统语言等宿主信息的辅助器实例。
     */
    setLocalizationHelper(helper: ILocalizationHelper): void;

    /**
     * 设置本地化数据源。
     * @param source 用于加载多语言文本的数据源实例。
     */
    setLocalizationSource(source: ILocalizationSource): void;

    /**
     * 设置本地化存储器。
     * @param storage 用于持久化语言设置的存储器实例。
     */
    setLocalizationStorage(storage: ILocalizationStorage): void;

    /**
     * 使用系统语言作为当前语言。
     * @param defaultLanguage 当系统语言不可用时使用的默认语言。
     * @returns 最终生效的语言类型。
     */
    useSystemLanguage(defaultLanguage?: LanguageType): LanguageType;

    /**
     * 设置当前语言。
     * @param language 目标语言类型。
     */
    setLanguage(language: LanguageType): void;

    /**
     * 设置兜底语言。
     * @param language 兜底语言类型。
     */
    setFallbackLanguage(language: LanguageType): void;

    /**
     * 判断指定语言下是否存在某条文本。
     * @param key 文本键。
     * @param language 目标语言类型，未传时使用当前语言。
     * @returns 是否存在对应文本。
     */
    hasText(key: string, language?: LanguageType): boolean;

    /**
     * 获取指定语言下的文本内容。
     * @param key 文本键。
     * @param language 目标语言类型，未传时使用当前语言。
     * @param defaultValue 未命中时返回的默认文本。
     * @returns 查询到的文本内容。
     */
    getText(key: string, language?: LanguageType, defaultValue?: string): string;

    /**
     * 获取并格式化指定文本。
     * @param key 文本键。
     * @param args 格式化参数，支持数组占位符和命名占位符。
     * @param language 目标语言类型，未传时使用当前语言。
     * @param defaultValue 未命中时返回的默认文本。
     * @returns 格式化后的文本内容。
     */
    format(key: string, args?: LocalizationFormatArgs, language?: LanguageType, defaultValue?: string): string;

    /**
     * 写入单条文本。
     * @param language 语言类型。
     * @param key 文本键。
     * @param value 文本值。
     */
    setText(language: LanguageType, key: string, value: string): void;

    /**
     * 批量写入文本表。
     * @param language 语言类型。
     * @param texts 文本映射表。
     * @param replace 是否整体替换该语言现有文本。
     */
    addTexts(language: LanguageType, texts: LocalizationTextMap, replace?: boolean): void;

    /**
     * 删除指定文本。
     * @param language 语言类型。
     * @param key 文本键。
     * @returns 是否删除成功。
     */
    removeText(language: LanguageType, key: string): boolean;

    /**
     * 清空文本数据。
     * @param language 指定时只清空该语言文本，未传时清空全部文本。
     */
    clearTexts(language?: LanguageType): void;

    /**
     * 异步加载指定语言的文本。
     * @param language 目标语言类型，未传时使用当前语言。
     * @param replace 是否替换已存在文本。
     * @returns 加载得到的文本映射表。
     */
    loadTextsAsync(language?: LanguageType, replace?: boolean): Promise<LocalizationTextMap>;

    /**
     * 重新加载当前语言的文本。
     * @param replace 是否替换已存在文本。
     * @returns 重新加载后的文本映射表。
     */
    reloadCurrentLanguageTextsAsync(replace?: boolean): Promise<LocalizationTextMap>;

    /**
     * 从持久化存储恢复语言设置。
     * @param defaultLanguage 当存储中没有语言信息时使用的默认语言。
     * @returns 恢复后的语言类型。
     */
    restoreLanguageAsync(defaultLanguage?: LanguageType): Promise<LanguageType>;

    /**
     * 持久化当前语言设置。
     * @returns 持久化任务结果。
     */
    persistLanguageAsync(): Promise<void>;
}
