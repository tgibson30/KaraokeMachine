import type { ServerLink } from '../ServerLink.js';
import type { AudioManager } from '../utilities/AudioManager.js';
import type { SpotifyPlayer } from '../utilities/SpotifyPlayer.js';

// These values are supplied by scripts in index.html, not by module imports.
// Keep the state declarations aligned with sessionVariables.js, which is
// excluded from the checker to avoid a second set of global declarations.
declare global {
  const io: typeof import('socket.io-client').io;

  let SERVER: ServerLink | undefined;
  let USERLIST: Array<{
    clientId: string;
    userData: {
      name: string;
      iconColor: string;
      imageSrc?: string;
    };
  }>;
  let RUNSESSION: boolean;
  let INTERRUPTED_SESSION_FLAG: boolean;
  let CLIENTID: string;
  let SESSIONTOKEN: string;
  let REQUESTSTATUS: '' | 'requested' | 'resolved';
  let CURRENTSCENE: string | undefined;
  let MODULEPARAMS: Record<string, unknown>;
  let ERRFLAG: boolean;
  let ERRMSG: string | undefined;
  let CONTINUEPROGRAM: boolean;
  let SCENE_READY: boolean;
  let INITIALIZED: boolean;
  let USER_INTERACTION_SET: boolean;
  let STAGE_MASTER_JOINED: boolean;
  let SERVER_READY: boolean;
  let AUDIO_MANAGER: AudioManager | undefined;
  let AUDIO_NOW_PLAYING: unknown;
  let SPOTIFY_WEB_TOKEN: string;
  let WEB_PLAYER: SpotifyPlayer | '';
  let WEB_PLAYBACK_SDK_READY: boolean;
  let WEB_PLAYER_READY: boolean;
  let SKIP_SCENE: boolean;
  let LYRICS_OFFSET: number;
  let YOUTUBEIFRAMEPLAYER: YT.Player | undefined;
  let YOUTUBEIFRAMEAPIREADY: boolean;
  let YOUTUBEIFRAMEPLAYERREADY: boolean;
  let YOUTUBEIFRAMEPLAYERSTATUS: number;
}
