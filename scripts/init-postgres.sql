#!/bin/bash
# =============================================================================
# DATABASE INITIALIZATION SCRIPT
# =============================================================================
# This script is run when PostgreSQL starts for the first time
# =============================================================================

set -e

echo "Initializing PostgreSQL database..."

# Create additional databases if needed
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    -- Create users table
    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- Create index on email
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    -- Create index on created_at for sorting
    CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);

    -- Insert sample data
    INSERT INTO users (name, email) VALUES 
        ('John Doe', 'john@example.com'),
        ('Jane Smith', 'jane@example.com'),
        ('Bob Wilson', 'bob@example.com')
    ON CONFLICT (email) DO NOTHING;

    -- Create function to update updated_at timestamp
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS \$\$
    BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
    END;
    \$\$ language 'plpgsql';

    -- Create trigger for users table
    DROP TRIGGER IF EXISTS update_users_updated_at ON users;
    CREATE TRIGGER update_users_updated_at
        BEFORE UPDATE ON users
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();

    GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO postgres;
EOSQL

echo "PostgreSQL initialization complete!"
