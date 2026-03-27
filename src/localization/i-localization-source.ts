import { LocalizationTextMap } from "./i-localization-module";
import { LanguageType } from "./language-type";

/**
 * 本地化数据源接口。
 * 用于从文件、远端接口或其它来源加载多语言文本。
 */
export interface ILocalizationSource {
    /**
     * 加载指定语言的文本映射表。
     * @param language 目标语言类型。
     * @returns 文本映射表；允许同步或异步返回。
     */
    loadTexts(language: LanguageType): Promise<LocalizationTextMap | null> | LocalizationTextMap | null;
}
