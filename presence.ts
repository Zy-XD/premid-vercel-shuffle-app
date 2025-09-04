import { ActivityType, Assets, getTimestamps, timestampFromFormat } from 'premid'

const presence = new Presence
({
  clientId: '1413114438411878461',
})
const browsingTimestamp = Math.floor(Date.now() / 1000) // elapsed time

enum ActivityAssets // Other default assets can be found at index.d.ts
{ 
  Logo = 'https://shuffle-playlist.vercel.app/assets/apple-touch-icon-1024x1024.png',
  SmallLogo = 'https://shuffle-playlist.vercel.app/assets/favicon-16x16.png'
}

let prevTitleAuthor = ''
let presenceData: PresenceData
let mediaTimestamps: [number, number]
let oldPath: string
let startTimestamp: number
let videoListenerAttached = false
let useTimeLeftChanged = false


// Presence Update // ===================================

presence.on('UpdateData', async () =>
{
  const { pathname, search, href } = document.location

  const
  [
    showButtons,
    showTimestamps,
    showCover,
    hidePaused,
    showBrowsing,
    privacyMode,
    useTimeLeft,
    showAsListening,
    artistAsTitle,
  ] = await Promise.all
  ([
    presence.getSetting<boolean>('buttons'),
    presence.getSetting<boolean>('timestamps'),
    presence.getSetting<boolean>('cover'),
    presence.getSetting<boolean>('hidePaused'),
    presence.getSetting<boolean>('browsing'),
    presence.getSetting<boolean>('privacy'),
    presence.getSetting<boolean>('useTimeLeft'),
    presence.getSetting<boolean>('showAsListening'),
    presence.getSetting<boolean>('artistAsTitle'),
  ])

  const { mediaSession } = navigator
  const playlistID = pathname.match(/v=([^&#]{5,})/)?.[1]
  const title = document
    .querySelector('p.songTitle:nth-child(1) > a:nth-child(1)')
    ?.textContent
  const videoElement = document.querySelector<HTMLMediaElement>('.video-stream')
  const repeatMode = document.querySelector('.active\:drop-shadow-2xl > svg:nth-child(1)')?.getAttribute('aria-label')
  //const shuffleMode = document.querySelector('button.mx-2:nth-child(3) > svg:nth-child(1)')

  // timestamps // ===================================

  if (useTimeLeftChanged !== useTimeLeft && !privacyMode)
  {
    useTimeLeftChanged = useTimeLeft
    updateSongTimestamps(useTimeLeft)
  }

  if (videoElement && !privacyMode)
  {
    if (!videoListenerAttached)
    {
      // update timestamps
      videoElement.addEventListener('seeked', () =>
        updateSongTimestamps(useTimeLeft))
      // If video resumes playing
      videoElement.addEventListener('play', () =>
        updateSongTimestamps(useTimeLeft))

      videoListenerAttached = true
    }
  }
  else
  {
    prevTitleAuthor = ''
    videoListenerAttached = false
  }

  // presence // ===================================

  presenceData = {}
  
  // if not playing and hidePaused is true, clear presence
  if (hidePaused && mediaSession?.playbackState !== 'playing')
    return presence.clearActivity()
  
  // const presenceData: PresenceData =
  // {
  //   largeImageKey: ActivityAssets.Logo,
  //   details: 'Listening to music',
  //   startTimestamp: browsingTimestamp,
  //   smallImageKey: Assets.Play,
  // }

  if (['playing', 'paused'].includes(mediaSession?.playbackState))
  {
    if (privacyMode)
    {
      return presence.setActivity
      ({
        type: ActivityType.Listening,
        largeImageKey: ActivityAssets.Logo,
      })
    }

    if (!mediaSession?.metadata?.title || Number.isNaN(videoElement?.duration ?? Number.NaN))
      return

    if (prevTitleAuthor !== mediaSession.metadata.title + mediaSession.metadata.artist)
    {
      updateSongTimestamps(useTimeLeft)

      if (mediaTimestamps[0] === mediaTimestamps[1])
        return

      prevTitleAuthor = mediaSession.metadata.title + mediaSession.metadata.artist
    }

    const albumArtistBtnLink = mediaSession?.metadata?.album
      ? [...document.querySelectorAll<HTMLAnchorElement>('.byline a')]?.at(-1)?.href
      : document.querySelector<HTMLAnchorElement>('.byline a')?.href
    const buttons: [ButtonData, ButtonData?] =
    [
      {
        label: 'Listen Along',
        url: `https://shuffle-playlist.vercel.app/${playlistID}`,
      },
    ]

    if (albumArtistBtnLink)
    {
      buttons.push
      ({
        label: `View ${mediaSession.metadata.album ? 'Album' : 'Artist'}`,
        url: albumArtistBtnLink,
      })
    }

    presenceData =
    {
      type: ActivityType.Listening,
      name: artistAsTitle ? mediaSession.metadata.artist : showAsListening ? mediaSession.metadata.title : 'Vercel Shuffle App | YouTube',
      largeImageKey: showCover
        ? mediaSession?.metadata?.artwork?.at(-1)?.src
        ?? ActivityAssets.Logo
        : ActivityAssets.Logo,
      details: mediaSession.metadata.title,
      state: !artistAsTitle ? mediaSession.metadata.artist : '',
      ...(mediaSession.metadata.album && {
        largeImageText: mediaSession.metadata.album,
      }),
      ...(showButtons && {
        buttons,
      }),
      ...(mediaSession.playbackState === 'paused'
        || (repeatMode && repeatMode !== 'NONE')
        ? {
            smallImageKey: mediaSession.playbackState === 'paused'
              ? Assets.Pause
              : repeatMode === 'no repeat video'
                ? Assets.RepeatOne
                : Assets.Repeat,
            smallImageText: mediaSession.playbackState === 'paused'
              ? 'Paused'
              : repeatMode === 'no repeat video'
                ? 'On loop'
                : 'Playlist on loop',
          }
        : null),
      ...(showTimestamps
        && mediaSession.playbackState === 'playing' && {
        startTimestamp: mediaTimestamps[0],
        endTimestamp: mediaTimestamps[1],
      }),
    }
  }
  else if (showBrowsing) 
  {

  }

  // Update the state based on the current page
  if (pathname === '/')
  {
    presenceData.state = 'Browsing playlists'
  }
  else 
  {
    presenceData.state = 'Listening to music'
  }

  // Set the activity
  if (presenceData.state)
  {
    presence.setActivity(presenceData)
  }
  else
  {
    presence.clearActivity()
  }
})


// Functions // ===================================

function updateSongTimestamps(useTimeLeft: boolean)
{
  const [currTimes, totalTimes] =
    [document.querySelector('div.font-nunito')?.textContent,
    document.querySelector('button.font-nunito')?.textContent]

  if (useTimeLeft && currTimes && totalTimes)
  {
    mediaTimestamps = getTimestamps
    (
      timestampFromFormat(currTimes),
      timestampFromFormat(totalTimes),
    )
  }
  else if (currTimes)
  {
    mediaTimestamps =
      [Date.now() / 1000 - timestampFromFormat(currTimes), 0,]
  }
}