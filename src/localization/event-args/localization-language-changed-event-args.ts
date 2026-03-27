import { ReferencePool } from "../../base/reference-pool/reference-pool";
import { FlFrameworkEventArgs } from "../../base/framework/core/fl-framework-event-args";
import { LanguageType } from "../language-type";

export class LocalizationLanguageChangedEventArgs extends FlFrameworkEventArgs {
    private _previousLanguage: LanguageType = LanguageType.Unspecified;
    private _currentLanguage: LanguageType = LanguageType.Unspecified;

    get previousLanguage(): LanguageType {
        return this._previousLanguage;
    }

    get currentLanguage(): LanguageType {
        return this._currentLanguage;
    }

    static create(previousLanguage: LanguageType, currentLanguage: LanguageType): LocalizationLanguageChangedEventArgs {
        const eventArgs = ReferencePool.acquire(LocalizationLanguageChangedEventArgs);
        eventArgs._previousLanguage = previousLanguage;
        eventArgs._currentLanguage = currentLanguage;
        return eventArgs;
    }

    clear(): void {
        this._previousLanguage = LanguageType.Unspecified;
        this._currentLanguage = LanguageType.Unspecified;
    }
}
