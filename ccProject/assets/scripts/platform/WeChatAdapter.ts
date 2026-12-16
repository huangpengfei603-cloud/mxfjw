import { AdPlacement, CloudScorePayload, IPlatformAdapter, VibrateStrength } from './IPlatformAdapter';

export const WECHAT_AD_UNIT_IDS: { [key: string]: string } = {
    revive_timeout: '',
    revive_deadlock: '',
    unlock_buffer: '',
    prop_undo: '',
    prop_shuffle: '',
    prop_autopack: '',
    prop_addtime: '',
};

export class WeChatAdapter implements IPlatformAdapter {
    private devMockAd: boolean;
    private isDevTools: boolean = false;
    private mockAdHandler: ((placement: AdPlacement, cb: (ok: boolean) => void) => void) | null = null;

    constructor(devMockAd: boolean) {
        this.devMockAd = devMockAd;
        try {
            if (typeof wx !== 'undefined' && wx && wx.getSystemInfoSync) {
                const info = wx.getSystemInfoSync();
                this.isDevTools = info && info.platform === 'devtools';
            }
        } catch (e) {
            this.isDevTools = false;
        }
        this.initShareMenu();
    }

    private initShareMenu(): void {
        try {
            if (typeof wx === 'undefined' || !wx) return;
            if (wx.showShareMenu) {
                wx.showShareMenu({
                    withShareTicket: true,
                    menus: ['shareAppMessage', 'shareTimeline'],
                });
            }
            if (wx.onShareAppMessage) {
                wx.onShareAppMessage(function () {
                    return {
                        title: '爆仓啦！快来《喵星分拣屋》帮橘猫扫码整理包裹~',
                    };
                });
            }
            if (wx.onShareTimeline) {
                wx.onShareTimeline(function () {
                    return {
                        title: '《喵星分拣屋》超解压的包裹收纳三消小游戏！',
                    };
                });
            }
        } catch (e) {
            // Ignore unsupported base library versions
        }
    }

    public setMockAdHandler(handler: (placement: AdPlacement, cb: (ok: boolean) => void) => void): void {
        this.mockAdHandler = handler;
    }

    public getPlatformName(): string {
        return 'wechat';
    }

    public getSafeAreaTopPx(designHeight: number): number {
        try {
            if (typeof wx === 'undefined' || !wx) return 88;
            const info = wx.getSystemInfoSync();
            const scale = designHeight / Math.max(1, info.windowHeight);
            if (wx.getMenuButtonBoundingClientRect) {
                const rect = wx.getMenuButtonBoundingClientRect();
                if (rect && rect.bottom > 0) {
                    return Math.ceil(rect.bottom * scale) + 12;
                }
            }
            if (info.safeArea && info.safeArea.top > 0) {
                return Math.ceil(info.safeArea.top * scale) + 44;
            }
        } catch (e) {
            // Fallback safe margin
        }
        return 96;
    }

    public getSafeAreaBottomPx(designHeight: number): number {
        try {
            if (typeof wx === 'undefined' || !wx) return 24;
            const info = wx.getSystemInfoSync();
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
        // WeChat DevTools simulator shakes the entire viewport to fake vibration; only trigger on real devices.
        if (this.isDevTools) return;
        try {
            if (typeof wx !== 'undefined' && wx && wx.vibrateShort) {
                wx.vibrateShort({ type: strength });
            }
        } catch (e) {
            // Ignore unsupported devices
        }
    }

    public showRewardedVideoAd(placement: AdPlacement, onComplete: (rewarded: boolean) => void): void {
        const unitId = WECHAT_AD_UNIT_IDS[placement] || '';
        if (this.devMockAd || !unitId || typeof wx === 'undefined' || !wx || !wx.createRewardedVideoAd) {
            if (this.mockAdHandler) {
                this.mockAdHandler(placement, onComplete);
            } else {
                onComplete(true);
            }
            return;
        }

        try {
            const ad = wx.createRewardedVideoAd({ adUnitId: unitId });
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
            if (typeof wx !== 'undefined' && wx && wx.shareAppMessage) {
                wx.shareAppMessage({ title: title });
            }
        } catch (e) {
            // Ignore
        }
    }

    public uploadCloudScore(payload: CloudScorePayload): void {
        try {
            if (typeof wx !== 'undefined' && wx && wx.setUserCloudStorage) {
                wx.setUserCloudStorage({
                    KVDataList: [
                        { key: 'totalStars', value: '' + Math.max(0, Math.floor(payload.totalStars)) },
                        { key: 'maxLevel', value: '' + Math.max(1, Math.floor(payload.maxLevel)) },
                        { key: 'endlessWave', value: '' + Math.max(0, Math.floor(payload.endlessWave)) },
                        { key: 'endlessScore', value: '' + Math.max(0, Math.floor(payload.endlessScore)) },
                    ],
                });
            }
        } catch (e) {
            // Ignore cloud storage failures
        }
    }

    public postOpenDataMessage(msg: any): void {
        try {
            if (typeof wx !== 'undefined' && wx && wx.getOpenDataContext) {
                const ctx = wx.getOpenDataContext();
                if (ctx && ctx.postMessage) {
                    ctx.postMessage(msg);
                }
            }
        } catch (e) {
            // Ignore when subContext is not mounted
        }
    }

    public supportsFriendLeaderboard(): boolean {
        return typeof wx !== 'undefined' && !!wx && !!wx.getOpenDataContext;
    }

    public showToast(message: string): void {
        try {
            if (typeof wx !== 'undefined' && wx && wx.showToast) {
                wx.showToast({ title: message, icon: 'none', duration: 1500 });
            }
        } catch (e) {
            // Ignore
        }
    }

    public onHide(cb: () => void): void {
        if (typeof wx !== 'undefined' && wx && wx.onHide) {
            wx.onHide(cb);
        }
    }

    public onShow(cb: () => void): void {
        if (typeof wx !== 'undefined' && wx && wx.onShow) {
            wx.onShow(cb);
        }
    }
}
