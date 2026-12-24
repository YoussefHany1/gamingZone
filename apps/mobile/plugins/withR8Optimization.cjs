/**
 * Expo config plugin for stable Android release builds:
 *  1. app/build.gradle - Expo/RN default R8 minify with optimized preset
 *  2. proguard-rules.pro - preserve React Native/Expo/Kotlin reflection rules
 *  3. local release signing - environment-provided keystore only; no debug fallback
 *
 * Uses expo/config-plugins APIs for safe, idempotent edits.
 */

const fs = require("node:fs");
const path = require("node:path");
const { withAppBuildGradle, withDangerousMod } = require("expo/config-plugins");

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

const PROGUARD_RULES = `# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# react-native-reanimated & react-native-worklets
-keep class com.swmansion.reanimated.** { *; }
-keep class com.swmansion.worklets.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# react-native-nitro-modules & react-native-mmkv
-keep class com.margelo.nitro.** { *; }
-keep class * extends com.margelo.nitro.core.HybridObject { *; }

# Add any project specific keep options here:

-keep,allowobfuscation @interface com.facebook.proguard.annotations.DoNotStrip
-keep @com.facebook.proguard.annotations.DoNotStrip class *
-keepclassmembers class * {
  @com.facebook.proguard.annotations.DoNotStrip *;
}
-keep @com.facebook.proguard.annotations.DoNotStripAny class * {
  *;
}
-keep @com.facebook.jni.annotations.DoNotStrip class *
-keepclassmembers class * {
  @com.facebook.jni.annotations.DoNotStrip *;
}
-keep @com.facebook.jni.annotations.DoNotStripAny class * {
  *;
}
-keep class * implements com.facebook.react.bridge.JavaScriptModule { *; }
-keep class * implements com.facebook.react.bridge.NativeModule { *; }
-keep class * implements com.facebook.react.ReactPackage { *; }
-keep @com.facebook.react.module.annotations.ReactModule class * { *; }
-keepclassmembers,includedescriptorclasses class * { native <methods>; }
-keepclassmembers class *  { @com.facebook.react.uimanager.annotations.ReactProp <methods>; }
-keepclassmembers class *  { @com.facebook.react.uimanager.annotations.ReactPropGroup <methods>; }
-dontwarn com.facebook.react.**
-keep,includedescriptorclasses class com.facebook.react.bridge.** { *; }
-keep,includedescriptorclasses class com.facebook.react.turbomodule.core.** { *; }
-keep,includedescriptorclasses class com.facebook.react.internal.turbomodule.core.** { *; }
-keep class com.facebook.jni.** { *; }
-keep class sun.misc.Unsafe { *; }
-dontwarn java.nio.file.*
-dontwarn org.codehaus.mojo.animal_sniffer.IgnoreJRERequirement
-dontwarn okio.**
-keep,allowobfuscation @interface com.facebook.yoga.annotations.DoNotStrip
-keep @com.facebook.yoga.annotations.DoNotStrip class *
-keepclassmembers class * {
  @com.facebook.yoga.annotations.DoNotStrip *;
}
-keep public class com.facebook.imageutils.** {
  public *;
}
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-keep class kotlin.Metadata { *; }
-keep class kotlin.reflect.jvm.internal.** { *; }

# Expo Modules (core, autolinking package list, Kotlin modules, views, records, shared objects)
-keep public class expo.modules.ExpoModulesPackageList { *; }
-keep class expo.modules.** { *; }
-keep class * extends expo.modules.kotlin.modules.Module { *; }
-keep class * extends expo.modules.kotlin.views.ViewManagerWrapperDelegate { *; }
-keep class * implements expo.modules.kotlin.records.Record { *; }
-keep class * extends expo.modules.kotlin.sharedobjects.SharedObject { *; }
-keepclassmembers class * {
  @expo.modules.kotlin.records.Field <fields>;
  @expo.modules.kotlin.records.Field <methods>;
}
-keep class * extends expo.modules.core.BasePackage { *; }
-keep class * implements expo.modules.core.interfaces.Package { *; }

-keepclassmembers public class com.facebook.react.ReactActivityDelegate {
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
-keep class com.squareup.zstd.** { *; }
-keep class com.facebook.animated.gif.GifImageDecoder { public <init>(...); }
-keep class com.facebook.animated.webp.WebPImageDecoder { public <init>(...); }
`;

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
      fs.writeFileSync(rulesPath, `${PROGUARD_RULES}\n`);
      return modConfig;
    },
  ]);

const withR8Optimization = (config) => withProguardRules(withR8BuildGradle(config));

module.exports = withR8Optimization;
