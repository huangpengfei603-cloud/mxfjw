export type VibrateStrength = 'light' | 'medium' | 'heavy';

export type AdPlacement =
    | 'revive_timeout'
    | 'revive_deadlock'
    | 'unlock_buffer'
    | 'prop_undo'
    | 'prop_shuffle'
    | 'prop_autopack'
    | 'prop_addtime';

export interface CloudScorePayload {
    totalStars: number;
    maxLevel: number;
    endlessWave: number;
    endlessScore: number;
}

export interface IPlatformAdapter {
    getPlatformName(): string;
    getSafeAreaTopPx(designHeight: number): number;
    getSafeAreaBottomPx(designHeight: number): number;
    vibrateShort(strength: VibrateStrength): void;
    showRewardedVideoAd(placement: AdPlacement, onComplete: (rewarded: boolean) => void): void;
    shareAppMessage(title: string): void;
    uploadCloudScore(payload: CloudScorePayload): void;
    postOpenDataMessage(msg: any): void;
    supportsFriendLeaderboard(): boolean;
    showToast(message: string): void;
    onHide(cb: () => void): void;
    onShow(cb: () => void): void;
}
