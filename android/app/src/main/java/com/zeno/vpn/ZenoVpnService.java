package com.zeno.vpn;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.VpnService;
import android.net.TrafficStats;
import android.os.Build;
import android.os.IBinder;
import android.os.ParcelFileDescriptor;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import io.nekohasekai.libbox.BridgeOptions;
import io.nekohasekai.libbox.BridgeSession;
import io.nekohasekai.libbox.CommandServer;
import io.nekohasekai.libbox.CommandServerHandler;
import io.nekohasekai.libbox.ConnectionOwner;
import io.nekohasekai.libbox.InterfaceUpdateListener;
import io.nekohasekai.libbox.Int32Iterator;
import io.nekohasekai.libbox.LocalDNSTransport;
import io.nekohasekai.libbox.NeighborUpdateListener;
import io.nekohasekai.libbox.NetworkInterfaceIterator;
import io.nekohasekai.libbox.OverrideOptions;
import io.nekohasekai.libbox.PlatformInterface;
import io.nekohasekai.libbox.PlatformUser;
import io.nekohasekai.libbox.RoutePrefix;
import io.nekohasekai.libbox.RoutePrefixIterator;
import io.nekohasekai.libbox.ShellSession;
import io.nekohasekai.libbox.StringBox;
import io.nekohasekai.libbox.StringIterator;
import io.nekohasekai.libbox.SystemProxyStatus;
import io.nekohasekai.libbox.TunOptions;
import io.nekohasekai.libbox.WIFIState;
import io.nekohasekai.libbox.Libbox;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class ZenoVpnService extends VpnService implements CommandServerHandler, PlatformInterface {
  public static final String ACTION_START = "com.zeno.vpn.START";
  public static final String ACTION_STOP = "com.zeno.vpn.STOP";
  public static final String ACTION_RECONNECT = "com.zeno.vpn.RECONNECT";
  public static final String EXTRA_CONFIG = "com.zeno.vpn.CONFIG";
  public static final String EXTRA_REASON = "com.zeno.vpn.REASON";
  private static final String TAG = "ZenoVpnService";
  private static final String CHANNEL_ID = "zeno-vpn";
  private static final int NOTIFICATION_ID = 1207;

  private final ExecutorService executor = Executors.newSingleThreadExecutor();
  private volatile CommandServer commandServer;
  private volatile ParcelFileDescriptor tunInterface;
  private volatile String activeConfig;
  private volatile boolean stopping;
  private static volatile boolean tunnelConnected;
  private final Handler notificationHandler = new Handler(Looper.getMainLooper());
  private volatile long sessionStartedAt;
  private volatile long sessionTxBase;
  private volatile long sessionRxBase;
  private final Runnable notificationTicker = new Runnable() {
    @Override public void run() {
      if (tunnelConnected && !stopping) {
        updateNotification("Connected");
        notificationHandler.postDelayed(this, 2000L);
      }
    }
  };

  static boolean isTunnelConnected() { return tunnelConnected; }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent != null && ACTION_STOP.equals(intent.getAction())) {
      stopping = true;
      String reason = intent.getStringExtra(EXTRA_REASON);
      updateNotification(reason == null || reason.isEmpty() ? "Disconnected" : reason);
      stopEngine();
      stopSelfResult(startId);
      return START_STICKY;
    }
    if (intent != null && ACTION_RECONNECT.equals(intent.getAction())) {
      if (activeConfig == null || activeConfig.trim().isEmpty()) return START_STICKY;
      stopping = true;
      stopEngine();
      stopping = false;
      createNotificationChannel();
      startForegroundCompat(buildNotification("Connecting..."));
      executor.execute(() -> startEngine(activeConfig));
      return START_STICKY;
    }
    if (intent == null || !ACTION_START.equals(intent.getAction())) return START_STICKY;
    activeConfig = intent.getStringExtra(EXTRA_CONFIG);
    if (activeConfig == null || activeConfig.trim().isEmpty()) {
      ZenoVpnModule.resolveFailed("Connection Failed: Invalid Server Configuration");
      stopSelfResult(startId);
      return START_STICKY;
    }

    stopping = false;
    tunnelConnected = false;
    createNotificationChannel();
    // Android requires foreground promotion before any tunnel/engine startup work.
    startForegroundCompat(buildNotification("Connecting..."));
    executor.execute(() -> startEngine(activeConfig));
    return START_STICKY;
  }

  private void startEngine(String configJson) {
    try {
      // This is the first point at which the native engine class is touched.
      Libbox.checkConfig(configJson);
      commandServer = Libbox.newCommandServer(this, this);
      commandServer.start();
      OverrideOptions overrideOptions = new OverrideOptions();
      overrideOptions.setAutoRedirect(false);
      commandServer.startOrReloadService(configJson, overrideOptions);
      if (!waitForRealInternet()) {
        throw new IOException("tunnel health check failed");
      }
      if (!stopping) {
        tunnelConnected = true;
        sessionStartedAt = System.currentTimeMillis();
        sessionTxBase = TrafficStats.getUidTxBytes(getApplicationInfo().uid);
        sessionRxBase = TrafficStats.getUidRxBytes(getApplicationInfo().uid);
        updateNotification("Connected");
        notificationHandler.removeCallbacks(notificationTicker);
        notificationHandler.post(notificationTicker);
        ZenoVpnModule.resolveConnected("ZENO-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase());
      }
    } catch (Throwable error) {
      Log.e(TAG, "native VPN startup failed", error);
      updateNotification("Connection error");
      stopEngine();
      ZenoVpnModule.resolveFailed("Connection Failed: Invalid Server Configuration");
      stopSelf();
    }
  }

  private boolean waitForRealInternet() {
    for (int attempt = 0; attempt < 8 && !stopping; attempt++) {
      HttpURLConnection connection = null;
      try {
        Thread.sleep(Math.min(2500L, 500L + (attempt * 350L)));
        connection = (HttpURLConnection) new URL("https://example.com/").openConnection();
        connection.setConnectTimeout(5000);
        connection.setReadTimeout(5000);
        connection.setInstanceFollowRedirects(false);
        int code = connection.getResponseCode();
        if (code >= 200 && code < 400) return true;
      } catch (Throwable error) {
        Log.w(TAG, "tunnel health check attempt failed", error);
      } finally {
        if (connection != null) connection.disconnect();
      }
    }
    return false;
  }

  private void stopEngine() {
    tunnelConnected = false;
    notificationHandler.removeCallbacks(notificationTicker);
    CommandServer server = commandServer;
    commandServer = null;
    if (server != null) {
      try { server.closeService(); } catch (Throwable ignored) { }
      try { server.close(); } catch (Throwable ignored) { }
    }
    ParcelFileDescriptor tun = tunInterface;
    tunInterface = null;
    if (tun != null) {
      try { tun.close(); } catch (IOException ignored) { }
    }
    try { stopForeground(STOP_FOREGROUND_REMOVE); } catch (Throwable ignored) { }
  }

  @Override
  public void onDestroy() {
    stopping = true;
    stopEngine();
    executor.shutdownNow();
    super.onDestroy();
  }

  @Override
  public void onRevoke() {
    stopping = true;
    stopEngine();
    stopSelf();
    super.onRevoke();
  }

  @Override
  public IBinder onBind(Intent intent) {
    return super.onBind(intent);
  }

  @Override
  public int openTun(TunOptions options) {
    if (VpnService.prepare(this) != null) throw new IllegalStateException("VPN permission missing");
    Builder builder = new Builder().setSession("ZENO VPN").setMtu(options.getMTU() > 0 ? options.getMTU() : 1500);
    addAddresses(builder, options.getInet4Address());
    addAddresses(builder, options.getInet6Address());
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) builder.setMetered(false);

    if (options.getAutoRoute()) {
      builder.addRoute("0.0.0.0", 0);
      builder.addRoute("::", 0);
    }
    // Keep DNS available even when a supplied profile omits DNS servers.
    builder.addDnsServer("1.1.1.1");
    builder.addDnsServer("8.8.8.8");
    StringBox dnsMode = options.getDNSMode();
    if (dnsMode != null && !Libbox.DNSModeDisabled.equals(dnsMode.getValue())) {
      addStrings(builder, options.getDNSServerAddress(), true);
    }
    addApplications(builder, options.getIncludePackage(), true);
    addApplications(builder, options.getExcludePackage(), false);

    ParcelFileDescriptor established = builder.establish();
    if (established == null) throw new IllegalStateException("Android refused the TUN interface");
    ParcelFileDescriptor previous = tunInterface;
    tunInterface = established;
    if (previous != null) {
      try { previous.close(); } catch (IOException ignored) { }
    }
    return established.getFd();
  }

  private static void addAddresses(Builder builder, RoutePrefixIterator iterator) {
    if (iterator == null) return;
    while (iterator.hasNext()) {
      RoutePrefix prefix = iterator.next();
      if (prefix != null) builder.addAddress(prefix.address(), prefix.prefix());
    }
  }

  private static void addStrings(Builder builder, StringIterator iterator, boolean dns) {
    if (iterator == null) return;
    while (iterator.hasNext()) {
      String value = iterator.next();
      if (value != null && !value.isEmpty() && dns) builder.addDnsServer(value);
    }
  }

  private void addApplications(Builder builder, StringIterator iterator, boolean allowed) {
    if (iterator == null) return;
    while (iterator.hasNext()) {
      String packageName = iterator.next();
      if (packageName == null || packageName.isEmpty()) continue;
      try {
        if (allowed) builder.addAllowedApplication(packageName);
        else builder.addDisallowedApplication(packageName);
      } catch (Throwable error) {
        Log.w(TAG, "unable to apply per-app VPN rule for " + packageName, error);
      }
    }
  }

  private void createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      NotificationManager manager = getSystemService(NotificationManager.class);
      if (manager != null) manager.createNotificationChannel(new NotificationChannel(CHANNEL_ID, "ZENO VPN", NotificationManager.IMPORTANCE_LOW));
    }
  }

  private void startForegroundCompat(Notification notification) {
    if (Build.VERSION.SDK_INT >= 34) startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
    else startForeground(NOTIFICATION_ID, notification);
  }

  private Notification buildNotification(String text) {
    Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
    PendingIntent pendingIntent = launch == null ? null : PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    String title = tunnelConnected ? "Connected to " + profileLabel() : "ZENO VPN";
    String body = text;
    if (tunnelConnected) {
      long elapsed = Math.max(0L, System.currentTimeMillis() - sessionStartedAt) / 1000L;
      long tx = Math.max(0L, TrafficStats.getUidTxBytes(getApplicationInfo().uid) - sessionTxBase);
      long rx = Math.max(0L, TrafficStats.getUidRxBytes(getApplicationInfo().uid) - sessionRxBase);
      body = text + "  " + formatDuration(elapsed) + "  ↓ " + formatBytes(rx) + " ↑ " + formatBytes(tx);
    }
    NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
        .setSmallIcon(android.R.drawable.stat_sys_warning)
        .setContentTitle(title)
        .setContentText(body)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setContentIntent(pendingIntent);
    if (tunnelConnected) {
      builder.addAction(new NotificationCompat.Action.Builder(0, "Disconnect", actionPendingIntent(ACTION_STOP, 1)).build());
      builder.addAction(new NotificationCompat.Action.Builder(0, "Reconnect", actionPendingIntent(ACTION_RECONNECT, 2)).build();
    }
    return builder.build();
  }

  private PendingIntent actionPendingIntent(String action, int requestCode) {
    Intent intent = new Intent(this, ZenoVpnService.class).setAction(action);
    return PendingIntent.getService(this, requestCode, intent, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
  }

  private String profileLabel() {
    try {
      JSONArray outbounds = new JSONObject(activeConfig).optJSONArray("outbounds");
      if (outbounds != null) for (int i = 0; i < outbounds.length(); i++) {
        JSONObject outbound = outbounds.optJSONObject(i);
        if (outbound != null && ("vless".equals(outbound.optString("type")) || "trojan".equals(outbound.optString("type")))) {
          String server = outbound.optString("server", "VPN");
          return server.isEmpty() ? "VPN" : server;
        }
      }
    } catch (Throwable ignored) { }
    return "VPN";
  }

  private static String formatDuration(long totalSeconds) {
    return String.format(java.util.Locale.US, "%02d:%02d:%02d", totalSeconds / 3600L, (totalSeconds / 60L) % 60L, totalSeconds % 60L);
  }

  private static String formatBytes(long bytes) {
    if (bytes < 1024L) return bytes + " B";
    if (bytes < 1024L * 1024L) return String.format(java.util.Locale.US, "%.1f KB", bytes / 1024.0);
    if (bytes < 1024L * 1024L * 1024L) return String.format(java.util.Locale.US, "%.1f MB", bytes / (1024.0 * 1024.0));
    return String.format(java.util.Locale.US, "%.1f GB", bytes / (1024.0 * 1024.0 * 1024.0));
  }

  private void updateNotification(String text) {
    NotificationManager manager = getSystemService(NotificationManager.class);
    if (manager != null) manager.notify(NOTIFICATION_ID, buildNotification(text));
  }

  // CommandServerHandler
  @Override public int connectSSHAgent() { return -1; }
  @Override public SystemProxyStatus getSystemProxyStatus() { return new SystemProxyStatus(); }
  @Override public void serviceReload() {
    CommandServer server = commandServer;
    if (server != null && activeConfig != null) server.startOrReloadService(activeConfig, new OverrideOptions());
  }
  @Override public void serviceStop() { stopping = true; stopEngine(); }
  @Override public void setSystemProxyEnabled(boolean enabled) { }
  @Override public void triggerNativeCrash() { throw new IllegalStateException("native crash requested"); }
  @Override public void writeDebugMessage(String message) { Log.d(TAG, message); }

  // PlatformInterface
  @Override public void autoDetectInterfaceControl(int fd) { protect(fd); }
  @Override public void cancelNotification(String identifier, int typeId) { }
  @Override public void checkPlatformShell() { throw new UnsupportedOperationException("shell unavailable"); }
  @Override public void clearDNSCache() { }
  @Override public void closeDefaultInterfaceMonitor(InterfaceUpdateListener listener) { }
  @Override public void closeNeighborMonitor(NeighborUpdateListener listener) { }
  @Override public BridgeSession createBridge(BridgeOptions options) { return null; }
  @Override public ConnectionOwner findConnectionOwner(int protocol, String sourceAddress, int sourcePort, String destinationAddress, int destinationPort) { return null; }
  @Override public NetworkInterfaceIterator getInterfaces() {
    return new NetworkInterfaceIterator() {
      @Override public boolean hasNext() { return false; }
      @Override public io.nekohasekai.libbox.NetworkInterface next() { return null; }
    };
  }
  @Override public boolean includeAllNetworks() { return false; }
  @Override public LocalDNSTransport localDNSTransport() { return null; }
  @Override public String lookupSFTPServer() { return ""; }
  @Override public PlatformUser lookupUser(String username) { return null; }
  @Override public ShellSession openShellSession(PlatformUser user, String command, StringIterator environ, String term, int rows, int cols) { return null; }
  @Override public String readSystemSSHHostKey() { return ""; }
  @Override public WIFIState readWIFIState() { return new WIFIState("", ""); }
  @Override public void registerMyInterface(String interfaceName) { }
  @Override public void sendNotification(io.nekohasekai.libbox.Notification notification) { }
  @Override public void startDefaultInterfaceMonitor(InterfaceUpdateListener listener) { }
  @Override public void startNeighborMonitor(NeighborUpdateListener listener) { }
  @Override public String tailscaleHostname() { return ""; }
  @Override public boolean underAppStore() { return false; }
  @Override public boolean underNetworkExtension() { return false; }
  @Override public boolean usePlatformAutoDetectInterfaceControl() { return true; }
  @Override public boolean usePlatformBridge() { return false; }
  @Override public boolean usePlatformShell() { return false; }
}
