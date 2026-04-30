#!/usr/bin/env node
import path from 'path';
import os from 'os';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import { spawn, execSync } from 'child_process';
import {
  Config,
  JdkHelper,
  AndroidSdkTools,
  GradleWrapper,
  KeyTool,
  TwaManifest,
  TwaGenerator,
  ConsoleLog,
} from '@bubblewrap/core';
import { AndroidSdkToolsInstaller } from '@bubblewrap/cli/dist/lib/AndroidSdkToolsInstaller.js';

const HOME = os.homedir();
// Resolve JDK from JAVA_HOME / current `java` binary (Nix-installed GraalVM JDK 19).
function resolveSystemJdk() {
  if (process.env.JAVA_HOME && existsSync(path.join(process.env.JAVA_HOME, 'bin', 'java'))) {
    return process.env.JAVA_HOME;
  }
  try {
    const javaBin = execSync('readlink -f "$(command -v java)"', { encoding: 'utf-8' }).trim();
    if (javaBin) return path.dirname(path.dirname(javaBin));
  } catch { /* fall through */ }
  throw new Error('Could not resolve JDK. Set JAVA_HOME or BUBBLEWRAP_JDK_PATH.');
}
const JDK_PATH = process.env.BUBBLEWRAP_JDK_PATH || resolveSystemJdk();
const SDK_PATH = path.join(HOME, '.bubblewrap/android_sdk');
const TWA_DIR = path.resolve('./twa');
const KEYSTORE_PATH = path.resolve('./android.keystore');
// PKCS12 (JDK 9+ default) requires the key password to match the keystore password.
// Override these via env vars for production builds.
const KEYSTORE_PASSWORD = process.env.APK_KEYSTORE_PASSWORD || 'usdtmarket-2026';
const KEY_PASSWORD = process.env.APK_KEY_PASSWORD || KEYSTORE_PASSWORD;
const KEY_ALIAS = process.env.APK_KEY_ALIAS || 'usdtmarket';

const HOST = 'market-tracker-alexrai3221.replit.app';
const SOURCE_MANIFEST_URL = process.env.SOURCE_MANIFEST_URL ||
  `https://${process.env.REPLIT_DEV_DOMAIN}/manifest.webmanifest`;
const PUBLIC_OUT = path.resolve('../../artifacts/usdtmarket/public/usdtmarket.apk');

const log = new ConsoleLog();

