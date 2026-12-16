import { SaveManager } from '../platform/SaveManager';
import { ResourceManager } from './ResourceManager';

export class AudioManager {
    private static instance: AudioManager | null = null;
    private lastPlayedAt: { [key: string]: number } = {};

    public static getInstance(): AudioManager {
        if (!AudioManager.instance) {
            AudioManager.instance = new AudioManager();
        }
        return AudioManager.instance;
    }

    public play(audioPath: string, volume: number = 0.85): void {
        if (!SaveManager.getInstance().getData().settings.sfxEnabled) {
            return;
        }
        const now = Date.now();
        const prev = this.lastPlayedAt[audioPath] || 0;
        if (now - prev < 45) {
            return;
        }
        this.lastPlayedAt[audioPath] = now;

        const clip = ResourceManager.getInstance().getAudioClip(audioPath);
        if (clip) {
            cc.audioEngine.setEffectsVolume(volume);
            cc.audioEngine.playEffect(clip, false);
        }
    }
}
