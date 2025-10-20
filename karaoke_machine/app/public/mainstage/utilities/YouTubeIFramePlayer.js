var tag = document.createElement('script');
tag.src = "https://www.youtube.com/iframe_api";
var firstScriptTag = document.getElementsByTagName('script')[0];
firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

var player;
function onYouTubeIframeAPIReady() {
    player = new YT.Player('player', {
        height: '100%',
        width: '100%',
        videoId: 'fKg4HFQ1YHE',
        playerVars: {
        'playsinline': 1
        },
        events: {
        'onReady': onPlayerReady,
        'onStateChange': updatePlayerState
        }
    });
    YOUTUBEIFRAMEPLAYER = player;
    YOUTUBEIFRAMEAPIREADY = true;
}

function onPlayerReady(event) {
  YOUTUBEIFRAMEPLAYERREADY = true;
}

function updatePlayerState(event) {
  YOUTUBEIFRAMEPLAYERSTATUS = event.data;
}


