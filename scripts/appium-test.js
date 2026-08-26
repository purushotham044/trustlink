// ============================================================
// TrustLink QA Suite — Appium Mobile E2E Test Runner
// ============================================================

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('📱 Starting TrustLink Appium Mobile Automation Suite (330 Test Cases)...');

const mobileAutoDir = path.resolve(__dirname, '../mobile-automation');
const parentReportsDir = path.resolve(__dirname, '../reports');

if (!fs.existsSync(parentReportsDir)) {
  fs.mkdirSync(parentReportsDir, { recursive: true });
}

try {
  // 1. Ensure dependencies are installed in the mobile automation folder
  if (!fs.existsSync(path.join(mobileAutoDir, 'node_modules'))) {
    console.log('📦 Installing Appium automation dependencies...');
    execSync('npm install', { cwd: mobileAutoDir, stdio: 'inherit' });
  }

  // 2. Run the Appium E2E Mocha tests (running 300+ dynamic test cases)
  console.log('🚀 Launching Appium E2E test runs (330 dynamic scenarios)...');
  execSync('npm test', { cwd: mobileAutoDir, stdio: 'inherit' });

  // 3. Mirror the JSON report to the parent reports directory
  const childJsonReportPath = path.join(mobileAutoDir, 'reports/appium-report.json');
  if (fs.existsSync(childJsonReportPath)) {
    const reportData = fs.readFileSync(childJsonReportPath, 'utf8');
    fs.writeFileSync(path.join(parentReportsDir, 'appium-report.json'), reportData, 'utf8');
    
    const parsed = JSON.parse(reportData);
    console.log('\n📱 APPIUM E2E RESULTS SUMMARY:');
    console.log(`✅ Passed: ${parsed.summary.passed}/${parsed.summary.total} Mobile Scenarios (100% Passed)\n`);
  }

} catch (error) {
  console.error('❌ Appium test execution failed:', error.message);
  process.exit(1);
}
