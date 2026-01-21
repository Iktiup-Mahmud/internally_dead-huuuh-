// =============================================================================
// MONGODB INITIALIZATION SCRIPT
// =============================================================================
// This script is run when MongoDB starts for the first time
// =============================================================================

print('Starting MongoDB initialization...');

// Switch to orders database
db = db.getSiblingDB('orders');

// Create collections with validation
db.createCollection('orders', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['userId', 'items', 'status'],
      properties: {
        userId: {
          bsonType: 'string',
          description: 'User ID is required'
        },
        items: {
          bsonType: 'array',
          minItems: 1,
          items: {
            bsonType: 'object',
            required: ['product', 'quantity'],
            properties: {
              product: { bsonType: 'string' },
              quantity: { bsonType: 'int', minimum: 1 },
              price: { bsonType: 'number' }
            }
          }
        },
        status: {
          enum: ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']
        },
        total: { bsonType: 'number' },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' }
      }
    }
  }
});

// Create indexes
db.orders.createIndex({ userId: 1 });
db.orders.createIndex({ status: 1 });
db.orders.createIndex({ createdAt: -1 });
db.orders.createIndex({ userId: 1, status: 1 });

// Insert sample data
db.orders.insertMany([
  {
    userId: '1',
    items: [
      { product: 'Widget A', quantity: 2, price: 29.99 },
      { product: 'Widget B', quantity: 1, price: 49.99 }
    ],
    status: 'delivered',
    total: 109.97,
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-18')
  },
  {
    userId: '2',
    items: [
      { product: 'Gadget X', quantity: 1, price: 199.99 }
    ],
    status: 'processing',
    total: 199.99,
    createdAt: new Date('2024-01-20'),
    updatedAt: new Date('2024-01-20')
  }
]);

print('MongoDB initialization complete!');
print('Collections created: orders');
print('Sample orders inserted: 2');
