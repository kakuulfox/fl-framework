import { FCEventHandler, FLEventHandler, FLEventHandlerType } from "../base/data-struct/type";
import { ReferencePool } from "../base/reference-pool/reference-pool";
import { FLFrameworkModule } from "../base/framework/fl-framework-module";
import { FlFrameworkException } from "../base/framework/core/fl-framework-exception";
import { ILocalizationHelper } from "./i-localization-helper";
import { ILocalizationModule, LocalizationFormatArgs, LocalizationTextMap } from "./i-localization-module";
import { LocalizationLanguageChangedEventArgs } from "./event-args/localization-language-changed-event-args";
import { ILocalizationSource } from "./i-localization-source";
import { ILocalizationStorage } from "./i-localization-storage";
import { LanguageType } from "./language-type";

const VALID_LANGUAGE_VALUES: ReadonlySet<number> = /*#__PURE__*/ new Set(
    Object.values(LanguageType).filter((value): value is number => typeof value === "number")
);

const POSITIONAL_PLACEHOLDER_RE = /\{(\d+)\}/g;
const NAMED_PLACEHOLDER_RE = /\{([a-zA-Z0-9_]+)\}/g;

export class LocalizationModule extends FLFrameworkModule implements ILocalizationModule {
    private readonly _textMap: Map<LanguageType, Map<string, string>> = new Map();
    private readonly _languageChangedEventHandler: FCEventHandler<LocalizationLanguageChangedEventArgs> = new FCEventHandler();
    private _helper: ILocalizationHelper | null = null;
    private _source: ILocalizationSource | null = null;
    private _storage: ILocalizationStorage | null = null;
    private _language: LanguageType = LanguageType.Unspecified;
    private _fallbackLanguage: LanguageType = LanguageType.English;
    private _lifecycleEpoch = 0;

    languageChangedEvent: FLEventHandlerType<LocalizationLanguageChangedEventArgs> = {
        add: (value: FLEventHandler<LocalizationLanguageChangedEventArgs>) => {
            return this._languageChangedEventHandler.subscribe(value);
        },
        remove: (value: FLEventHandler<LocalizationLanguageChangedEventArgs>) => {
            this._languageChangedEventHandler.unsubscribe(value);
        }
    };

    get language(): LanguageType {
        return this._language;
    }

    get fallbackLanguage(): LanguageType {
        return this._fallbackLanguage;
    }

    public override get needsUpdate(): boolean {
        return false;
    }

    public override update(elapseSeconds: number, realElapseSec: number): void {
    }

    public override destroy(): void {
        this._lifecycleEpoch++;
        this._textMap.clear();
        this._languageChangedEventHandler.clear();
        this._helper = null;
        this._source = null;
        this._storage = null;
        this._language = LanguageType.Unspecified;
        this._fallbackLanguage = LanguageType.English;
    }

    setLocalizationHelper(helper: ILocalizationHelper): void {
        this._helper = helper;
        if (this._language === LanguageType.Unspecified) {
            this.useSystemLanguage(this._fallbackLanguage);
        }
    }

    setLocalizationSource(source: ILocalizationSource): void {
        this._source = source;
    }

    setLocalizationStorage(storage: ILocalizationStorage): void {
        this._storage = storage;
    }

    useSystemLanguage(defaultLanguage?: LanguageType): LanguageType {
        const previousLanguage = this._language;
        const systemLanguage = this._helper?.systemLanguageType ?? LanguageType.Unspecified;
        if (systemLanguage !== LanguageType.Unspecified) {
            this._language = systemLanguage;
        } else if (defaultLanguage !== undefined) {
            this._language = defaultLanguage;
        } else if (this._language === LanguageType.Unspecified) {
            this._language = this._fallbackLanguage;
        }
        this.emitLanguageChanged(previousLanguage, this._language);
        return this._language;
    }

    setLanguage(language: LanguageType): void {
        if (language === LanguageType.Unspecified) {
            this.useSystemLanguage(this._fallbackLanguage);
            return;
        }
        this.ensureLanguage(language);

        const previousLanguage = this._language;
        this._language = language;
        this.emitLanguageChanged(previousLanguage, this._language);
    }

    setFallbackLanguage(language: LanguageType): void {
        this.ensureLanguage(language);
        const previousLanguage = this._language;
        this._fallbackLanguage = language;
        if (this._language === LanguageType.Unspecified) {
            this._language = language;
        }
        this.emitLanguageChanged(previousLanguage, this._language);
    }

    hasText(key: string, language?: LanguageType): boolean {
        this.ensureKey(key);
        const resolvedLanguage = this.resolveLanguage(language);
        return this.findText(key, resolvedLanguage) != null;
    }

    getText(key: string, language?: LanguageType, defaultValue?: string): string {
        this.ensureKey(key);
        const resolvedLanguage = this.resolveLanguage(language);
        const text = this.findText(key, resolvedLanguage);
        if (text != null) {
            return text;
        }
        return defaultValue ?? key;
    }

    format(key: string, args?: LocalizationFormatArgs, language?: LanguageType, defaultValue?: string): string {
        const text = this.getText(key, language, defaultValue);
        return this.formatText(text, args);
    }

    setText(language: LanguageType, key: string, value: string): void {
        this.ensureLanguage(language);
        this.ensureKey(key);
        this.getOrCreateTextMap(language).set(key, value ?? "");
    }

