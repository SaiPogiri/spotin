plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Public-only build config passed via environment variables or Gradle properties.
// Never commit API keys, keystores, or signing passwords.
val backendEndpoint = (System.getenv("SPOTIN_BACKEND_ENDPOINT")
    ?: project.findProperty("SPOTIN_BACKEND_ENDPOINT") as? String
    ?: "").trim()
val backendProjectId = (System.getenv("SPOTIN_BACKEND_PROJECT_ID")
    ?: project.findProperty("SPOTIN_BACKEND_PROJECT_ID") as? String
    ?: "").trim()
val backendDatabaseId = (System.getenv("SPOTIN_BACKEND_DATABASE_ID")
    ?: project.findProperty("SPOTIN_BACKEND_DATABASE_ID") as? String
    ?: "6b2560ea0007d621f443").trim()

fun readPublicProp(key: String, default: String): String =
    (System.getenv(key) ?: project.findProperty(key) as? String ?: default).trim()

fun readBoolProp(key: String, default: Boolean): Boolean {
    val raw = readPublicProp(key, if (default) "true" else "false").lowercase()
    return raw == "true" || raw == "1" || raw == "yes"
}

val releaseKeystorePath = System.getenv("ANDROID_KEYSTORE_PATH")?.trim().orEmpty()
val releaseKeystorePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")?.trim().orEmpty()
val releaseKeyAlias = System.getenv("ANDROID_KEY_ALIAS")?.trim().orEmpty()
val releaseKeyPassword = System.getenv("ANDROID_KEY_PASSWORD")?.trim().orEmpty()
val hasReleaseSigning =
    releaseKeystorePath.isNotEmpty() &&
        file(releaseKeystorePath).exists() &&
        releaseKeystorePassword.isNotEmpty() &&
        releaseKeyAlias.isNotEmpty() &&
        releaseKeyPassword.isNotEmpty()

fun String.escapeForBuildConfig(): String =
    replace("\\", "\\\\").replace("\"", "\\\"")

android {
    namespace = "com.spotin.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.spotin.app"
        minSdk = 24
        targetSdk = 35
        val ciBuildNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull()?.coerceAtLeast(1) ?: 1
        versionCode = ciBuildNumber
        versionName = "1.0.${ciBuildNumber}"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }

        buildConfigField(
            "String",
            "BACKEND_ENDPOINT",
            "\"${backendEndpoint.escapeForBuildConfig()}\""
        )
        buildConfigField(
            "String",
            "BACKEND_PROJECT_ID",
            "\"${backendProjectId.escapeForBuildConfig()}\""
        )
        buildConfigField(
            "String",
            "BACKEND_DATABASE_ID",
            "\"${backendDatabaseId.escapeForBuildConfig()}\""
        )
        buildConfigField("String", "APP_NAME", "\"${readPublicProp("SPOTIN_APP_NAME", "Spotin").escapeForBuildConfig()}\"")
        buildConfigField("String", "APP_TAGLINE", "\"${readPublicProp("SPOTIN_APP_TAGLINE", "Discover. Rate. Gather.").escapeForBuildConfig()}\"")
        buildConfigField("String", "COMPANY_LEGAL_NAME", "\"${readPublicProp("SPOTIN_COMPANY_LEGAL_NAME", "Spotin").escapeForBuildConfig()}\"")
        buildConfigField("String", "SUPPORT_EMAIL", "\"${readPublicProp("SPOTIN_SUPPORT_EMAIL", "").escapeForBuildConfig()}\"")
        buildConfigField("String", "PUBLIC_APP_URL", "\"${readPublicProp("SPOTIN_PUBLIC_APP_URL", "https://spotin.spotinmyapps.workers.dev").escapeForBuildConfig()}\"")
        buildConfigField("String", "PRIVACY_URL", "\"${readPublicProp("SPOTIN_PRIVACY_URL", "").escapeForBuildConfig()}\"")
        buildConfigField("String", "TERMS_URL", "\"${readPublicProp("SPOTIN_TERMS_URL", "").escapeForBuildConfig()}\"")
        buildConfigField("String", "DATA_PROVIDER", "\"${readPublicProp("SPOTIN_DATA_PROVIDER", "appwrite").escapeForBuildConfig()}\"")
        buildConfigField("String", "AUTH_PROVIDER", "\"${readPublicProp("SPOTIN_AUTH_PROVIDER", "appwrite").escapeForBuildConfig()}\"")
        buildConfigField("String", "AI_PROVIDER", "\"${readPublicProp("SPOTIN_AI_PROVIDER", "workers-ai").escapeForBuildConfig()}\"")
        buildConfigField("String", "MAP_PROVIDER", "\"${readPublicProp("SPOTIN_MAP_PROVIDER", "google-maps-intent").escapeForBuildConfig()}\"")
        buildConfigField("String", "AI_ENDPOINT", "\"${readPublicProp("SPOTIN_AI_ENDPOINT", "").escapeForBuildConfig()}\"")
        buildConfigField("Boolean", "ENABLE_AI_CHAT", readBoolProp("SPOTIN_ENABLE_AI_CHAT", true).toString())
        buildConfigField("Boolean", "ENABLE_PRIVATE_EVENTS", readBoolProp("SPOTIN_ENABLE_PRIVATE_EVENTS", true).toString())
        buildConfigField("Boolean", "ENABLE_PROMOTED_BADGES", readBoolProp("SPOTIN_ENABLE_PROMOTED_BADGES", true).toString())
        buildConfigField("Boolean", "ENABLE_ANALYTICS", readBoolProp("SPOTIN_ENABLE_ANALYTICS", false).toString())
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = file(releaseKeystorePath)
                storePassword = releaseKeystorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            applicationIdSuffix = ""
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")

    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")

    implementation("androidx.navigation:navigation-compose:2.8.5")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("androidx.browser:browser:1.8.0")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
