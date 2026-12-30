import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EXT_DIR = path.join(ROOT_DIR, 'extension');
const FILTERS_DIR = path.join(ROOT_DIR, 'filters');
const SCRIPTS_DIR = path.join(ROOT_DIR, 'scripts');
const COMPILER_DIR = path.join(SCRIPTS_DIR, 'compiler');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OUT_DIR = path.join(DIST_DIR, 'shield');
const CACHE_DIR = path.join(DIST_DIR, 'cache');

const args = new Set(process.argv.slice(2));
const isFast = args.has('--fast');
const isUpdate = args.has('--update');
const isWatch = args.has('--watch');

function copyDirSync(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    fs.cpSync(src, dest, { recursive: true, force: true });
}

function addDevFeedbackPermission(manifestPath) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!manifest.permissions.includes('declarativeNetRequestFeedback')) {
        manifest.permissions.push('declarativeNetRequestFeedback');
    }
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}

function verifyBuild() {
    const manifestPath = path.join(OUT_DIR, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const checks = [
        [manifest.manifest_version === 3, 'manifest_version must be 3'],
        [manifest.short_name === 'Shield', 'short_name must be Shield'],
        [Array.isArray(manifest.declarative_net_request?.rule_resources) && manifest.declarative_net_request.rule_resources.length > 0, 'rule_resources must be non-empty'],
        [!fs.existsSync(path.join(OUT_DIR, 'report.html')), 'report.html must not exist'],
        [!fs.existsSync(path.join(OUT_DIR, 'managed_storage.json')), 'managed_storage.json must not exist'],
        [fs.existsSync(path.join(OUT_DIR, 'img', 'shield.svg')), 'img/shield.svg must exist'],
        [fs.existsSync(path.join(OUT_DIR, 'css', 'custom-theme.css')), 'css/custom-theme.css must exist'],
        [fs.existsSync(path.join(OUT_DIR, 'rulesets', 'main', 'personal-filters.json')), 'personal-filters.json must exist'],
        [fs.existsSync(path.join(OUT_DIR, 'rulesets', 'main', 'site-tweaks.json')), 'site-tweaks.json must exist'],
    ];
    for (const [ok, msg] of checks) {
        if (!ok) {
            throw new Error(`Post-build verification failed: ${msg}`);
        }
    }
}

function fastSync() {
    const start = Date.now();
    const outManifestPath = path.join(OUT_DIR, 'manifest.json');
    if (!fs.existsSync(outManifestPath) || !fs.existsSync(path.join(OUT_DIR, 'rulesets'))) {
        console.log('*** Shield: No existing rulesets found, running full build...');
        fullBuild();
        return;
    }

    const prevManifest = JSON.parse(fs.readFileSync(outManifestPath, 'utf8'));
    copyDirSync(EXT_DIR, OUT_DIR);
    fs.copyFileSync(path.join(ROOT_DIR, 'LICENSE.txt'), path.join(OUT_DIR, 'LICENSE.txt'));

    const nextManifest = JSON.parse(fs.readFileSync(outManifestPath, 'utf8'));
    if (prevManifest.declarative_net_request?.rule_resources) {
        nextManifest.declarative_net_request = prevManifest.declarative_net_request;
    }
    fs.writeFileSync(outManifestPath, JSON.stringify(nextManifest, null, 2) + '\n');
    addDevFeedbackPermission(outManifestPath);

    console.log(`✅ Shield fast-synced in ${Date.now() - start}ms → ${OUT_DIR}`);
}

function fullBuild() {
    const start = Date.now();
    if (isUpdate && fs.existsSync(CACHE_DIR)) {
        console.log('*** Shield: Clearing cached filter lists for fresh download...');
        fs.rmSync(CACHE_DIR, { recursive: true, force: true });
    }

    console.log('*** Shield: Copying extension files...');
    fs.rmSync(OUT_DIR, { recursive: true, force: true });
    copyDirSync(EXT_DIR, OUT_DIR);
    fs.copyFileSync(path.join(ROOT_DIR, 'LICENSE.txt'), path.join(OUT_DIR, 'LICENSE.txt'));

    console.log('*** Shield: Compiling DNR rulesets...');
    const stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shield-build-'));
    try {
        copyDirSync(COMPILER_DIR, stageDir);
        fs.copyFileSync(path.join(SCRIPTS_DIR, 'make-rulesets.js'), path.join(stageDir, 'make-rulesets.js'));
        fs.copyFileSync(path.join(SCRIPTS_DIR, 'rulesets.json'), path.join(stageDir, 'rulesets.json'));
        copyDirSync(path.join(SCRIPTS_DIR, 'scriptlets'), path.join(stageDir, 'scriptlets'));
        copyDirSync(FILTERS_DIR, path.join(stageDir, 'filters'));

        // Stage shared runtime files from extension/ (single source of truth)
        const sharedJs = [
            'arglist-parser.js',
            'jsonpath.js',
            'redirect-resources.js',
            'static-filtering-parser.js',
            'trusted-tokens.js',
            'ubo-parser.js',
            'urlskip.js',
            'utils.js',
            'punycode.js',
            'publicsuffix.js',
        ];
        for (const file of sharedJs) {
            const srcFile = path.join(EXT_DIR, 'js', file);
            if (fs.existsSync(srcFile)) {
                fs.copyFileSync(srcFile, path.join(stageDir, 'js', file));
            }
        }
        copyDirSync(path.join(EXT_DIR, 'js', 'resources'), path.join(stageDir, 'js', 'resources'));
        copyDirSync(path.join(EXT_DIR, 'js', 'offscreen'), path.join(stageDir, 'js', 'offscreen'));
        fs.copyFileSync(
            path.join(EXT_DIR, 'js', 'offscreen', 'regex-analyzer.js'),
            path.join(stageDir, 'js', 'regex-analyzer.js')
        );
        copyDirSync(path.join(EXT_DIR, 'lib', 'csstree'), path.join(stageDir, 'lib', 'csstree'));
        fs.copyFileSync(
            path.join(EXT_DIR, 'js', 'punycode.js'),
            path.join(stageDir, 'lib', 'punycode.js')
        );
        copyDirSync(path.join(EXT_DIR, 'lib', 'regexanalyzer'), path.join(stageDir, 'lib', 'regexanalyzer'));
        copyDirSync(path.join(EXT_DIR, 'lib', 'regexanalyzer'), path.join(stageDir, 'js', 'regexanalyzer'));

        execFileSync(
            process.execPath,
            ['--no-warnings', 'make-rulesets.js', `output=${OUT_DIR}`, 'platform=chromium'],
            { cwd: stageDir, stdio: 'inherit' }
        );
    } finally {
        fs.rmSync(stageDir, { recursive: true, force: true });
    }

    addDevFeedbackPermission(path.join(OUT_DIR, 'manifest.json'));
    verifyBuild();

    console.log(`\n✅ Shield build complete in ${((Date.now() - start) / 1000).toFixed(1)}s!`);
    console.log(`   Load unpacked in Dia: ${OUT_DIR}`);
}

if (isFast) {
    fastSync();
} else if (isWatch) {
    if (fs.existsSync(path.join(OUT_DIR, 'rulesets'))) {
        fastSync();
    } else {
        fullBuild();
    }
    console.log('👀 Watching extension/ and filters/ for changes (Ctrl+C to stop)...');

    let extTimer = null;
    fs.watch(EXT_DIR, { recursive: true }, () => {
        clearTimeout(extTimer);
        extTimer = setTimeout(() => {
            try { fastSync(); } catch (err) { console.error(err); }
        }, 120);
    });

    let filterTimer = null;
    fs.watch(FILTERS_DIR, { recursive: true }, () => {
        clearTimeout(filterTimer);
        filterTimer = setTimeout(() => {
            try { fullBuild(); } catch (err) { console.error(err); }
        }, 250);
    });
} else {
    fullBuild();
}
