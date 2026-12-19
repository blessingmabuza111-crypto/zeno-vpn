const {
  ConfigPlugin,
  createRunOncePlugin,
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
} = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const PACKAGE = "com.zeno.vpn";
const SERVICE = `${PACKAGE}.ZenoVpnService`;
const REMOTE_LIBBOX_AAR = "https://private-us-east-1.manuscdn.com/user_upload_by_module/session_file/310519664153179624/EAnxqsstukgLAxYR.aar?Expires=1798026520&Signature=pBnD7Fkr3yX5QEBEx-tk5paLhfoxnsXJWfjXZBhZo6Bk9kxXRMWWZqd0wQP6rJRfaAeSCalP5ZCNXnCjG8MPrltYqlgVC~5tHffqUdEeENOUsO~GLw7fR1F0wxt0FKAtGEOEe4iasJTKV1vvfT~OYGnNWbmLpBl~AClyMzOzyxTuq8VfwN2LJoZ50EPoiXYC0ILVuzjerKMQfXM7b01ejBWeomcaHb2fwf7s0Em93QGzyqJ4nPwBAPRACe8HCjVa4WhvRCKRdJ2NBGKboV9wlyvjiiI8IbO5EmvCProhBKmS4WU-mR5rU4bE~z9MtEtX1rbCcobwXr6n8aPNO0BDPA__&Key-Pair-Id=K10M74EMLURLMC";

async function ensureLibboxAar(projectRoot) {
  const libraryRoot = path.join(projectRoot, "native", "libbox");
  const aarPath = path.join(libraryRoot, "libbox.aar");
  if (fs.existsSync(aarPath)) return aarPath;
  const parts = fs.readdirSync(libraryRoot)
    .filter((name) => /^libbox\.aar\.part-\d+$/.test(name))
    .sort()
    .map((name) => path.join(libraryRoot, name));
  if (parts.length === 0) {
    const response = await fetch(REMOTE_LIBBOX_AAR);
    if (!response.ok) throw new Error(`Unable to download official ZENO libbox.aar (${response.status}).`);
    fs.writeFileSync(aarPath, Buffer.from(await response.arrayBuffer()));
    return aarPath;
  }
  const temporaryPath = `${aarPath}.tmp`;
  const output = fs.openSync(temporaryPath, "w");
  try {
    for (const part of parts) fs.writeSync(output, fs.readFileSync(part));
  } finally {
    fs.closeSync(output);
  }
  fs.renameSync(temporaryPath, aarPath);
  return aarPath;
}

function withZenoFiles(config) {
  return withDangerousMod(config, ["android", async (config) => {
    const projectRoot = config.modRequest.projectRoot;
    const androidRoot = config.modRequest.platformProjectRoot;
    const sourceRoot = path.join(projectRoot, "native", "zeno-android");
    const packageRoot = path.join(androidRoot, "app", "src", "main", "java", ...PACKAGE.split("."));
    const libraryRoot = path.join(androidRoot, "app", "src", "main", "libs");
    const aarPath = await ensureLibboxAar(projectRoot);

    fs.mkdirSync(packageRoot, { recursive: true });
    fs.mkdirSync(libraryRoot, { recursive: true });
    for (const name of ["ZenoVpnModule.java", "ZenoVpnPackage.java", "ZenoVpnService.java"]) {
      fs.copyFileSync(path.join(sourceRoot, name), path.join(packageRoot, name));
    }
    fs.copyFileSync(
      aarPath,
      path.join(libraryRoot, "libbox.aar"),
    );
    return config;
  }]);
}

function withZenoManifest(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    const permissions = new Set(
      (manifest["uses-permission"] || []).map((permission) => permission.$?.["android:name"]),
    );
    for (const permission of [
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_SPECIAL_USE",
      "android.permission.POST_NOTIFICATIONS",
    ]) {
      if (!permissions.has(permission)) {
        manifest["uses-permission"] = manifest["uses-permission"] || [];
        manifest["uses-permission"].push({ $: { "android:name": permission } });
      }
    }

    const application = manifest.application[0];
    application.$ = {
      ...application.$,
      "android:extractNativeLibs": "true",
    };
    application.service = application.service || [];
    let service = application.service.find((item) => item.$?.["android:name"] === SERVICE);
    if (!service) {
      service = { $: { "android:name": SERVICE } };
      application.service.push(service);
    }
    service.$ = {
      ...service.$,
      "android:name": SERVICE,
      "android:exported": "false",
      "android:foregroundServiceType": "specialUse",
      "android:permission": "android.permission.BIND_VPN_SERVICE",
    };
    service["intent-filter"] = [{
      action: [{ $: { "android:name": "android.net.VpnService" } }],
    }];
    service.property = [{
      $: {
        "android:name": "android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE",
        "android:value": "vpn",
      },
    }];
    return config;
  });
}

function withZenoGradle(config) {
  return withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;
    if (!contents.includes("src/main/libs/libbox.aar")) {
      contents = contents.replace(
        "dependencies {",
        'dependencies {\n    implementation files("src/main/libs/libbox.aar")',
      );
    }
    contents = contents.replace(
      "useLegacyPackaging enableLegacyPackaging.toBoolean()",
      "useLegacyPackaging true",
    );
    if (!contents.includes('pickFirsts += ["**/libbox.so", "**/libc++_shared.so"]')) {
      contents = contents.replace(
        "useLegacyPackaging true",
        'useLegacyPackaging true\n            pickFirsts += ["**/libbox.so", "**/libc++_shared.so"]',
      );
    }
    if (!contents.includes('resources.excludes += ["META-INF/**"')) {
      contents = contents.replace(
        "    androidResources {",
        '    resources.excludes += ["META-INF/**", "**/*.kotlin_metadata", "**/*.kotlin_module", "**/*.kotlin_builtins"]\n\n    androidResources {',
      );
    }
    config.modResults.contents = contents;
    return config;
  });
}

function withZenoPackage(config) {
  return withMainApplication(config, (config) => {
    let contents = config.modResults.contents;
    const hasZenoPackage = contents.includes("new com.zeno.vpn.ZenoVpnPackage()") || contents.includes("add(com.zeno.vpn.ZenoVpnPackage())");
    if (!hasZenoPackage) {
      const marker = "// add(MyReactNativePackage())";
      if (contents.includes(marker)) {
        contents = contents.replace(marker, "add(new com.zeno.vpn.ZenoVpnPackage())");
      } else {
        contents = contents.replace(
          "PackageList(this).packages.apply {",
          "PackageList(this).packages.apply {\n          add(com.zeno.vpn.ZenoVpnPackage())",
        );
      }
    }
    config.modResults.contents = contents;
    return config;
  });
}

const withZenoVpn = (config) => {
  config = withZenoFiles(config);
  config = withZenoManifest(config);
  config = withZenoGradle(config);
  config = withZenoPackage(config);
  return config;
};

module.exports = createRunOncePlugin(withZenoVpn, "with-zenovpn-vpn", "1.0.0");
