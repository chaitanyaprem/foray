/**
 * withShareText — "Share to Foray" from any app.
 *
 * Adds an ACTION_SEND text/plain intent filter to the main activity, and has the activity turn such
 * an intent into a foray://share?text=… link before React Native sees it. The app then reads the
 * shared text like its other links (Linking), with no native module of its own.
 */
const { withAndroidManifest, withMainActivity } = require("@expo/config-plugins");

const KOTLIN = `
  // Text shared from another app (ACTION_SEND text/plain) becomes foray://share?text=…, which the
  // app reads like its other links.
  private fun shareAsLink(i: android.content.Intent?) {
    if (i == null || i.action != android.content.Intent.ACTION_SEND || i.type?.startsWith("text/") != true) return
    val t = i.getStringExtra(android.content.Intent.EXTRA_TEXT) ?: return
    val subj = i.getStringExtra(android.content.Intent.EXTRA_SUBJECT)
    val text = if (!subj.isNullOrBlank() && !t.contains(subj)) subj + "\\n" + t else t
    i.action = android.content.Intent.ACTION_VIEW
    i.data = android.net.Uri.parse("foray://share?text=" + android.net.Uri.encode(text))
  }

  override fun onNewIntent(intent: android.content.Intent) {
    shareAsLink(intent)
    super.onNewIntent(intent)
  }
`;

function withShareManifest(config) {
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application[0];
    const main = app.activity.find((a) => a.$["android:name"] === ".MainActivity");
    main["intent-filter"] = main["intent-filter"] || [];
    const has = main["intent-filter"].some((f) => (f.action || []).some((a) => a.$["android:name"] === "android.intent.action.SEND"));
    if (!has) main["intent-filter"].push({
      action: [{ $: { "android:name": "android.intent.action.SEND" } }],
      category: [{ $: { "android:name": "android.intent.category.DEFAULT" } }],
      data: [{ $: { "android:mimeType": "text/plain" } }],
    });
    return c;
  });
}

function withShareActivity(config) {
  return withMainActivity(config, (c) => {
    let src = c.modResults.contents;
    if (src.includes("shareAsLink")) return c;
    src = src.replace(/(override fun onCreate\(savedInstanceState: Bundle\?\) \{)/, "$1\n    shareAsLink(intent)");
    src = src.replace(/(override fun getMainComponentName\(\))/, KOTLIN.trimStart() + "\n  $1");
    if (!src.includes("shareAsLink(intent)\n")) throw new Error("withShareText: MainActivity.onCreate not found");
    c.modResults.contents = src;
    return c;
  });
}

module.exports = (config) => withShareActivity(withShareManifest(config));
