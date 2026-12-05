# Постійний підпис / Permanent signing

Release certificate SHA-256 (existing Apologists project):
`1d051a46bd06fa09612471299cee6191513ad948f0e37019f462a11b5096e4fd`

Use the existing private keystore. Configure these repository Actions secrets or permitted organization secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Never commit keys, passwords or keystores to this repository. The workflow refuses to publish if the secrets are missing or the APK/AAB certificate differs from the pinned certificate. Keep an independent secure backup of the original keystore. Earlier test APKs may have a different debug certificate; this signed beta is the baseline for subsequent official updates. Google Play App Signing may use a separate distribution certificate.

## First release / Перший реліз

The signing secrets of another repository are not automatically available to this repository. If the signing job reports missing secrets, use the original secure keystore backup and enter the four values in [repository Actions secrets](https://github.com/famous37/tertullian-android/settings/secrets/actions). Use the original alias and passwords; the keystore secret must contain the single-line Base64 encoding of the original keystore. Never paste these values into issues, commits or build logs. The pinned SHA-256 above is public and cannot be used to recover the private key. Then start **Run workflow** from the [Actions page](https://github.com/famous37/tertullian-android/actions/workflows/bootstrap.yml) on main. Only the verified signed APK and AAB are published; debug artifacts are test-only. The workflow builds committed icon assets so the release tag identifies the exact source used for the binaries.
