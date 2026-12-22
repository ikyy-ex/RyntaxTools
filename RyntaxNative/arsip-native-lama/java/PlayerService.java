package id.my.ryntaxtools.nativeapp;

import android.app.*;
import android.content.Intent;
import android.media.*;
import android.media.session.*;
import android.os.*;
import android.widget.Toast;
import java.util.*;

public class PlayerService extends Service {
    static final List<String[]> queue = new ArrayList<>(); // {id, judul, artis, cover}
    static int index;
    private MediaPlayer player;
    private MediaSession session;
    private boolean ready, wanted;
    private int errors;
    private AudioManager audio;
    private final AudioManager.OnAudioFocusChangeListener focus = f -> { if (f < 0) pause(); };

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        audio = (AudioManager) getSystemService(AUDIO_SERVICE);
        session = new MediaSession(this, "RyntaxMusic");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { resume(); }
            @Override public void onPause() { pause(); }
            @Override public void onSkipToNext() { skip(1); }
            @Override public void onSkipToPrevious() { skip(-1); }
        });
        session.setActive(true);
        if (Build.VERSION.SDK_INT >= 26) ((NotificationManager) getSystemService(NOTIFICATION_SERVICE))
            .createNotificationChannel(new NotificationChannel("music", "Ryntax Music", NotificationManager.IMPORTANCE_LOW));
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null ? null : i.getAction();
        if (queue.isEmpty()) { stopSelf(); return START_NOT_STICKY; }
        if ("next".equals(a)) skip(1);
        else if ("prev".equals(a)) skip(-1);
        else if ("toggle".equals(a)) { if (wanted) pause(); else resume(); }
        else load();
        return START_NOT_STICKY;
    }

    private void skip(int step) {
        index = Math.floorMod(index + step, queue.size());
        load();
    }

    private void load() {
        release();
        wanted = true;
        audio.requestAudioFocus(focus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        show();
        player = new MediaPlayer();
        player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build());
        player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
        player.setOnPreparedListener(p -> { ready = true; errors = 0; if (wanted) p.start(); show(); });
        player.setOnCompletionListener(p -> skip(1));
        player.setOnErrorListener((p, w, x) -> {
            Toast.makeText(this, "Lagu gagal diputar", Toast.LENGTH_SHORT).show();
            if (++errors < 3) skip(1); else pause();
            return true;
        });
        try {
            player.setDataSource(MusicActivity.API + "?direct=1&stream=" + android.net.Uri.encode(queue.get(index)[0]));
            player.prepareAsync();
        } catch (Exception e) { pause(); }
    }

    private void pause() {
        wanted = false;
        if (ready) player.pause();
        show();
    }

    private void resume() {
        if (!ready) { load(); return; }
        wanted = true;
        audio.requestAudioFocus(focus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
        player.start();
        show();
    }

    private Notification.Action action(int icon, String name) {
        PendingIntent p = PendingIntent.getService(this, name.hashCode(),
            new Intent(this, PlayerService.class).setAction(name), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(icon, name, p).build();
    }

    private void show() {
        String[] t = queue.get(index);
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, t[1])
            .putString(MediaMetadata.METADATA_KEY_ARTIST, t[2]).build());
        session.setPlaybackState(new PlaybackState.Builder()
            .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS)
            .setState(wanted ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f).build());
        Notification.Builder b = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, "music") : new Notification.Builder(this);
        b.setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(t[1]).setContentText(t[2])
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentIntent(PendingIntent.getActivity(this, 0, new Intent(this, MusicActivity.class), PendingIntent.FLAG_IMMUTABLE))
            .addAction(action(android.R.drawable.ic_media_previous, "prev"))
            .addAction(action(wanted ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, "toggle"))
            .addAction(action(android.R.drawable.ic_media_next, "next"))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
        startForeground(7, b.build());
    }

    private void release() {
        ready = false;
        if (player != null) player.release();
        player = null;
    }

    @Override public void onTaskRemoved(Intent i) { if (!wanted) stopSelf(); }

    @Override public void onDestroy() {
        release();
        session.release();
        audio.abandonAudioFocus(focus);
    }
}
