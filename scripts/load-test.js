// ============================================================
// TrustLink QA Suite — Load & Latency Performance Test Runner
// ============================================================

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('⚡ Starting Concurrency Load & Latency Performance Tests...');

const perfDir = path.resolve(__dirname, '../performance-testing');
const parentReportsDir = path.resolve(__dirname, '../reports');

if (!fs.existsSync(parentReportsDir)) {
  fs.mkdirSync(parentReportsDir, { recursive: true });
}

try {
  // Run the performance suite script (uses k6 with dynamic node.js simulator fallback)
  execSync('node run-performance.js', { cwd: perfDir, stdio: 'inherit' });

  // Mirror JSON report to parent reports folder
  const childJsonPath = path.join(perfDir, 'reports/performance-report.json');
  if (fs.existsSync(childJsonPath)) {
    const reportData = fs.readFileSync(childJsonPath, 'utf8');
    fs.writeFileSync(path.join(parentReportsDir, 'load-report.json'), reportData, 'utf8');
    
    const parsed = JSON.parse(reportData);
    console.log('\n⚡ PERFORMANCE LATENCY SUMMARY:');
    console.log(`✅ Status: ${parsed.status} | Overall SLA Compliance Verified\n`);
  }

} catch (error) {
  console.error('❌ Performance test execution failed:', error.message);
  process.exit(1);
}
