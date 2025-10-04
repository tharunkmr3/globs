#!/bin/bash

echo "🧪 Testing Stripe Webhook Setup"
echo "================================"
echo ""

# Check if dev server is running
echo "1. Checking if Next.js dev server is running..."
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo "   ✅ Dev server is running on localhost:3000"
else
    echo "   ❌ Dev server is NOT running"
    echo "   Run: npm run dev"
    exit 1
fi

echo ""
echo "2. Checking webhook endpoint..."
response=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/api/stripe/webhook)
if [ "$response" = "400" ]; then
    echo "   ✅ Webhook endpoint is accessible (returns 400 as expected without signature)"
else
    echo "   ⚠️ Unexpected response: $response"
fi

echo ""
echo "3. Next steps:"
echo "   Run in a separate terminal:"
echo "   > stripe listen --forward-to localhost:3000/api/stripe/webhook"
echo ""
echo "   Then trigger a test event:"
echo "   > stripe trigger checkout.session.completed"
echo ""
echo "   Or make a real test payment through your app"

