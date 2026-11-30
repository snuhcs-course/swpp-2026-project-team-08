// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: Android 번들 및 네이티브 모듈의 한글 경로 통일
// AI-generated with GPT-6, 2026-11-18, reviewed by Seoyeon Heo
// Changed: 스플래시 아이콘 설정
// AI-generated with Claude Fable 5.2, 2026-11-29, reviewed by Luna Kim
// Changed: EAS 빌드에서 Firebase 설정 파일 경로를 환경 변수로 지정
const { withAppBuildGradle, withSettingsGradle } = require('expo/config-plugins');

module.exports = ({ config }) => {
  // EAS Build receives the git-ignored Firebase files as file environment variables.
  config.android = {
    ...config.android,
    googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? config.android?.googleServicesFile,
  };
  config.ios = {
    ...config.ios,
    googleServicesFile: process.env.GOOGLE_SERVICE_INFO_PLIST ?? config.ios?.googleServicesFile,
  };
  config.plugins = [
    ...(config.plugins ?? []),
    ['expo-splash-screen', {
      image: './assets/icon.png',
      imageWidth: 200,
      backgroundColor: '#F0F7FF',
    }],
  ];
  config = withSettingsGradle(config, (androidConfig) => {
    const marker = "// Normalize macOS project paths for AGP prefab mappings.";
    if (!androidConfig.modResults.contents.includes(marker)) {
      androidConfig.modResults.contents += `
${marker}
if (System.getProperty("os.name").toLowerCase().contains("mac")) {
    rootProject.children.each { descriptor ->
        descriptor.projectDir = new File(java.text.Normalizer.normalize(
            descriptor.projectDir.absolutePath, java.text.Normalizer.Form.NFC))
    }
}
`;
    }
    return androidConfig;
  });
  return withAppBuildGradle(config, (androidConfig) => {
    const original = "require('expo/scripts/resolveAppEntry')";
    const canonical = "process.argv[1] = require('fs').realpathSync.native(process.argv[1]); "
      + original;
    const contents = androidConfig.modResults.contents;

    // macOS Java paths can be NFC while Node's cwd uses decomposed Unicode.
    // Resolve through the filesystem before Expo derives the absolute entry path.
    if (!contents.includes(canonical)) {
      if (!contents.includes(original)) {
        throw new Error('Expo Android entry resolver was not found in app/build.gradle');
      }
      androidConfig.modResults.contents = contents.replace(original, canonical);
    }
    return androidConfig;
  });
};
