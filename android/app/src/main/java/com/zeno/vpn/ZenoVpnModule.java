package com.zeno.vpn;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.net.VpnService;
import android.os.Build;
import android.net.TrafficStats;
import androidx.core.content.ContextCompat;
import com.facebook.react.bridge.ActivityEventListener;
import com.facebook.react.bridge.BaseActivityEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.Arguments;

public final class ZenoVpnModule extends ReactContextBaseJavaModule {
  private static final int VPN_PERMISSION_REQUEST = 7129;
  private static final Object LOCK = new Object();
  private static Promise pendingPromise;
  private static String pendingConfig;
  private final ActivityEventListener activityEventListener = new BaseActivityEventListener() {
    @Override
    public void onActivityResult(Activity activity, int requestCode, int resultCode, Intent data) {
      if (requestCode != VPN_PERMISSION_REQUEST) return;
      synchronized (LOCK) {
        if (resultCode != Activity.RESULT_OK) {
          rejectPending("VPN permission was not granted.");
          return;
        }
        startServiceLocked();
      }
    }
  };

  public ZenoVpnModule(ReactApplicationContext context) {
    super(context);
    context.addActivityEventListener(activityEventListener);
  }

  @Override
  public String getName() {
    return "ZenoVpn";
  }

  @ReactMethod
  public void connect(String configJson, Promise promise) {
    synchronized (LOCK) {
      if (pendingPromise != null) {
        promise.reject("VPN_BUSY", "A VPN connection attempt is already in progress.");
        return;
      }
      pendingPromise = promise;
      pendingConfig = configJson;
      Activity activity = getCurrentActivity();
      if (Build.VERSION.SDK_INT >= 33 && activity != null && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
        activity.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 7130);
      }
      Intent prepareIntent = VpnService.prepare(getReactApplicationContext());
      if (prepareIntent != null) {
        Activity activity = getCurrentActivity();
        if (activity == null) {
          rejectPending("VPN permission activity is unavailable.");
          return;
        }
        activity.startActivityForResult(prepareIntent, VPN_PERMISSION_REQUEST);
      } else {
        startServiceLocked();
      }
    }
  }

  @ReactMethod
  public void disconnect(String reason, Promise promise) {
    Intent intent = new Intent(getReactApplicationContext(), ZenoVpnService.class)
        .setAction(ZenoVpnService.ACTION_STOP)
        .putExtra(ZenoVpnService.EXTRA_REASON, reason == null ? "Disconnected" : reason);
    getReactApplicationContext().startService(intent);
    promise.resolve(null);
  }

  @ReactMethod
  public void isConnected(Promise promise) {
    promise.resolve(ZenoVpnService.isTunnelConnected());
  }

  @ReactMethod
  public void getTrafficStats(Promise promise) {
    long upload = TrafficStats.getUidTxBytes(getReactApplicationContext().getApplicationInfo().uid);
    long download = TrafficStats.getUidRxBytes(getReactApplicationContext().getApplicationInfo().uid);
    WritableMap stats = Arguments.createMap();
    stats.putDouble("uploadBytes", Math.max(0L, upload));
    stats.putDouble("downloadBytes", Math.max(0L, download));
    promise.resolve(stats);
  }

  private void startServiceLocked() {
    Intent intent = new Intent(getReactApplicationContext(), ZenoVpnService.class)
        .setAction(ZenoVpnService.ACTION_START)
        .putExtra(ZenoVpnService.EXTRA_CONFIG, pendingConfig);
    ContextCompat.startForegroundService(getReactApplicationContext(), intent);
  }

  private static void rejectPending(String message) {
    if (pendingPromise != null) pendingPromise.resolve(errorResult(message));
    pendingPromise = null;
    pendingConfig = null;
  }

  static void resolveConnected(String connectionKey) {
    synchronized (LOCK) {
      if (pendingPromise != null) pendingPromise.resolve(successResult(connectionKey));
      pendingPromise = null;
      pendingConfig = null;
    }
  }

  static void resolveFailed(String message) {
    synchronized (LOCK) {
      if (pendingPromise != null) pendingPromise.resolve(errorResult(message));
      pendingPromise = null;
      pendingConfig = null;
    }
  }

  private static WritableMap successResult(String key) {
    WritableMap map = Arguments.createMap();
    map.putBoolean("ok", true);
    map.putString("connectionKey", key);
    return map;
  }

  private static WritableMap errorResult(String message) {
    WritableMap map = Arguments.createMap();
    map.putBoolean("ok", false);
    map.putString("message", message);
    return map;
  }
}
