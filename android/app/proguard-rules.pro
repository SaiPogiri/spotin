# Spotin R8 / ProGuard rules
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# App models & public config
-keep class com.spotin.app.model.** { *; }
-keep class com.spotin.app.config.** { *; }
-keep class com.spotin.app.data.AuthSession { *; }
-keep enum com.spotin.app.data.UserRole { *; }

# JSON / networking / image loading
-keep class org.json.** { *; }
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn coil.**
-dontwarn javax.annotation.**
-dontwarn org.conscrypt.**
-dontwarn org.openjsse.**
-dontwarn org.bouncycastle.**

# Preserve Compose Runtime metadata
-keep class androidx.compose.runtime.** { *; }