class SilentPrompt {
  async printMessage(m) { console.log('[bubblewrap]', m); }
  async promptInput() { throw new Error('No interactive prompts in scripted build'); }
  async promptChoice() { throw new Error('No interactive prompts in scripted build'); }
  async promptPassword() { throw new Error('No interactive prompts in scripted build'); }
  async promptConfirm() { return true; }
  async downloadFile(url, filename) {
    console.log('[download]', url, '->', filename);
    await fs.mkdir(path.dirname(filename), { recursive: true });
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(filename, buf);
  }
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    console.log(`[run] ${cmd} ${args.join(' ')}`);
    const child = spawn(cmd, args, { stdio: 'inherit', ...opts });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited with code ${code}`));
    });
    child.on('error', reject);
  });
}

async function ensureJdk() {
  if (!existsSync(JDK_PATH) || !existsSync(path.join(JDK_PATH, 'bin', 'java'))) {
    throw new Error(
      `No usable JDK at ${JDK_PATH}. Install one (e.g. via Nix) and set JAVA_HOME or BUBBLEWRAP_JDK_PATH.`,
    );
  }
  console.log('[ok] Using system JDK at', JDK_PATH);
}

async function ensureAndroidSdk() {
  const cmdlinePath = path.join(SDK_PATH, 'tools', 'bin', 'sdkmanager');
  if (existsSync(cmdlinePath)) {
    console.log('[ok] Android SDK command-line tools already installed at', SDK_PATH);
    return;
  }
  console.log('Installing Android SDK command-line tools to', SDK_PATH);
  await fs.mkdir(SDK_PATH, { recursive: true });
  const installer = new AndroidSdkToolsInstaller(process, new SilentPrompt());
  await installer.install(SDK_PATH);
}

async function acceptSdkLicenses(jdkHelper) {
  const licDir = path.join(SDK_PATH, 'licenses');
  if (existsSync(path.join(licDir, 'android-sdk-license'))) {
    console.log('[ok] SDK licenses already accepted');
    return;
  }
  await fs.mkdir(licDir, { recursive: true });
  await fs.writeFile(path.join(licDir, 'android-sdk-license'),
    '\n8933bad161af4178b1185d1a37fbf41ea5269c55\nd56f5187479451eabf01fb78af6dfcb131a6481e\n24333f8a63b6825ea9c5514f83c2829b004d1fee\n');
  await fs.writeFile(path.join(licDir, 'android-sdk-preview-license'),
    '\n84831b9409646a918e30573bab4c9c91346d8abd\n');
  await fs.writeFile(path.join(licDir, 'android-googletv-license'),
    '\n601085b94cd77f0b54ff86406957099ebe79c4d6\n');
  await fs.writeFile(path.join(licDir, 'android-sdk-arm-dbt-license'),
    '\n859f317696f67ef3d7f30a50a5560e7834b43903\n');
  await fs.writeFile(path.join(licDir, 'google-gdk-license'),
    '\n33b6a2b64607f11b759f320ef9dff4ae5c47d97a\n');
  await fs.writeFile(path.join(licDir, 'mips-android-sysimage-license'),
    '\ne9acab5b5fbb560a72cfaecce8946896ff6aab9d\n');
  console.log('[ok] Wrote SDK license acceptance files');
}

async function buildTwaManifest() {
  const tmf = path.resolve('./twa-manifest.json');
  if (existsSync(tmf)) {
    console.log('[ok] twa-manifest.json already exists');
    return;
  }
  console.log('Fetching web manifest from', SOURCE_MANIFEST_URL);
  const tm = await TwaManifest.fromWebManifest(SOURCE_MANIFEST_URL);
  // Override fields for the production target
  tm.host = HOST;
  tm.packageId = 'app.usdtmarket.twa';
  tm.name = 'USDTMarket';
  tm.launcherName = 'USDTMarket';
  tm.startUrl = '/?source=apk';
  // Icons are embedded into the APK at build time; use the dev URL where they're served
  // with the correct image/png content-type. Final TWA targets the production HOST.
  const ICON_HOST = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : `https://${HOST}`;
  tm.iconUrl = `${ICON_HOST}/icons/icon-512.png`;
  tm.maskableIconUrl = `${ICON_HOST}/icons/icon-maskable-512.png`;
  tm.webManifestUrl = new URL(`${ICON_HOST}/manifest.webmanifest`);
  tm.fullScopeUrl = new URL(`https://${HOST}/`);
  tm.signingKey = { path: KEYSTORE_PATH, alias: KEY_ALIAS };
  tm.appVersionCode = 1;
  tm.appVersionName = '1.0.0';
  tm.fallbackType = 'customtabs';
  tm.enableNotifications = false;
  tm.enableSiteSettingsShortcut = true;
  tm.isChromeOSOnly = false;
  tm.isMetaQuest = false;
  tm.minSdkVersion = 21;
  tm.orientation = 'default';
  tm.display = 'standalone';
  tm.shortcuts = [];
  tm.additionalTrustedOrigins = [];
  tm.retainedBundles = [];
  await tm.saveToFile(tmf);
  console.log('[ok] Wrote', tmf);
}

async function generateAndroidProject() {
  if (existsSync(path.join(TWA_DIR, 'app', 'build.gradle'))) {
    console.log('[ok] Android project already scaffolded');
    return;
  }
  await fs.mkdir(TWA_DIR, { recursive: true });
  const tm = await TwaManifest.fromFile('./twa-manifest.json');
  const gen = new TwaGenerator();
  await gen.createTwaProject(TWA_DIR, tm, log);
  console.log('[ok] Generated Android project at', TWA_DIR);
}

