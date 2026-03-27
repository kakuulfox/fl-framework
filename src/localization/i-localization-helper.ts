import { LanguageType } from "./language-type";

/**
 * 本地化辅助器接口。
 * 用于提供宿主环境中的系统语言等基础信息。
 */
export interface ILocalizationHelper {
    /**
     * 当前宿主环境识别出的系统语言类型。
     * @returns 系统语言对应的语言类型枚举值。
     */
    get systemLanguageType(): LanguageType;
}
