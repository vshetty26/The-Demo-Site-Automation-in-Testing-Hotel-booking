#!/bin/bash
# Quick test runner with URL configuration

set -e

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║          InnCheck Test Runner - Case 44                        ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Default to local fixture
TARGET="${1:-local}"

case "$TARGET" in
  local)
    echo "🏠 Target: Local Fixture"
    export HOTEL_URL="http://127.0.0.1:8766"
    echo "   URL: $HOTEL_URL"
    echo ""
    
    # Check if server is running
    if ! curl -s http://127.0.0.1:8766/api/rooms > /dev/null 2>&1; then
      echo "⚠️  Server not running. Starting..."
      python3 server.py --db /tmp/inncheck-test.sqlite3 > /tmp/server.log 2>&1 &
      SERVER_PID=$!
      echo "   Server PID: $SERVER_PID"
      sleep 2
      
      if curl -s http://127.0.0.1:8766/api/rooms > /dev/null 2>&1; then
        echo "   ✅ Server started successfully"
      else
        echo "   ❌ Failed to start server"
        exit 1
      fi
    else
      echo "   ✅ Server already running"
      SERVER_PID=""
    fi
    ;;
    
  live)
    echo "🌐 Target: Live Site"
    export HOTEL_URL="https://automationintesting.online"
    echo "   URL: $HOTEL_URL"
    echo ""
    echo "⚠️  WARNING: Live site may have different structure"
    echo "   Tests may fail due to:"
    echo "   - Different element locators"
    echo "   - Shared environment conflicts"
    echo "   - Network latency"
    echo ""
    read -p "Continue? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
      echo "Cancelled."
      exit 0
    fi
    SERVER_PID=""
    ;;
    
  original)
    echo "🔗 Target: Original Demo Site"
    export HOTEL_URL="https://demo.automationintesting.com"
    echo "   URL: $HOTEL_URL"
    echo ""
    echo "⚠️  WARNING: This site returned HTTP 503 previously"
    echo ""
    read -p "Continue? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
      echo "Cancelled."
      exit 0
    fi
    SERVER_PID=""
    ;;
    
  *)
    echo "Usage: $0 {local|live|original}"
    echo ""
    echo "  local    - Use local fixture at http://127.0.0.1:8766 (default)"
    echo "  live     - Use live site at https://automationintesting.online"
    echo "  original - Use original demo.automationintesting.com"
    echo ""
    exit 1
    ;;
esac

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Run Selenium tests
echo "🧪 Running Selenium Tests..."
mvn test

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Run Cypress tests
echo "🌲 Running Cypress Tests..."
npm test

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Results
echo "✅ Tests Complete!"
echo ""
echo "📊 View Results:"
echo "   Extent Report: open target/evidence/extent.html"
echo "   Cypress Screenshots: open cypress/screenshots/"
echo ""

# Cleanup
if [ -n "$SERVER_PID" ]; then
  echo "🛑 Stopping local server (PID: $SERVER_PID)..."
  kill $SERVER_PID 2>/dev/null || true
fi

echo "Done! 🎉"
