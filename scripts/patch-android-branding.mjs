import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const android = path.join(root, "android", "app", "src", "main");
const res = path.join(android, "res");
const ensureDir = (dir) => fs.mkdirSync(dir, { recursive: true });
const write = (relative, content) => {
  const target = path.join(res, relative);
  ensureDir(path.dirname(target));
  fs.writeFileSync(target, content);
};

const icon = (background = "#08090D") => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:fillColor="#E6B34F"
        android:pathData="M54,10 L98,96 L78,96 L54,50 L30,96 L10,96 Z" />
    <path android:fillColor="${background}"
        android:pathData="M54,59 L67,84 L41,84 Z" />
    <path android:fillColor="#E6B34F"
        android:pathData="M37,72 L71,72 L78,86 L30,86 Z" />
</vector>
`;

write("drawable/apex_launcher_foreground.xml", icon());
write("drawable/apex_splash_icon.xml", icon());
write("mipmap-anydpi-v26/ic_launcher.xml", `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/apex_launcher_background" />
    <foreground android:drawable="@drawable/apex_launcher_foreground" />
</adaptive-icon>
`);
write("mipmap-anydpi-v26/ic_launcher_round.xml", `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/apex_launcher_background" />
    <foreground android:drawable="@drawable/apex_launcher_foreground" />
</adaptive-icon>
`);
write("mipmap-anydpi/ic_launcher.xml", icon());
write("mipmap-anydpi/ic_launcher_round.xml", icon());

const stringsPath = path.join(res, "values", "strings.xml");
ensureDir(path.dirname(stringsPath));
let strings = fs.existsSync(stringsPath)
  ? fs.readFileSync(stringsPath, "utf8")
  : '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
if (/<string\s+name="app_name">[\s\S]*?<\/string>/.test(strings)) {
  strings = strings.replace(/<string\s+name="app_name">[\s\S]*?<\/string>/, '<string name="app_name">APEX STREAM</string>');
} else {
  strings = strings.replace("</resources>", '    <string name="app_name">APEX STREAM</string>\n</resources>');
}
fs.writeFileSync(stringsPath, strings);

const colorsPath = path.join(res, "values", "colors.xml");
let colors = fs.existsSync(colorsPath)
  ? fs.readFileSync(colorsPath, "utf8")
  : '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n</resources>\n';
const colorValues = {
  apex_launcher_background: "#08090D",
  apex_splash_background: "#08090D",
};
for (const [name, value] of Object.entries(colorValues)) {
  const pattern = new RegExp(`<color\\s+name="${name}">[\\s\\S]*?<\\/color>`);
  const element = `<color name="${name}">${value}</color>`;
  colors = pattern.test(colors) ? colors.replace(pattern, element) : colors.replace("</resources>", `    ${element}\n</resources>`);
}
fs.writeFileSync(colorsPath, colors);

const stylesPath = path.join(res, "values", "styles.xml");
if (!fs.existsSync(stylesPath)) throw new Error("Capacitor styles.xml was not generated.");
let styles = fs.readFileSync(stylesPath, "utf8");
const splashItems = {
  windowSplashScreenBackground: "@color/apex_splash_background",
  windowSplashScreenAnimatedIcon: "@drawable/apex_splash_icon",
  postSplashScreenTheme: "@style/AppTheme.NoActionBar",
};
const launchStyle = /<style\s+name="AppTheme\.NoActionBarLaunch"[^>]*>[\s\S]*?<\/style>/;
if (!launchStyle.test(styles)) {
  styles = styles.replace("</resources>", `    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">\n        <item name="windowSplashScreenBackground">@color/apex_splash_background</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/apex_splash_icon</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n    </style>\n</resources>`);
} else {
  styles = styles.replace(launchStyle, (block) => {
    let next = block;
    for (const [name, value] of Object.entries(splashItems)) {
      const pattern = new RegExp(`<item\\s+name="${name}">[\\s\\S]*?<\\/item>`);
      const item = `<item name="${name}">${value}</item>`;
      next = pattern.test(next) ? next.replace(pattern, item) : next.replace("</style>", `        ${item}\n    </style>`);
    }
    return next;
  });
}
fs.writeFileSync(stylesPath, styles);

const manifestPath = path.join(android, "AndroidManifest.xml");
if (!fs.existsSync(manifestPath)) throw new Error("AndroidManifest.xml was not generated.");
let manifest = fs.readFileSync(manifestPath, "utf8");
const appTag = /<application\b[^>]*>/;
if (!appTag.test(manifest)) throw new Error("Android manifest has no application element.");
manifest = manifest.replace(appTag, (tag) => {
  const set = (name, value, source) => {
    const pattern = new RegExp(`android:${name}="[^"]*"`);
    return pattern.test(source) ? source.replace(pattern, `android:${name}="${value}"`) : source.replace(/>$/, ` android:${name}="${value}">`);
  };
  let next = set("label", "@string/app_name", tag);
  next = set("icon", "@mipmap/ic_launcher", next);
  next = set("roundIcon", "@mipmap/ic_launcher_round", next);
  return next;
});
fs.writeFileSync(manifestPath, manifest);
console.log("Applied APEX STREAM launcher icon, adaptive icon, app label and Android 12+ splash branding.");
