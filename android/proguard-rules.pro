# Applied to the app when it minifies. The Suprema SDK is already obfuscated with R8; keep its public
# surface and the Retrofit/Gson models it reflects on.
-keep class com.mocainc.** { *; }
-keep interface com.mocainc.** { *; }
-keep class au.com.ark360.biostarair.** { *; }
-dontwarn com.mocainc.**
-keepattributes Signature, *Annotation*, InnerClasses, EnclosingMethod
