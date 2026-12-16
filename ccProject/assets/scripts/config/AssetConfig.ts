import { LevelTag } from './LevelConfig';
import { PropKey } from '../platform/SaveManager';

/**
 * Centralized asset path configuration (relative to assets/resources/).
 * Covers all 67 PNG textures (P0 + P1 + P2) and 10 WAV audio clips.
 */
export const AssetConfig = {
    parcelTexture(typeId: string): string {
        return 'textures/parcels/parcel_' + typeId;
    },
    MYSTERY_TEXTURE: 'textures/parcels/parcel_mystery',

    // Shelf & cabinet
    SHELF_CELL: 'textures/shelf/shelf_cell',
    SHELF_LOCK_TAPE: 'textures/shelf/shelf_lock_tape',
    SHELF_CABINET_FRAME: 'textures/shelf/shelf_cabinet_frame',
    BUFFER_TRAY: 'textures/shelf/buffer_tray',

    // Backgrounds & chapter banners
    BG_HOME: 'textures/bg/bg_station_home',
    BG_GAME_DAY: 'textures/bg/bg_station_game',
    BG_GAME_NIGHT: 'textures/bg/bg_station_night',
    BG_GAME_RAIN: 'textures/bg/bg_station_rain',
    HOME_TITLE_BANNER: 'textures/bg/home_title_banner',

    chapterBanner(chapter: number): string {
        const clamped = Math.max(1, Math.min(6, Math.floor(chapter)));
        return 'textures/bg/chapter_banner_' + clamped;
    },

    gameBgForChapter(chapter: number): string {
        if (chapter === 4) return 'textures/bg/bg_station_rain';
        if (chapter === 3 || chapter >= 5) return 'textures/bg/bg_station_night';
        return 'textures/bg/bg_station_game';
    },

    // Core UI & Buttons
    UI_STAR_ON: 'textures/ui/ui_star_on',
    UI_STAR_OFF: 'textures/ui/ui_star_off',
    UI_PANEL: 'textures/ui/ui_panel',
    UI_TITLE_RIBBON: 'textures/ui/ui_title_ribbon',
    UI_BTN_PRIMARY: 'textures/ui/ui_btn_primary',
    UI_BTN_SECONDARY: 'textures/ui/ui_btn_secondary',
    UI_BTN_GREEN: 'textures/ui/ui_btn_green',
    UI_BTN_CREAM: 'textures/ui/ui_btn_cream',
    UI_BTN_CLOSE: 'textures/ui/ui_btn_close',

    // FX
    UI_LASER: 'textures/ui/ui_laser',
    UI_SPARKLE: 'textures/ui/ui_sparkle',
    FX_SEALED_BOX: 'textures/ui/fx_sealed_box',
    FX_TAPE_RIP: 'textures/ui/fx_tape_rip',

    // HUD & Prop Icons
    ICON_PROP_UNDO: 'textures/ui/icon_prop_undo',
    ICON_PROP_SHUFFLE: 'textures/ui/icon_prop_shuffle',
    ICON_PROP_AUTOPACK: 'textures/ui/icon_prop_autopack',
    ICON_PROP_ADDTIME: 'textures/ui/icon_prop_addtime',
    ICON_PAUSE: 'textures/ui/icon_pause',
    ICON_CODEX: 'textures/ui/icon_codex',
    ICON_TIMER: 'textures/ui/icon_timer',
    ICON_AD_VIDEO: 'textures/ui/icon_ad_video',
    ICON_HAND_POINTER: 'textures/ui/icon_hand_pointer',
    ICON_LOCK_SMALL: 'textures/ui/icon_lock_small',
    ICON_SFX_ON: 'textures/ui/icon_sfx_on',
    ICON_SFX_OFF: 'textures/ui/icon_sfx_off',
    ICON_VIBRATE_ON: 'textures/ui/icon_vibrate_on',
    ICON_VIBRATE_OFF: 'textures/ui/icon_vibrate_off',
    ICON_COMBO_FIRE: 'textures/ui/icon_combo_fire',

    // Level Tag Badges
    BADGE_BOSS: 'textures/ui/badge_boss',
    BADGE_RUSH: 'textures/ui/badge_rush',
    BADGE_BONUS: 'textures/ui/badge_bonus',
    BADGE_THEME: 'textures/ui/badge_theme',

    // Leaderboard Icons, Medals & 5 Tier Shields
    ICON_LEADERBOARD: 'textures/ui/icon_leaderboard',
    ICON_FRIENDS: 'textures/ui/icon_friends',
    ICON_TOTAL_STARS: 'textures/ui/icon_total_stars',
    ICON_ENDLESS: 'textures/ui/icon_endless',
    ICON_SHARE: 'textures/ui/icon_share',
    MEDAL_GOLD: 'textures/ui/medal_gold',
    MEDAL_SILVER: 'textures/ui/medal_silver',
    MEDAL_BRONZE: 'textures/ui/medal_bronze',

    tierBadge(tier: number): string {
        const t = Math.max(1, Math.min(5, Math.floor(tier)));
        return 'textures/ui/tier_' + t;
    },

    // P3 Home Redesign Assets
    HOME_HERO_COUNTER: 'textures/ui/home_hero_counter',
    HOME_BOTTOM_DOCK: 'textures/ui/home_bottom_dock',
    UI_CIRCLE_BTN: 'textures/ui/ui_circle_btn',
    ICON_CAT_COIN: 'textures/ui/icon_cat_coin',
    ICON_NAV_LEVELS: 'textures/ui/icon_nav_levels',
    ICON_NAV_RANK: 'textures/ui/icon_nav_rank',
    ICON_NAV_CODEX: 'textures/ui/icon_nav_codex',

    // Mascots
    MASCOT_HAPPY: 'textures/ui/mascot_happy',
    MASCOT_SWEAT: 'textures/ui/mascot_sweat',
    MASCOT_LOADING: 'textures/ui/mascot_loading',

    propIcon(key: PropKey): string {
        if (key === 'undo') return 'textures/ui/icon_prop_undo';
        if (key === 'shuffle') return 'textures/ui/icon_prop_shuffle';
        if (key === 'autoPack') return 'textures/ui/icon_prop_autopack';
        return 'textures/ui/icon_prop_addtime';
    },

    levelTagBadgeIcon(tag?: LevelTag): string | null {
        if (tag === 'boss') return 'textures/ui/badge_boss';
        if (tag === 'rush') return 'textures/ui/badge_rush';
        if (tag === 'bonus') return 'textures/ui/badge_bonus';
        if (tag === 'theme') return 'textures/ui/badge_theme';
        return null;
    },

    AUDIO: {
        PICKUP: 'audio/pickup',
        PLACE: 'audio/place',
        SCAN_MATCH: 'audio/scan_match',
        COMBO_HIGH: 'audio/combo_high',
        REPLENISH: 'audio/replenish',
        UNLOCK: 'audio/unlock',
        CLICK: 'audio/click',
        VICTORY: 'audio/victory',
        FAIL: 'audio/fail',
        TICK: 'audio/tick',
    },
};