async function ensureKeystore(jdkHelper) {
  if (existsSync(KEYSTORE_PATH)) {
    console.log('[ok] Keystore already exists at', KEYSTORE_PATH);
    return;
  }
  const kt = new KeyTool(jdkHelper, log);
  await kt.createSigningKey({
    path: KEYSTORE_PATH,
    alias: KEY_ALIAS,
    password: KEYSTORE_PASSWORD,
    keypassword: KEY_PASSWORD,
    fullName: 'USDTMarket',
    organizationalUnit: 'USDTMarket',
    organization: 'USDTMarket',
    country: 'IN',
  }, false);
  console.log('[ok] Created keystore at', KEYSTORE_PATH);
}

async function installBuildTools(sdkTools) {
  const buildToolsPath = path.join(SDK_PATH, 'build-tools', '34.0.0');
  if (existsSync(buildToolsPath)) {
    console.log('[ok] build-tools 34.0.0 already installed');
    return;
  }
  console.log('Installing Android build-tools 34.0.0 (~500MB)...');
  await sdkTools.installBuildTools();
}

async function gradleBuild(sdkTools) {
  console.log('Running gradle assembleRelease (this may take several minutes)...');
  const gradle = new GradleWrapper(process, sdkTools, TWA_DIR);
  await gradle.assembleRelease();
}

async function signApk(sdkTools) {
  const releaseDir = path.join(TWA_DIR, 'app', 'build', 'outputs', 'apk', 'release');
  const unsignedApk = path.join(releaseDir, 'app-release-unsigned.apk');

  if (!existsSync(unsignedApk)) {
    throw new Error(`Expected unsigned APK at ${unsignedApk}`);
  }

  const alignedApk = path.join(releaseDir, 'app-release-aligned.apk');
  console.log('Aligning APK...');
  await sdkTools.zipalign(unsignedApk, alignedApk);

  const signedApk = path.join(releaseDir, 'app-release-signed.apk');
  console.log('Signing APK...');
  await sdkTools.apksigner(KEYSTORE_PATH, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD,
    alignedApk, signedApk);

  await fs.mkdir(path.dirname(PUBLIC_OUT), { recursive: true });
  await fs.copyFile(signedApk, PUBLIC_OUT);
  const stat = await fs.stat(PUBLIC_OUT);
  console.log('[done] APK written to', PUBLIC_OUT, `(${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
}

async function main() {
  console.log('=== USDTMarket APK build ===');
  console.log('JDK:', JDK_PATH);
  console.log('Android SDK:', SDK_PATH);
  console.log('TWA dir:', TWA_DIR);
  console.log('Output:', PUBLIC_OUT);
  console.log();

  const stage = process.argv[2] || 'all';

  if (stage === 'jdk' || stage === 'all') await ensureJdk();
  if (stage === 'sdk' || stage === 'all') await ensureAndroidSdk();

  const config = new Config(JDK_PATH, SDK_PATH);
  const jdkHelper = new JdkHelper(process, config);
  const sdkTools = await AndroidSdkTools.create(process, config, jdkHelper, log);

  if (stage === 'lic' || stage === 'all') await acceptSdkLicenses(jdkHelper);
  if (stage === 'manifest' || stage === 'all') await buildTwaManifest();
  if (stage === 'scaffold' || stage === 'all') await generateAndroidProject();
  if (stage === 'keystore' || stage === 'all') await ensureKeystore(jdkHelper);
  if (stage === 'tools' || stage === 'all') await installBuildTools(sdkTools);
  if (stage === 'gradle' || stage === 'all') await gradleBuild(sdkTools);
  if (stage === 'sign' || stage === 'all') await signApk(sdkTools);

  console.log('=== DONE ===');
}

main().catch((e) => { console.error(e); process.exit(1); });
