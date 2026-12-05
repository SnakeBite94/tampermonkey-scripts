# Tampermonkey scripts

## Play YouTube playlist in reverse order

[Play-Youtube-playlist-in-reverse-order.user.js](Play-Youtube-playlist-in-reverse-order.user.js)

Adds two buttons to the YouTube playlist panel, on both the desktop and mobile (`m.youtube.com`) sites:

- **Autoplay order:** switches between normal and reverse autoplay, remembered per playlist.
- **Scroll to current video:** centres the current video in the playlist.

To install, open the [raw script](https://raw.githubusercontent.com/SnakeBite94/tampermonkey-scripts/main/Play-Youtube-playlist-in-reverse-order.user.js) in a browser with Tampermonkey. Tampermonkey then updates it automatically whenever `@version` goes up.

On the mobile site the buttons are in the open playlist panel. If the panel is closed when a video ends, the script reopens it to find the previous video.

### Test

`tests/test_reverse_playlist.py` runs the script against the live YouTube site, signed out, in headless Microsoft Edge:

```
pip install playwright
python tests/test_reverse_playlist.py
```

## Credits

Based on [`youtube_playlist_reverse.js`](https://github.com/Dragosarus/Userscripts/blob/master/youtube_playlist_reverse.js) by [Dragosarus](https://github.com/Dragosarus), released into the public domain under the [Unlicense](https://github.com/Dragosarus/Userscripts/blob/master/LICENSE). This is a modified version, rewritten without jQuery.
