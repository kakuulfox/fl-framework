import { LanguageType } from "./language-type";

/**
 * 本地化存储器接口。
 * 用于保存和恢复用户选择的语言设置。
 */
export interface ILocalizationStorage {
    /**
     * 读取已保存的语言设置。
     * @returns 已保存的语言类型；不存在时返回 null。
     */
    loadLanguage(): Promise<LanguageType | null> | LanguageType | null;

    /**
     * 保存语言设置。
     * @param language 要保存的语言类型。
     * @returns 保存任务结果；允许同步或异步返回。
     */
    saveLanguage(language: LanguageType): Promise<void> | void;
}
