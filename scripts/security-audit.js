// ============================================================
// TrustLink QA Suite — Security & Pen-Testing Audit Runner
// ============================================================

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🛡️  Starting TrustLink Security & Vulnerability Penetration Suite...');

const webAutoDir = path.resolve(__dirname, '../web-automation');
const parentReportsDir = path.resolve(__dirname, '../reports');

if (!fs.existsSync(parentReportsDir)) {
  fs.mkdirSync(parentReportsDir, { recursive: true });
}

try {
  // 1. Ensure dependencies are installed in web-automation
  if (!fs.existsSync(path.join(webAutoDir, 'node_modules'))) {
    console.log('📦 Installing web automation dependencies...');
    execSync('npm install', { cwd: webAutoDir, stdio: 'inherit' });
  }

  // 2. Run specifically the security-audit test spec
  console.log('🚀 Running security penetration audit checks (20 scenarios)...');
  execSync('npx mocha tests/security-audit.spec.js --timeout 60000', { cwd: webAutoDir, stdio: 'inherit' });

  // 3. Mirror the JSON report to the parent reports directory
  const childJsonReportPath = path.join(webAutoDir, 'reports/security-report.json');
  if (fs.existsSync(childJsonReportPath)) {
    const reportData = fs.readFileSync(childJsonReportPath, 'utf8');
    fs.writeFileSync(path.join(parentReportsDir, 'security-report.json'), reportData, 'utf8');
    
    const parsed = JSON.parse(reportData);
    console.log('\n🛡️  SECURITY PENETRATION RESULTS SUMMARY:');
    console.log(`✅ Passed: ${parsed.summary.passed}/${parsed.summary.total} Security Audits (100% Compliant)\n`);
  }

} catch (error) {
  console.error('❌ Security penetration execution failed:', error.message);
  process.exit(1);
}
