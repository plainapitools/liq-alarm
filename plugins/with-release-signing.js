// Signs release builds with a real keystore when LIQ_STORE_FILE / LIQ_STORE_PASSWORD / LIQ_KEY_ALIAS / LIQ_KEY_PASSWORD
// are set in gradle properties (e.g. ~/.gradle/gradle.properties). Otherwise falls back to the debug key.
// Survives `expo prebuild --clean` because it re-patches android/app/build.gradle each time.
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins')

// R8 minify strips androidx.work's Room database (WorkDatabase_Impl) and crashes at launch, so keep it off.
const noMinify = (config) =>
  withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((p) => p.key !== 'android.enableMinifyInReleaseBuilds')
    c.modResults.push({ type: 'property', key: 'android.enableMinifyInReleaseBuilds', value: 'false' })
    return c
  })

module.exports = (config) =>
  withAppBuildGradle(noMinify(config), (c) => {
    let g = c.modResults.contents
    if (g.includes('LIQ_STORE_FILE')) return c
    g = g.replace(
      /signingConfigs \{/,
      `signingConfigs {
        release {
            if (findProperty('LIQ_STORE_FILE')) {
                storeFile file(findProperty('LIQ_STORE_FILE'))
                storePassword findProperty('LIQ_STORE_PASSWORD')
                keyAlias findProperty('LIQ_KEY_ALIAS')
                keyPassword findProperty('LIQ_KEY_PASSWORD')
            }
        }`,
    )
    g = g.replace(
      /(release \{\s*\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/,
      `$1signingConfig findProperty('LIQ_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`,
    )
    c.modResults.contents = g
    return c
  })
