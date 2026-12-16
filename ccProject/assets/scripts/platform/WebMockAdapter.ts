import { AdPlacement, CloudScorePayload, IPlatformAdapter, VibrateStrength } from './IPlatformAdapter';

export class WebMockAdapter implements IPlatformAdapter {
    private mockAdHandler: ((placement: AdPlacement, cb: (ok: boolean) => void) => void) | null = null;
    private toastHandler: ((msg: string) => void) | null = null;

    public setMockAdHandler(handler: (placement: AdPlacement, cb: (ok: boolean) => void) => void): void {
        this.mockAdHandler = handler;
    }

    public setToastHandler(handler: (msg: string) => void): void {
        this.toastHandler = handler;
    }

    public getPlatformName(): string {
        return 'web';
    }

    public getSafeAreaTopPx(_designHeight: number): number {
        return 28;
    }

    public getSafeAreaBottomPx(_designHeight: number): number {
        return 20;
    }

    public vibrateShort(_strength: VibrateStrength): void {
        // Optional H5 vibration
        if (typeof navigator !== 'undefined' && navigator && (navigator as any).vibrate) {
            try {
                (navigator as any).vibrate(15);
            } catch (e) {
                // Ignore
            }
        }
    }

    public showRewardedVideoAd(placement: AdPlacement, onComplete: (rewarded: boolean) => void): void {
        if (this.mockAdHandler) {
            this.mockAdHandler(placement, onComplete);
        } else {
            onComplete(true);
        }
    }

    public shareAppMessage(title: string): void {
        this.showToast('战绩分享已就绪（微信内将拉起好友转发）');
        cc.log('[Share]', title);
    }

    public uploadCloudScore(_payload: CloudScorePayload): void {
        // No-op on Web preview
    }

    public postOpenDataMessage(_msg: any): void {
        // No-op on Web preview
    }

    public supportsFriendLeaderboard(): boolean {
        return false;
    }

    public showToast(message: string): void {
        if (this.toastHandler) {
            this.toastHandler(message);
        } else {
            cc.log('[Toast]', message);
        }
    }

    public onHide(cb: () => void): void {
        cc.game.on(cc.game.EVENT_HIDE, cb);
    }

    public onShow(cb: () => void): void {
        cc.game.on(cc.game.EVENT_SHOW, cb);
    }
}
