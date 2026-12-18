@echo off
setlocal
set DIR=%~dp0
if exist "%DIR%gradle\wrapper\gradle-wrapper.jar" (
    java -jar "%DIR%gradle\wrapper\gradle-wrapper.jar" %*
    exit /b %ERRORLEVEL%
)
where gradle >nul 2>nul
if %ERRORLEVEL%==0 (
    gradle %*
    exit /b %ERRORLEVEL%
)
echo Gradle is not installed and gradle-wrapper.jar is missing.
echo Open this folder in Android Studio or run via GitHub Actions (.github/workflows/build-android.yml).
exit /b 1
