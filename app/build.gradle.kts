plugins { id("com.android.application"); id("org.jetbrains.kotlin.android"); id("org.jetbrains.kotlin.plugin.compose") }

// CI passes an explicit keystore path and credentials. Local builds without these
// environment variables continue to use Android Gradle Plugin's normal debug key.
val ciKeystorePath = System.getenv("SOCIAL_UPLOAD_KEYSTORE_PATH")
val ciKeystorePassword = System.getenv("SOCIAL_UPLOAD_KEYSTORE_PASSWORD")
val ciKeyAlias = System.getenv("SOCIAL_UPLOAD_KEY_ALIAS")
val ciKeyPassword = System.getenv("SOCIAL_UPLOAD_KEY_PASSWORD")

android {
    namespace = "com.socialupload.pro.v5"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.socialupload.pro.v5"
        minSdk = 26
        targetSdk = 35
        versionCode = 5
        versionName = "5.0.0-alpha"
    }
    buildFeatures { compose = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    if (!ciKeystorePath.isNullOrBlank()) {
        signingConfigs {
            create("ciDebug") {
                storeFile = file(ciKeystorePath)
                storePassword = requireNotNull(ciKeystorePassword) { "Missing SOCIAL_UPLOAD_KEYSTORE_PASSWORD" }
                keyAlias = requireNotNull(ciKeyAlias) { "Missing SOCIAL_UPLOAD_KEY_ALIAS" }
                keyPassword = requireNotNull(ciKeyPassword) { "Missing SOCIAL_UPLOAD_KEY_PASSWORD" }
            }
        }
        buildTypes {
            getByName("debug") {
                signingConfig = signingConfigs.getByName("ciDebug")
            }
        }
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.work:work-runtime-ktx:2.10.0")
    implementation("com.google.android.gms:play-services-auth:22.0.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    testImplementation("junit:junit:4.13.2")
}
