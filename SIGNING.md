# Постійний підпис / Permanent signing

This application (ua.famous37.tertullian) has its own dedicated release key, established before its first official signed release on 2026-12-05. Do not use the key of any other application.

- Key alias: `tertullian-release`
- Keystore format: JKS
- Public certificate SHA-256: `2a1ceb04f8cdba238ba6df852a5685cb3c78a4206ccb32a53c17cdf33321b696`

Configure the four repository Actions secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Use the dedicated Tertullian keystore and its corresponding passwords. Never commit the private key, Base64, or passwords. Keep encrypted offline backups of the keystore and separately secured passwords. The workflow refuses to publish when the certificate differs from the pinned value or the secrets are invalid.

Set the values in [repository Actions secrets](https://github.com/famous37/tertullian-android/settings/secrets/actions), then run [the release workflow](https://github.com/famous37/tertullian-android/actions/workflows/bootstrap.yml) on main. Only verified signed APK and AAB are published; debug artifacts are test-only and may require uninstalling an earlier test build before installing the official APK. Export bookmarks before uninstalling. Google Play App Signing may use a separate distribution certificate. All official GitHub updates must retain this Tertullian certificate.