    addTexts(language: LanguageType, texts: LocalizationTextMap, replace = false): void {
        this.ensureLanguage(language);
        if (!texts) {
            throw new FlFrameworkException("Localization texts are invalid.");
        }

        const textMap = replace ? new Map<string, string>() : this.getOrCreateTextMap(language);
        for (const [key, value] of Object.entries(texts)) {
            if (!key) {
                continue;
            }
            textMap.set(key, value ?? "");
        }

        if (replace) {
            this._textMap.set(language, textMap);
        }
    }

    removeText(language: LanguageType, key: string): boolean {
        this.ensureLanguage(language);
        this.ensureKey(key);
        return this._textMap.get(language)?.delete(key) ?? false;
    }

    clearTexts(language?: LanguageType): void {
        if (language === undefined) {
            this._textMap.clear();
            return;
        }
        this.ensureLanguage(language);
        this._textMap.delete(language);
    }

    async loadTextsAsync(language?: LanguageType, replace = false): Promise<LocalizationTextMap> {
        if (!this._source) {
            throw new FlFrameworkException("Localization source is invalid.");
        }

        const epoch = this._lifecycleEpoch;
        const resolvedLanguage = this.resolveLanguage(language);
        const texts = await Promise.resolve(this._source.loadTexts(resolvedLanguage));
        if (texts != null && !this.isLocalizationTextMap(texts)) {
            throw new FlFrameworkException("Localization texts must be a plain object map.");
        }

        const normalizedTexts = texts ?? {};
        if (epoch === this._lifecycleEpoch) {
            this.addTexts(resolvedLanguage, normalizedTexts, replace);
        }
        return normalizedTexts;
    }

    reloadCurrentLanguageTextsAsync(replace = true): Promise<LocalizationTextMap> {
        return this.loadTextsAsync(this._language, replace);
    }

    async restoreLanguageAsync(defaultLanguage?: LanguageType): Promise<LanguageType> {
        const epoch = this._lifecycleEpoch;
        const storedLanguage = await Promise.resolve(this._storage?.loadLanguage() ?? null);
        if (epoch !== this._lifecycleEpoch) {
            return this._language;
        }
        if (storedLanguage != null && this.isLanguageValue(storedLanguage) && storedLanguage !== LanguageType.Unspecified) {
            this.setLanguage(storedLanguage);
            return this._language;
        }

        this.useSystemLanguage(defaultLanguage ?? this._fallbackLanguage);
        return this._language;
    }

    async persistLanguageAsync(): Promise<void> {
        if (!this._storage || this._language === LanguageType.Unspecified) {
            return;
        }

        await Promise.resolve(this._storage.saveLanguage(this._language));
    }

    private resolveLanguage(language?: LanguageType): LanguageType {
        if (language !== undefined && language !== LanguageType.Unspecified) {
            return language;
        }
        if (this._language !== LanguageType.Unspecified) {
            return this._language;
        }
        return this.useSystemLanguage(this._fallbackLanguage);
    }

    private findText(key: string, language: LanguageType): string | null {
        const currentText = this._textMap.get(language)?.get(key);
        if (currentText != null) {
            return currentText;
        }

        if (language !== this._fallbackLanguage) {
            const fallbackText = this._textMap.get(this._fallbackLanguage)?.get(key);
            if (fallbackText != null) {
                return fallbackText;
            }
        }

        return null;
    }

    private getOrCreateTextMap(language: LanguageType): Map<string, string> {
        let textMap = this._textMap.get(language);
        if (!textMap) {
            textMap = new Map<string, string>();
            this._textMap.set(language, textMap);
        }
        return textMap;
    }

    private formatText(text: string, args?: LocalizationFormatArgs): string {
        if (!args || text.indexOf("{") === -1) {
            return text;
        }

        if (Array.isArray(args)) {
            return text.replace(POSITIONAL_PLACEHOLDER_RE, (match, index) => {
                const argIndex = Number(index);
                return argIndex < args.length ? String(args[argIndex] ?? "") : match;
            });
        }

        return text.replace(NAMED_PLACEHOLDER_RE, (match, key) => {
            return Object.prototype.hasOwnProperty.call(args, key) ? String(args[key] ?? "") : match;
        });
    }

    private ensureLanguage(language: LanguageType): void {
        if (!this.isLanguageValue(language) || language === LanguageType.Unspecified) {
            throw new FlFrameworkException("Language type is invalid.");
        }
    }

    private ensureKey(key: string): void {
        if (!key) {
            throw new FlFrameworkException("Localization key is invalid.");
        }
    }

    private emitLanguageChanged(previousLanguage: LanguageType, currentLanguage: LanguageType): void {
        if (previousLanguage === currentLanguage || this._languageChangedEventHandler.isEmpty) {
            return;
        }

        const eventArgs = LocalizationLanguageChangedEventArgs.create(previousLanguage, currentLanguage);
        this._languageChangedEventHandler.fire(this, eventArgs);
        ReferencePool.release(eventArgs);
    }

    private isLanguageValue(language: LanguageType): boolean {
        return VALID_LANGUAGE_VALUES.has(language);
    }

    private isLocalizationTextMap(texts: LocalizationTextMap): boolean {
        if (typeof texts !== "object" || texts == null || Array.isArray(texts)) {
            return false;
        }

        for (const key in texts) {
            if (Object.prototype.hasOwnProperty.call(texts, key)) {
                const value = texts[key];
                if (value != null && typeof value !== "string") {
                    return false;
                }
            }
        }
        return true;
    }
}
