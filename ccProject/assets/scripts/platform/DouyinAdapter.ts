import { AdPlacement, CloudScorePayload, IPlatformAdapter, VibrateStrength } from './IPlatformAdapter';

export const DOUYIN_AD_UNIT_IDS: { [key: string]: string } = {
    revive_timeout: '',
    revive_deadlock: '',
    unlock_buffer: '',
    prop_undo: '',
    prop_shuffle: '',
    prop_autopack: '',
    prop_addtime: '',
};

export class DouyinAdapter implements IPlatformAdapter {
    private devMockAd: boolean;
    private mockAdHandler: ((placement: AdPlacement, cb: (ok: boolean) => void) => void) | null = null;

    constructor(devMockAd: boolean) {
        this.devMockAd = devMockAd;
    }

    public setMockAdHandler(handler: (placement: AdPlacement, cb: (ok: boolean) => void) => void): void {
        this.mockAdHandler = handler;
    }

    public getPlatformName(): string {
        return 'douyin';
    }

    public getSafeAreaTopPx(designHeight: number): number {
        try {
            if (typeof tt === 'undefined' || !tt) return 88;
            const info = tt.getSystemInfoSync();
            const scale = designHeight / Math.max(1, info.windowHeight);
            if (tt.getMenuButtonBoundingClientRect) {
                const rect = tt.getMenuButtonBoundingClientRect();
                if (rect && rect.bottom > 0) {
                    return Math.ceil(rect.bottom * scale) + 12;
                }
            }
            if (info.statusBarHeight) {
                return Math.ceil(info.statusBarHeight * scale) + 52;
            }
        } catch (e) {
            // Fallback
        }
        return 96;
    }

    public getSafeAreaBottomPx(designHeight: number): number {
        try {
            if (typeof tt === 'undefined' || !tt) return 24;
            const info = tt.getSystemInfoSync();
            if (info.safeArea && info.windowHeight > info.safeArea.bottom) {
                const scale = designHeight / Math.max(1, info.windowHeight);
                return Math.ceil((info.windowHeight - info.safeArea.bottom) * scale);
            }
        } catch (e) {
            // Fallback
        }
        return 24;
    }

    public vibrateShort(strength: VibrateStrength): void {
        try {
            if (typeof tt !== 'undefined' && tt && tt.vibrateShort) {
                tt.vibrateShort({ type: strength });
            }
        } catch (e) {
            // Ignore
        }
    }

    public showRewardedVideoAd(placement: AdPlacement, onComplete: (rewarded: boolean) => void): void {
        const unitId = DOUYIN_AD_UNIT_IDS[placement] || '';
        if (this.devMockAd || !unitId || typeof tt === 'undefined' || !tt || !tt.createRewardedVideoAd) {
            if (this.mockAdHandler) {
                this.mockAdHandler(placement, onComplete);
            } else {
                onComplete(true);
            }
            return;
        }

        try {
            const ad = tt.createRewardedVideoAd({ adUnitId: unitId });
            let finished = false;
            const handleClose = function (res: { isEnded?: boolean } | undefined) {
                if (finished) return;
                finished = true;
                if (ad.offClose) ad.offClose(handleClose);
                const rewarded = !res || res.isEnded !== false;
                onComplete(rewarded);
            };
            const handleError = function () {
                if (finished) return;
                finished = true;
                if (ad.offError) ad.offError(handleError);
                onComplete(false);
            };
            ad.onClose(handleClose);
            ad.onError(handleError);
            ad.show().catch(function () {
                ad.load()
                    .then(function () {
                        return ad.show();
                    })
                    .catch(function () {
                        handleError();
                    });
            });
        } catch (e) {
            onComplete(false);
        }
    }

    public shareAppMessage(title: string): void {
        try {
            if (typeof tt !== 'undefined' && tt && tt.shareAppMessage) {
                tt.shareAppMessage({ title: title });
            }
        } catch (e) {
            // Ignore
        }
    }

    public uploadCloudScore(_payload: CloudScorePayload): void {
        // Optional Douyin cloud storage hook
    }

    public postOpenDataMessage(_msg: any): void {
        // Not used on Douyin
    }

    public supportsFriendLeaderboard(): boolean {
        return false;
    }

    public showToast(message: string): void {
        try {
            if (typeof tt !== 'undefined' && tt && tt.showToast) {
                tt.showToast({ title: message, icon: 'none', duration: 1500 });
            }
        } catch (e) {
            // Ignore
        }
    }

    public onHide(cb: () => void): void {
        if (typeof tt !== 'undefined' && tt && tt.onHide) {
            tt.onHide(cb);
        }
    }

    public onShow(cb: () => void): void {
        if (typeof tt !== 'undefined' && tt && tt.onShow) {
            tt.onShow(cb);
        }
    }
}
