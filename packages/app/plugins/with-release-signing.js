const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Firma el APK release con la clave propia de Dehesa cuando están las propiedades LAURE_UPLOAD_*
 * (en ~/.gradle/gradle.properties, fuera del repo). Sin ellas firma con la clave de debug.
 * Importante: los celulares solo actualizan encima si el APK nuevo está firmado con la misma clave.
 */
module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes('LAURE_UPLOAD_STORE_FILE')) return cfg;
    gradle = gradle.replace(
      /signingConfigs\s*\{/,
      `signingConfigs {
        release {
            if (project.hasProperty('LAURE_UPLOAD_STORE_FILE')) {
                storeFile file(LAURE_UPLOAD_STORE_FILE)
                storePassword LAURE_UPLOAD_STORE_PASSWORD
                keyAlias LAURE_UPLOAD_KEY_ALIAS
                keyPassword LAURE_UPLOAD_KEY_PASSWORD
            }
        }`,
    );
    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
      `$1signingConfig project.hasProperty('LAURE_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`,
    );
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
