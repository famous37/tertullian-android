# Постійний підпис / Permanent signing

Release certificate SHA-256 (existing Apologists project):
`1d051a46bd06fa09612471299cee6191513ad948f0e37019f462a11b5096e4fd`

Use the existing private keystore. Configure these repository Actions secrets or permitted organization secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Never commit keys, passwords or keystores to this repository. The workflow refuses to publish if the secrets are missing or the APK/AAB certificate differs from the pinned certificate. Keep an independent secure backup of the original keystore. Earlier test APKs may have a different debug certificate; this signed beta is the baseline for subsequent official updates. Google Play App Signing may use a separate distribution certificate.
