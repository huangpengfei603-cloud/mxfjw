import { DouyinAdapter } from './DouyinAdapter';
import { AdPlacement, CloudScorePayload, IPlatformAdapter, VibrateStrength } from './IPlatformAdapter';
import { SaveManager } from './SaveManager';
import { WebMockAdapter } from './WebMockAdapter';
import { WeChatAdapter } from './WeChatAdapter';

/**
 * Monetization / Launch Mode switch:
 * - 'coin_launch': v1.0 review-safe mode (uses earned Cat Coins, zero ad prompts or mock popups).
 * - 'mock':        Developer preview mode (shows simulated rewarded video modal).
 * - 'live':        Production WeChat/Douyin rewarded video ads (fill WECHAT_AD_UNIT_IDS first).
 */
export type AdMode = 'coin_launch' | 'mock' | 'live';
export const AD_MODE: AdMode = 'coin_launch';

export class PlatformManager {
    private static instance: PlatformManager | null = null;
    private adapter: IPlatformAdapter;

    private constructor() {
        const useDevMock = AD_MODE === 'mock';
        if (typeof tt !== 'undefined' && tt) {
            this.adapter = new DouyinAdapter(useDevMock);
        } else if (typeof wx !== 'undefined' && wx) {
            this.adapter = new WeChatAdapter(useDevMock);
        } else {
            this.adapter = new WebMockAdapter();
        }
    }

    public static getInstance(): PlatformManager {
        if (!PlatformManager.instance) {
            PlatformManager.instance = new PlatformManager();
        }
        return PlatformManager.instance;
    }

    public isAdEnabled(): boolean {
        return AD_MODE !== 'coin_launch';
    }

    public getAdapter(): IPlatformAdapter {
        return this.adapter;
    }

    public setMockAdHandler(handler: (placement: AdPlacement, cb: (ok: boolean) => void) => void): void {
        const a: any = this.adapter;
        if (a && a.setMockAdHandler) {
            a.setMockAdHandler(handler);
        }
    }

    public setToastHandler(handler: (msg: string) => void): void {
        const a: any = this.adapter;
        if (a && a.setToastHandler) {
            a.setToastHandler(handler);
        }
    }

    public vibrate(strength: VibrateStrength): void {
        if (!SaveManager.getInstance().getData().settings.vibrateEnabled) {
            return;
        }
        this.adapter.vibrateShort(strength);
    }

    public showRewardedAd(placement: AdPlacement, cb: (rewarded: boolean) => void): void {
        this.adapter.showRewardedVideoAd(placement, cb);
    }

    public shareGame(title: string): void {
        this.adapter.shareAppMessage(title);
    }

    public uploadCloudScore(payload: CloudScorePayload): void {
        this.adapter.uploadCloudScore(payload);
    }

    public postOpenDataMessage(msg: any): void {
        this.adapter.postOpenDataMessage(msg);
    }

    public supportsFriendLeaderboard(): boolean {
        return this.adapter.supportsFriendLeaderboard();
    }

    public showToast(msg: string): void {
        this.adapter.showToast(msg);
    }
}
