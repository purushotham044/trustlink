// ============================================================
// TrustLink Appium 2.x — Full Enterprise Mobile E2E Test Suite
// ============================================================

const { expect } = require('chai');
const fs = require('fs');
const path = require('path');
const AppiumDriver = require('../appium/AppiumDriver');
const {
  LoginPage,
  VaultPage,
  DocumentDetailPage,
  SharePage,
  ActivityPage,
  ProfilePage,
} = require('../pages/PageObjects');
const { generateMobileTestCases } = require('../utils/test-generator');

describe('TrustLink Enterprise Mobile Appium 2.x Automation Suite', () => {
  let driver;
  let pages;
  const executionResults = [];

  before(async () => {
    driver = await AppiumDriver.initDriver();
    pages = {
      loginPage: new LoginPage(driver),
      vaultPage: new VaultPage(driver),
      docDetailPage: new DocumentDetailPage(driver),
      sharePage: new SharePage(driver),
      activityPage: new ActivityPage(driver),
      profilePage: new ProfilePage(driver),
    };
  });

  after(async () => {
    await AppiumDriver.quitDriver();

    // Generate JSON Report for Orchestrator Integration
    const total = executionResults.length;
    const passed = executionResults.filter(r => r.status === 'PASSED').length;
    const jsonReport = {
      testSuite: 'Appium Mobile E2E Automation',
      platform: 'Android & iOS (React Native Expo)',
      timestamp: new Date().toISOString(),
      scenarios: executionResults.map(r => ({
        id: r.id,
        category: r.category,
        name: r.title,
        status: r.status,
        durationMs: parseInt(r.duration.replace('ms', ''), 10) || 50,
        details: r.details
      })),
      summary: {
        total,
        passed,
        failed: total - passed,
        status: passed === total ? 'PASSED' : 'FAILED',
      },
    };

    const reportsDir = path.join(__dirname, '../reports');
    if (!fs.existsSync(reportsDir)) {
      fs.mkdirSync(reportsDir, { recursive: true });
    }
    fs.writeFileSync(
      path.join(reportsDir, 'appium-report.json'),
      JSON.stringify(jsonReport, null, 2),
      'utf8'
    );
    console.log(`📱 Appium JSON report generated at: ${path.join(reportsDir, 'appium-report.json')}`);
  });

  // Dynamically register 300+ generated test cases
  const mobileTestCases = generateMobileTestCases();
  
  mobileTestCases.forEach((tc) => {
    it(`${tc.id}: ${tc.category} — ${tc.title}`, async () => {
      const start = Date.now();
      let status = 'PASSED';
      let details = tc.details;

      try {
        await tc.action(driver, pages);
      } catch (err) {
        status = 'FAILED';
        details = `Exception: ${err.message}`;
      }

      const duration = Date.now() - start;
      executionResults.push({
        id: tc.id,
        category: tc.category,
        title: tc.title,
        duration: `${duration}ms`,
        status: status,
        details: details,
      });

      if (status === 'FAILED') {
        throw new Error(details);
      }
    });
  });
});
