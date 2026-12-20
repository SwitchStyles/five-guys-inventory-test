# Regression testing
Synthetic data only. Run npm install, npm test, npx playwright install chromium firefox, npm run test:browser. CI runs on push and PR. Verified defaults fixture is a frozen snapshot of the manually verified v1.5.0 baseline; do not regenerate automatically. Production branch protection is not configured here.

## v2.0.1 TEST Revision 1
17 additional header, artwork, theme, network, responsive, offline and persistence browser checks. Existing regression coverage retained. Physical verification: docs/header-standardization-r1-physical.md.
