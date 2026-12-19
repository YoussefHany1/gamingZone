/**
 * Expo config plugin to optimize Android release builds:
 *  1. gradle.properties → R8 + resource shrinking enabled
 *  2. app/build.gradle → ProGuard optimized rules + minify/shrink from properties
 *  3. proguard-rules.pro → React/Expo keep rules without system-method overrides
 *  4. local release signing → environment-provided keystore only; no debug fallback
 *
 * Uses expo/config-plugins APIs for safe, idempotent edits.
 */

const fs = require("node:fs");
const path = require("node:path");
const {
  withGradleProperties,
  withAppBuildGradle,
  withDangerousMod,
} = require("expo/config-plugins");

const RELEASE_SIGNING_CONFIG_LINES = [
  '            def localKeystore = System.getenv("ANDROID_KEYSTORE")',
  "            if (localKeystore != null) {",
  "                signingConfig signingConfigs.release",
  "            }",
];

const RELEASE_SIGNING_BLOCK_LINES = [
  "        release {",
  '            def localKeystore = System.getenv("ANDROID_KEYSTORE")',
  "            if (localKeystore != null) {",
  "                storeFile file(localKeystore)",
  '                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
  '                keyAlias System.getenv("ANDROID_KEY_ALIAS")',
  '                keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
  "            }",
  "        }",
];

const findBlockEnd = (lines, startIndex) => {
  let depth = 0;

  for (let i = startIndex; i < lines.length; i += 1) {
    for (const char of lines[i]) {
      if (char === "{") depth += 1;
      if (char === "}") depth -= 1;
    }
    if (depth === 0) return i;
  }

  return -1;
};

const ensureReleaseSigning = (contents, newline) => {
  const lines = contents.split(/\r?\n/);
  const buildTypesIndex = lines.findIndex((line) => /\bbuildTypes\s*\{/.test(line));

  if (buildTypesIndex < 0) return contents;

  const signingConfigsIndex = lines.findIndex((line) =>
    /\bsigningConfigs\s*\{/.test(line),
  );

  if (signingConfigsIndex >= 0) {
    const signingConfigsEnd = findBlockEnd(lines, signingConfigsIndex);
    const hasReleaseSigningConfig =
      signingConfigsEnd > signingConfigsIndex &&
      lines
        .slice(signingConfigsIndex + 1, signingConfigsEnd)
        .some((line) => /^\s*release\s*\{/.test(line));

    if (!hasReleaseSigningConfig && signingConfigsEnd > signingConfigsIndex) {
      lines.splice(signingConfigsEnd, 0, ...RELEASE_SIGNING_BLOCK_LINES);
    }
  }

  const updatedBuildTypesIndex = lines.findIndex((line) =>
    /\bbuildTypes\s*\{/.test(line),
  );
  const releaseIndex = lines.findIndex(
    (line, index) => index > updatedBuildTypesIndex && /^\s*release\s*\{/.test(line),
  );

  if (releaseIndex < 0) return lines.join(newline);

  const releaseEnd = findBlockEnd(lines, releaseIndex);
  if (releaseEnd < 0) return lines.join(newline);

  const releaseBody = lines
    .slice(releaseIndex + 1, releaseEnd)
    .filter((line) => !/^\s*signingConfig\s+signingConfigs\.debug\s*$/.test(line))
    .filter((line) => !/^\s*\/\/ Caution!/.test(line))
    .filter(
      (line) =>
        !/^\s*\/\/ see https:\/\/reactnative\.dev\/docs\/signed-apk-android\./.test(line),
    )
    .filter(
      (line) =>
        !/^\s*\/\/ Local override; EAS replaces signing credentials in cloud builds\./.test(
          line,
        ),
    );

  if (!releaseBody.some((line) => line.includes('System.getenv("ANDROID_KEYSTORE")'))) {
    releaseBody.unshift(...RELEASE_SIGNING_CONFIG_LINES);
  }

  lines.splice(releaseIndex + 1, releaseEnd - releaseIndex - 1, ...releaseBody);
  return lines.join(newline);
};

const PROGUARD_RULES = `-keepclassmembers public class com.facebook.react.ReactActivityDelegate {
  public *;
  protected *;
  private ReactDelegate mReactDelegate;
}
-keepclassmembers public class expo.modules.ReactActivityDelegateWrapper {
  protected ReactDelegate getReactDelegate();
}
-keepclassmembers public class com.facebook.react.ReactActivity {
  private final ReactActivityDelegate mDelegate;
}
-keepclassmembers public class com.facebook.react.ReactNativeHost {
  protected *;
}
-keepclassmembers public class expo.modules.ExpoModulesPackageList {
  public *;
}
-keepnames class * extends expo.modules.core.BasePackage
-keepnames class * implements expo.modules.core.interfaces.Package
-keep class com.squareup.zstd.** { *; }
-keep class com.facebook.animated.gif.GifImageDecoder { public <init>(...); }
-keep class com.facebook.animated.webp.WebPImageDecoder { public <init>(...); }
`;

const withR8GradleProperties = (config) =>
  withGradleProperties(config, (mod) => {
    mod.modResults["android.enableR8.fullMode"] = "true";
    mod.modResults["android.enableMinifyInReleaseBuilds"] = "true";
    mod.modResults["android.enableShrinkResourcesInReleaseBuilds"] = "true";
    return mod;
  });

const withR8BuildGradle = (config) =>
  withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;
    const newline = contents.includes("\r\n") ? "\r\n" : "\n";

    if (config.version) {
      contents = contents.replace(
        /versionName\s+["'][^"']+["']/,
        `versionName "${config.version}"`,
      );
    }

    contents = ensureReleaseSigning(contents, newline);
    contents = contents.replace(
      /getDefaultProguardFile\(["']proguard-android\.txt["']\)/g,
      'getDefaultProguardFile("proguard-android-optimize.txt")',
    );

    mod.modResults.contents = contents;
    return mod;
  });

const withProguardRules = (config) =>
  withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const rulesPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "proguard-rules.pro",
      );
      fs.writeFileSync(rulesPath, PROGUARD_RULES);
      return modConfig;
    },
  ]);

const withR8Optimization = (config) =>
  withProguardRules(withR8BuildGradle(withR8GradleProperties(config)));

module.exports = withR8Optimization;
