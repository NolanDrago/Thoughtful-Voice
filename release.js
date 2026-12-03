const fs = require('fs');

// Limit Go worker threads used by esbuild on Windows to keep memory footprint small
if (!process.env.GOMAXPROCS) {
    process.env.GOMAXPROCS = '2';
}

const { packageExtension } = require('./package.js');

function toSemver(v) {
    const parts = v.split('.');
    while (parts.length < 3) parts.push('0');
    return parts.slice(0, 3).join('.');
}

function bumpVersion(current, type) {
    const [major = 0, minor = 0, patch = 0] = current.split('.').map(Number);
    if (type === 'major') return `${major + 1}.0.0`;
    if (type === 'minor') return `${major}.${minor + 1}.0`;
    if (type === 'patch') return `${major}.${minor}.${patch + 1}`;
    return null;
}

async function release() {
    const input = process.argv[2];

    if (!input) {
        console.error('❌ 請提供目標版本號，例如：');
        console.error('   npm run release -- 1.4.1');
        console.error('   npm run release -- patch | minor | major');
        process.exit(1);
    }

    const manifestPath = 'manifest.json';
    const pkgPath = 'package.json';
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));

    const newVersion = ['patch', 'minor', 'major'].includes(input)
        ? bumpVersion(pkg.version || manifest.version, input)
        : input.replace(/^v/i, '');

    if (!/^\d+(\.\d+){1,3}$/.test(newVersion)) {
        console.error(`❌ 無效版本格式: "${input}"（Chrome 擴充支援 2~4 段數字，例如 1.4.1）`);
        process.exit(1);
    }

    const newSemver = toSemver(newVersion);

    console.log(`🚀 準備發佈 Thoughtful Voice v${newVersion}`);
    console.log(`   manifest.json: ${manifest.version} -> ${newVersion}`);
    console.log(`   package.json : ${pkg.version} -> ${newSemver}`);

    manifest.version = newVersion;
    pkg.version = newSemver;

    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 4) + '\n', 'utf8');
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');

    const indexPath = 'docs/index.html';
    if (fs.existsSync(indexPath)) {
        let html = fs.readFileSync(indexPath, 'utf8');
        html = html.replace(/("softwareVersion"\s*:\s*")[^"]+(")/, `$1${newVersion}$2`);
        html = html.replace(/(<span class="brand-ver">)v[^<]+(<\/span>)/, `$1v${newVersion}$2`);
        fs.writeFileSync(indexPath, html, 'utf8');
    }

    const i18nPath = 'docs/assets/i18n.js';
    if (fs.existsSync(i18nPath)) {
        let i18n = fs.readFileSync(i18nPath, 'utf8');
        i18n = i18n.replace(/(footerCopy\s*:\s*'Thoughtful Voice · v)[^']+(')/g, `$1${newVersion}$2`);
        fs.writeFileSync(i18nPath, i18n, 'utf8');
    }

    const llmsPath = 'docs/llms.txt';
    if (fs.existsSync(llmsPath)) {
        let llms = fs.readFileSync(llmsPath, 'utf8');
        llms = llms.replace(/(\(Manifest V3,\s*v)[^)]+(\))/i, `$1${newVersion}$2`);
        fs.writeFileSync(llmsPath, llms, 'utf8');
    }

    if (fs.existsSync('CHANGELOG.md')) {
        const changelog = fs.readFileSync('CHANGELOG.md', 'utf8');
        if (!changelog.includes(`## [${newVersion}]`)) {
            console.warn(`⚠️  CHANGELOG.md 尚未包含 "## [${newVersion}]" 條目，請記得補寫更新說明。`);
        }
    }

    console.log('\n📦 執行同進程建置與打包...\n');
    await packageExtension();

    console.log('\n🎉 一鍵發佈打包完成！下一步可執行：');
    console.log(`   git add manifest.json package.json CHANGELOG.md dist/ releases/thoughtful-voice-v${newVersion}.zip`);
    console.log(`   git commit -m "chore(release): bump version to ${newVersion}"`);
    console.log(`   git tag v${newVersion} && git push && git push --tags`);
}

release().catch(() => process.exit(1));
