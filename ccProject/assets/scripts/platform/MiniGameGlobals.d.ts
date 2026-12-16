interface MiniGameRewardedVideoAd {
    load(): Promise<void>;
    show(): Promise<void>;
    onClose(cb: (res: { isEnded?: boolean } | undefined) => void): void;
    offClose?(cb?: Function): void;
    onError(cb: (err: any) => void): void;
    offError?(cb?: Function): void;
}

interface MiniGameSystemInfo {
    platform?: string;
    screenWidth: number;
    screenHeight: number;
    windowWidth: number;
    windowHeight: number;
    statusBarHeight?: number;
    safeArea?: {
        top: number;
        bottom: number;
        left: number;
        right: number;
        width: number;
        height: number;
    };
}

interface MiniGameMenuButtonRect {
    top: number;
    bottom: number;
    left: number;
    right: number;
    width: number;
    height: number;
}

interface MiniGameSDK {
    getSystemInfoSync(): MiniGameSystemInfo;
    getMenuButtonBoundingClientRect?(): MiniGameMenuButtonRect;
    vibrateShort?(opt: { type?: 'heavy' | 'medium' | 'light' }): void;
    createRewardedVideoAd?(opt: { adUnitId: string }): MiniGameRewardedVideoAd;
    showToast?(opt: { title: string; icon?: string; duration?: number }): void;
    showShareMenu?(opt: { withShareTicket?: boolean; menus?: string[] }): void;
    onShareAppMessage?(cb: () => { title: string; imageUrl?: string; query?: string }): void;
    onShareTimeline?(cb: () => { title: string; imageUrl?: string; query?: string }): void;
    shareAppMessage?(opt: { title: string; imageUrl?: string; query?: string }): void;
    setUserCloudStorage?(opt: { KVDataList: { key: string; value: string }[]; success?: () => void; fail?: (err: any) => void }): void;
    getOpenDataContext?(): { postMessage(msg: any): void };
    onHide?(cb: () => void): void;
    onShow?(cb: () => void): void;
}

declare const wx: MiniGameSDK | undefined;
declare const tt: MiniGameSDK | undefined;
