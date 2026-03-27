import { FlFrameworkException } from "../../base/framework/core/fl-framework-exception";
import { ILocalizationSource } from "../i-localization-source";
import { LocalizationTextMap } from "../i-localization-module";
import { LanguageType } from "../language-type";

/**
 * 远程本地化数据源options接口。
 */
export interface RemoteLocalizationSourceOptions {
                            /**
     * url构建器。
     */
    urlBuilder: (language: LanguageType) => string;
                            /**
     * 转换函数。
     */
    transform?: (data: unknown, language: LanguageType) => LocalizationTextMap;
                            /**
     * 请求初始化参数。
     */
    requestInit?: RequestInit;
                            /**
     * 请求器。
     */
    fetcher?: typeof fetch;
}

export class RemoteLocalizationSource implements ILocalizationSource {
    private readonly _urlBuilder: (language: LanguageType) => string;
    private readonly _transform: (data: unknown, language: LanguageType) => LocalizationTextMap;
    private readonly _requestInit?: RequestInit;
    private readonly _fetcher: typeof fetch;

    constructor(options: RemoteLocalizationSourceOptions) {
        if (!options?.urlBuilder) {
            throw new FlFrameworkException("Localization remote urlBuilder is invalid.");
        }

        this._urlBuilder = options.urlBuilder;
        this._transform = options.transform ?? ((data) => data as LocalizationTextMap);
        this._requestInit = options.requestInit;
        this._fetcher = options.fetcher ?? this.resolveDefaultFetcher();
    }

    async loadTexts(language: LanguageType): Promise<LocalizationTextMap | null> {
        const url = this._urlBuilder(language);
        const response = await this._fetcher(url, this._requestInit);
        if (!response.ok) {
            throw new FlFrameworkException(`Localization request failed: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        const texts = this._transform(data, language) ?? null;
        if (texts != null && (typeof texts !== "object" || Array.isArray(texts))) {
            throw new FlFrameworkException("Localization remote texts are invalid.");
        }
        return texts;
    }

    private resolveDefaultFetcher(): typeof fetch {
        if (typeof fetch !== "function") {
            throw new FlFrameworkException("Localization fetcher is invalid.");
        }

        return fetch;
    }
}
