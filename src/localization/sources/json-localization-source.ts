import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { ILocalizationSource } from "../i-localization-source";
import { LocalizationTextMap } from "../i-localization-module";
import { LanguageType } from "../language-type";

export type LocalizationJsonRegistry = Record<string, LocalizationTextMap>;

/**
 * JSON本地化数据源options接口。
 */
export interface JsonLocalizationSourceOptions {
                            /**
     * languagekey解析器。
     */
    languageKeyResolver?: (language: LanguageType) => string;
}

export class JsonLocalizationSource implements ILocalizationSource {
    private readonly _registry: LocalizationJsonRegistry;
    private readonly _languageKeyResolver: (language: LanguageType) => string;

    constructor(registry: LocalizationJsonRegistry, options?: JsonLocalizationSourceOptions) {
        if (!registry) {
            throw new FlFrameworkException("Localization json registry is invalid.");
        }

        this._registry = registry;
        this._languageKeyResolver = options?.languageKeyResolver ?? ((language) => String(language));
    }

    loadTexts(language: LanguageType): LocalizationTextMap | null {
        const languageKey = this._languageKeyResolver(language);
        const texts = this._registry[languageKey] ?? null;
        if (texts != null && (typeof texts !== "object" || Array.isArray(texts))) {
            throw new FlFrameworkException("Localization json texts are invalid.");
        }
        return texts;
    }
}
