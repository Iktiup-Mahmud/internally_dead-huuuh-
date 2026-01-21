#!/bin/bash
# =============================================================================
# DEMO SCRIPT - Generate sample traffic
# =============================================================================
# Creates users, orders, and shows event flow
# =============================================================================

set -e

BASE_URL="http://localhost"

echo "🚀 Microservices Demo - Generating sample traffic..."
echo ""

# Create users
echo "📝 Creating users..."
curl -s -X POST "$BASE_URL/api/users" \
    -H "Content-Type: application/json" \
    -d '{"name":"Alice Johnson","email":"alice@demo.com"}' | jq .

sleep 1

curl -s -X POST "$BASE_URL/api/users" \
    -H "Content-Type: application/json" \
    -d '{"name":"Bob Smith","email":"bob@demo.com"}' | jq .

sleep 1

# List users
echo ""
echo "📋 Listing all users..."
curl -s "$BASE_URL/api/users" | jq .

# Create orders
echo ""
echo "🛒 Creating orders..."
curl -s -X POST "$BASE_URL/api/orders" \
    -H "Content-Type: application/json" \
    -d '{
        "userId": "1",
        "items": [
            {"product": "Laptop", "quantity": 1, "price": 999.99},
            {"product": "Mouse", "quantity": 2, "price": 29.99}
        ]
    }' | jq .

sleep 1

curl -s -X POST "$BASE_URL/api/orders" \
    -H "Content-Type: application/json" \
    -d '{
        "userId": "2",
        "items": [
            {"product": "Keyboard", "quantity": 1, "price": 149.99}
        ]
    }' | jq .

# List orders
echo ""
echo "📋 Listing all orders..."
curl -s "$BASE_URL/api/orders" | jq .

# Check notification history
echo ""
echo "🔔 Checking notification history (events consumed)..."
sleep 2
curl -s "$BASE_URL/api/notifications" | jq .

# Health checks
echo ""
echo "❤️ Service health checks..."
echo "User Service:"
curl -s "$BASE_URL/api/users/health" | jq .
echo "Order Service:"
curl -s "$BASE_URL/api/orders/health" | jq .
echo "Notification Service:"
curl -s "$BASE_URL/api/notifications/health" | jq .

echo ""
echo "✅ Demo complete!"
echo ""
echo "Next steps:"
echo "  1. Check RabbitMQ for events: http://localhost:15672"
echo "  2. View metrics in Grafana: http://localhost:3000"
echo "  3. Search logs in Kibana: http://localhost:5601"
