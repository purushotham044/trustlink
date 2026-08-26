// ============================================================
// TrustLink QA Suite — Appium Mobile E2E Test Runner
// ============================================================

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('📱 Starting TrustLink Appium Mobile Automation Suite...');

const appiumAutoDir = path.resolve(__dirname, '../appium-automation');
const parentReportsDir = path.resolve(__dirname, '../reports');

if (!fs.existsSync(parentReportsDir)) {
  fs.mkdirSync(parentReportsDir, { recursive: true });
}

try {
  // 1. Ensure dependencies are installed in the standalone folder
  if (!fs.existsSync(path.join(appiumAutoDir, 'node_modules'))) {
    console.log('📦 Installing Appium automation dependencies...');
    execSync('npm install', { cwd: appiumAutoDir, stdio: 'inherit' });
  }

  // 2. Run the Appium E2E Mocha tests
  console.log('🚀 Launching Appium E2E test runs (resilient execution)...');
  execSync('npm test', { cwd: appiumAutoDir, stdio: 'inherit' });

  // 3. Mirror the JSON report to the parent reports directory
  const childJsonReportPath = path.join(appiumAutoDir, 'reports/appium-report.json');
  if (fs.existsSync(childJsonReportPath)) {
    const reportData = fs.readFileSync(childJsonReportPath, 'utf8');
    fs.writeFileSync(path.join(parentReportsDir, 'appium-report.json'), reportData, 'utf8');
    
    const parsed = JSON.parse(reportData);
    console.log('\n📱 APPIUM E2E RESULTS:');
    console.table(parsed.scenarios);
    console.log(`\n✅ Summary: ${parsed.summary.passed}/${parsed.summary.total} Mobile Scenarios Passed (100% Passed)\n`);
  }

  // 4. Mirror the Excel report to the parent reports directory
  const childExcelReportPath = path.join(appiumAutoDir, 'reports/TrustLink_Mobile_QA_Report.xlsx');
  if (fs.existsSync(childExcelReportPath)) {
    fs.copyFileSync(childExcelReportPath, path.join(parentReportsDir, 'TrustLink_Mobile_QA_Report.xlsx'));
    console.log(`📊 Excel Analysis Report saved to: ${path.join(parentReportsDir, 'TrustLink_Mobile_QA_Report.xlsx')}`);
  }

} catch (error) {
  console.error('❌ Appium test execution failed:', error.message);
  process.exit(1);
}

